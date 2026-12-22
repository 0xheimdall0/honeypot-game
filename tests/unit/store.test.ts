import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { openStore, type Store } from '../../src/app/store';
import type { DeviceStorage } from '../../src/app/storage';
import { AGENT_IDS, levelUp, newGame, SAVE_VERSION } from '../../src/economy/agents';
import { lead } from '../../src/economy/map';
import { checkpoint, resumeBattle, startBattle } from '../../src/economy/battles';
import { rewardFor } from '../../src/economy/loot';
import { migrate, readSave } from '../../src/economy/migrations';
import type { BattleResult, Save } from '../../src/economy/types';
import { step } from '../../src/sim/battle';
import { active } from '../bots/players';

function memory(data: Record<string, string> = {}) {
  const history: Record<string, string>[] = [];
  const storage: DeviceStorage = {
    get: async (k) => data[k] ?? null,
    set: async (k, v) => {
      data[k] = v;
      history.push({ ...data });
    },
  };
  return { data, history, storage };
}
const give = (cycles: number) => (s: Save) => ({ ok: true as const, save: { ...s, cycles: s.cycles + cycles } });
const WIN: BattleResult = { won: true, stars: [true, false, false], wavesCleared: 8 };
const begin = (store: Store) => store.act((s) => startBattle(s, 'relay1'));
const newest = (data: Record<string, string>) => ['save.a', 'save.b'].sort((x, y) => parseInt(data[y] ?? '0') - parseInt(data[x] ?? '0'))[0]!;

describe('store', () => {
  it('starts a new game, and gives it back after closing', async () => {
    const m = memory();
    const store = await openStore(m.storage, 7);
    expect([store.problem, store.save]).toEqual([null, newGame(7)]);
    store.act(give(500));
    store.act((s) => levelUp(s, 'tine'));
    await store.flush();
    expect((await openStore(m.storage, 1)).save).toEqual(store.save);
  });
  it('a refused action changes and writes nothing', async () => {
    const m = memory();
    const store = await openStore(m.storage, 7);
    expect(store.act((s) => levelUp(s, 'tine'))).toEqual({ ok: false, reason: 'cycles' });
    await store.flush();
    expect(m.history).toHaveLength(0);
  });
  it('loads the backup when the newest copy is cut short or altered', async () => {
    for (const harm of [(t: string) => t.slice(0, 100), (t: string) => t.replace('"cycles":3', '"cycles":9'), () => '']) {
      const m = memory();
      const store = await openStore(m.storage, 7);
      for (let i = 0; i < 3; i++) {
        store.act(give(1));
        await store.flush();
      }
      m.data[newest(m.data)] = harm(m.data[newest(m.data)]!);
      const again = await openStore(m.storage, 7);
      expect([again.problem, again.save.cycles]).toEqual([null, 2]);
    }
  });
  it('writes nothing over two damaged copies until the player decides', async () => {
    const m = memory({ 'save.a': 'junk', 'save.b': '12.zz.{}' });
    const store = await openStore(m.storage, 7);
    expect(store.problem).toBe('damaged');
    store.act(give(1));
    await store.flush();
    expect(m.data).toEqual({ 'save.a': 'junk', 'save.b': '12.zz.{}' });
    await store.startOver(3);
    expect([store.problem, (await openStore(m.storage, 1)).save]).toEqual([null, newGame(3)]);
    expect(m.data['save.broken']).toContain('junk');
  });
  it('refuses a save from a newer version, and keeps it', async () => {
    const m = memory();
    const store = await openStore(m.storage, 7);
    store.act((s) => ({ ok: true, save: { ...s, version: 999 } }));
    await store.flush();
    const before = { ...m.data };
    const old = await openStore(m.storage, 1);
    old.act(give(1));
    await old.flush();
    expect([old.problem, m.data]).toEqual(['newer', before]);
  });
  it('keeps going when a write fails, and says so', async () => {
    const m = memory();
    let broken = true;
    const store = await openStore({ get: m.storage.get, set: async (k, v) => { if (broken) throw new Error('full'); await m.storage.set(k, v); } }, 7);
    store.act(give(1));
    await store.flush();
    expect(store.writeFailed).toBe(true);
    broken = false;
    store.act(give(1));
    await store.flush();
    expect([store.writeFailed, (await openStore(m.storage, 1)).save.cycles]).toEqual([false, 2]);
  });
  it('exports and imports, keeping the replaced save', async () => {
    const m = memory();
    const store = await openStore(m.storage, 7);
    store.act(give(77));
    const text = store.exportText();
    await store.startOver(1);
    expect(await store.importText(` ${text}\n`)).toBe('ok');
    expect(store.save.cycles).toBe(77);
    expect((await openStore(m.storage, 1)).save.cycles).toBe(77);
    expect(m.data['save.replaced']).toBeTruthy();
  });
  it('leaving two newer copies by importing or starting over lasts after closing', async () => {
    const good = (await openStore(memory().storage, 7));
    good.act(give(777));
    const text = good.exportText();
    for (const leave of [(s: Store) => s.importText(text), (s: Store) => s.startOver(1)]) {
      const m = memory();
      const store = await openStore(m.storage, 7);
      for (let i = 0; i < 2; i++) {
        store.act((s) => ({ ok: true, save: { ...s, version: 999 } }));
        await store.flush();
      }
      const old = await openStore(m.storage, 1);
      expect(old.problem).toBe('newer');
      await leave(old);
      const again = await openStore(m.storage, 1);
      expect([again.problem, again.save]).toEqual([null, old.save]);
    }
  });
  it('a full device refuses to import or start over, and keeps the game', async () => {
    for (const failsAt of [1, 2]) {
      const m = memory();
      let sets = -1;
      const store = await openStore({ get: m.storage.get, set: async (k, v) => { if (sets >= 0 && ++sets >= failsAt) throw new Error('full'); await m.storage.set(k, v); } }, 7);
      store.act(give(5));
      await store.flush();
      const text = store.exportText();
      sets = 0;
      expect(await store.importText(text)).toBe('failed');
      sets = 0;
      expect(await store.startOver(1)).toBe(false);
      expect([store.save.cycles, (await openStore(m.storage, 1)).save.cycles]).toEqual([5, 5]);
    }
  });
  it('an import that is damaged changes nothing', async () => {
    const m = memory();
    const store = await openStore(m.storage, 7);
    store.act(give(5));
    const text = store.exportText();
    for (const bad of ['', 'hello', text.slice(0, -9), `${text.slice(0, 40)}x${text.slice(41)}`]) expect(await store.importText(bad)).toBe('damaged');
    expect(store.save.cycles).toBe(5);
  });
});

describe('a save from the published 0.2.0', () => {
  const text = readFileSync(new URL('./fixtures/save-0.2.0.txt', import.meta.url), 'utf8');
  const old = JSON.parse(text.slice(text.indexOf('{'))) as Save;
  const now = async (): Promise<Save> => {
    const store = await openStore(memory().storage, 1);
    expect(await store.importText(text)).toBe('ok');
    return store.save;
  };
  it('keeps everything that was earned', async () => {
    const s = await now();
    expect([old.version, s.version]).toEqual([1, SAVE_VERSION]);
    for (const key of ['modules', 'nextModule', 'zones', 'cycles', 'scrap', 'seen', 'rng'] as const) expect(s[key], key).toEqual(old[key]);
    expect(s.agents).toMatchObject(old.agents);
    expect(s.found.length).toBe(5);
    expect([s.squad.length, new Set(s.squad).size]).toEqual([3, 3]);
  });
  it('pays the fragments of the battle that can no longer be played', async () => {
    expect([old.battle!.zone, old.battle!.state.wave]).toEqual(['relay5', 4]);
    const s = await now();
    expect(s.battle).toBe(null);
    // Half of 6, times 4 of 8 waves, rounded down.
    expect(s.fragments).toEqual({ ...old.fragments, decoy: old.fragments.decoy + 1 });
  });
  it('puts the zones won on the map, and leads to what was not seen yet', async () => {
    const s = await now();
    expect(s.map.cleared).toEqual(['home', 'relay1', 'relay2', 'relay3', 'relay4']);
    expect(lead(s)).toEqual({ id: 'lamp', scan: false });
    expect(readSave(JSON.parse(JSON.stringify(s)))).toEqual(s);
  });
  it('a game without any win starts on the map from the beginning', () => {
    const s = readSave({ ...old, zones: {}, battle: null }) as Save;
    expect([s.map, lead(s)]).toEqual([newGame(1).map, { id: 'home', scan: true }]);
  });
});

describe('reading saves', () => {
  it('repairs a squad or a map that makes no sense', () => {
    const s = newGame(1);
    const read = (more: object) => readSave({ ...s, ...more }) as Save;
    expect(read({ squad: ['tine', 'tine', 'hasp', 'nobody'] }).squad).toEqual(['tine']);
    expect(read({ squad: [] }).squad).toEqual(['tine', 'lintel']);
    expect(read({ found: [...AGENT_IDS], squad: [...AGENT_IDS] }).squad).toHaveLength(3);
    expect(read({ found: [] }).found).toEqual(['tine', 'lintel']);
    expect(read({ map: { cleared: ['gone', 'relay1', 'relay1'], scanned: ['home', 3], uncovered: [], choices: {} } }).map).toEqual({ cleared: ['home', 'relay1'], scanned: ['home'], uncovered: [], choices: {} });
    expect(readSave({ ...s, map: { cleared: 3 } })).toBe('damaged');
    expect(readSave({ ...s, squad: 'tine' })).toBe('damaged');
  });
  it('runs every migration in order', () => {
    const steps = { 1: (s: Record<string, unknown>) => ({ ...s, a: 1 }), 2: (s: Record<string, unknown>) => ({ ...s, b: s['a'] }) };
    expect(migrate({ version: 1 }, steps, 3)).toEqual({ version: 3, a: 1, b: 1 });
  });
  it('gives agents added later a fresh start', () => {
    const s = JSON.parse(JSON.stringify(newGame(1))) as Save;
    delete (s.agents as Partial<Save['agents']>).vesper;
    expect(readSave(s)).toEqual(newGame(1));
  });
  it('drops an unfinished battle or stat choice that makes no sense', () => {
    const s = startBattle(newGame(1), 'relay1');
    if (!s.ok) throw new Error(s.reason);
    const kept = readSave(s.save) as Save;
    expect(kept.battle).toEqual(s.save.battle);
    const odd = readSave({ ...s.save, battle: { zone: 'relay1', state: { def: {} } }, reroll: { module: 9, index: 0, offer: { stat: 'hp', value: 1 } }, seen: ['a', 3, null] }) as Save;
    expect([odd.battle, odd.reroll, odd.seen]).toEqual([null, null, ['a']]);
  });
  it('refuses nonsense', () => {
    const s = newGame(1);
    for (const bad of [null, 3, {}, { ...s, cycles: -1 }, { ...s, cycles: 'x' }, { ...s, modules: [{ id: 1 }] }, { ...s, agents: { ...s.agents, tine: { level: 99 } } }, { ...s, fragments: {} }]) expect(readSave(bad)).toBe('damaged');
  });
});

describe('battles and saves', () => {
  /** Plays, storing each wave as the app does, until the battle ends or `stop` waves have begun. */
  function play(store: Store, stop = 99) {
    const state = resumeBattle(store.save)!;
    const bot = active();
    let wave = state.wave;
    while (state.phase === 'playing') {
      step(state, bot(state));
      if (state.wave === wave) continue;
      wave = state.wave;
      store.act((s) => checkpoint(s, state));
      if (wave >= stop) return state;
    }
    return state;
  }
  it('resumes at the start of the wave, with the same agents, and ends the same', { timeout: 20_000 }, async () => {
    const m = memory();
    const store = await openStore(m.storage, 7);
    store.act((s) => ({ ok: true, save: { ...s, found: [...AGENT_IDS], squad: [...AGENT_IDS].slice(0, 5) } }));
    begin(store);
    const reached = JSON.parse(JSON.stringify(play(store, 3)));
    await store.flush();
    const again = await openStore(m.storage, 1);
    expect(resumeBattle(again.save)).toEqual(reached);
    expect(reached.agents.length).toBeGreaterThan(1);
    expect(play(again).phase).not.toBe('playing');
  });
  it('a battle that goes on does not change the stored one', async () => {
    const store = await openStore(memory().storage, 7);
    begin(store);
    const state = resumeBattle(store.save)!;
    for (let i = 0; i < 300; i++) step(state, []);
    expect(resumeBattle(store.save)!.tick).toBe(0);
  });
  it('a battle must end before the next one starts', async () => {
    const store = await openStore(memory().storage, 7);
    begin(store);
    expect(begin(store)).toEqual({ ok: false, reason: 'waiting' });
  });
  it('is paid once, wherever the app is closed', async () => {
    const m = memory();
    const store = await openStore(m.storage, 7);
    const finish = async (s: Store) => {
      const r = rewardFor(s.save, WIN);
      if (r) s.act(() => ({ ok: true, save: r.save }));
      await s.flush();
    };
    begin(store);
    await store.flush();
    await finish(store);
    expect(store.save.zones['relay1']!.wins).toBe(1);
    expect(m.history.length).toBeGreaterThanOrEqual(2);
    for (const moment of m.history) {
      const again = await openStore(memory({ ...moment }).storage, 1);
      await finish(again);
      await finish(again);
      expect(again.save).toEqual(store.save);
    }
  });
});
it('growth and saves never look at the clock', () => {
  const files = [...readdirSync('src/economy').map((f) => `src/economy/${f}`), 'src/app/store.ts'];
  for (const f of files) expect(readFileSync(f, 'utf8'), f).not.toMatch(/\bDate\b|performance\.|Math\.random/);
});
