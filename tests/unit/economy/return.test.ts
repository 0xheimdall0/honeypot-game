import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { REPLAY, SIGNALS } from '../../../src/content/balance';
import { levelOf, ZONES, zoneOf } from '../../../src/content/zones';
import { intercept } from '../../../src/economy/intercept';
import { startRun } from '../../../src/economy/endless';
import type { AgentId, VariantId } from '../../../src/sim/types';
import { newGame, rankUp, resetAgent, SAVE_VERSION } from '../../../src/economy/agents';
import { startBattle } from '../../../src/economy/battles';
import { rewardFor, winsToRare, zoneSave } from '../../../src/economy/loot';
import { readSave } from '../../../src/economy/migrations';
import { isOpen, news, SYSTEMS, told } from '../../../src/economy/news';
import { nextStep } from '../../../src/economy/next';
import { openLevels, replay } from '../../../src/economy/replay';
import { squadPower } from '../../../src/economy/power';
import { missing, sources, track } from '../../../src/economy/track';
import type { Result, Save } from '../../../src/economy/types';

const ok = (r: Result): Save => {
  if (!r.ok) throw new Error(r.reason);
  return r.save;
};
const text = readFileSync(new URL('../fixtures/save-0.3.1.txt', import.meta.url), 'utf8');
const old = JSON.parse(text.slice(text.indexOf('{'))) as Save;
const far = (): Save => ({ ...(readSave(structuredClone(old)) as Save), battle: null });
const win = (s: Save, zone: string, stars: [boolean, boolean, boolean] = [true, true, true]) => rewardFor(ok(startBattle(s, zone)), { won: true, stars, wavesCleared: 8 })!;

describe('a save from the published 0.3.1', () => {
  it('keeps everything, its battle included, and is paid once for its stars', () => {
    const s = readSave(structuredClone(old)) as Save;
    for (const key of Object.keys(old) as (keyof Save)[]) if (key !== 'version' && key !== 'agents') expect(s[key], key).toEqual(old[key]);
    const stars = Object.values(old.zones).flatMap((z) => z.stars).filter(Boolean).length;
    expect([old.version, s.version, s.signals, s.replays, s.track]).toEqual([2, SAVE_VERSION, stars, 0, null]);
    expect(readSave(JSON.parse(JSON.stringify(s)))).toEqual(s);
  });
});

describe('replay', () => {
  it('a battle won by hand gives 2, up to 30', () => {
    let s = win(newGame(1), 'relay1').save;
    expect(s.replays).toBe(REPLAY.perWin);
    s = win({ ...s, replays: 29 }, 'relay1').save;
    expect(s.replays).toBe(REPLAY.most);
    const lost = rewardFor(ok(startBattle(s, 'relay1')), { won: false, stars: [false, false, false], wavesCleared: 2 })!;
    expect([lost.save.replays, lost.save.signals]).toEqual([s.replays, s.signals]);
  });
  it('gives the full loot of a zone with 3 stars, and counts as a win there', () => {
    const s = win(newGame(1), 'relay1').save;
    const r = replay(s, 'relay1')!;
    const { drops } = zoneOf('relay1');
    expect([r.save.cycles - s.cycles, r.save.scrap - s.scrap, r.save.fragments.hunter - s.fragments.hunter, r.save.modules.length]).toEqual([drops.cycles, drops.scrap, 6, 2]);
    expect([r.save.zones['relay1']!.wins, r.save.replays, r.save.signals]).toEqual([2, s.replays - 1, s.signals]);
  });
  it('is refused without 3 stars, without a Replay, or during a battle', () => {
    expect(replay(win(newGame(1), 'relay1', [true, true, false]).save, 'relay1')).toBe(null);
    const s = win(newGame(1), 'relay1').save;
    expect(replay({ ...s, replays: 0 }, 'relay1')).toBe(null);
    expect(replay(ok(startBattle(s, 'relay1')), 'relay1')).toBe(null);
    expect(replay(s, 'relay2')).toBe(null);
  });
  it('guaranteed luck counts Replays too', () => {
    let s = { ...win(newGame(5), 'relay1').save, replays: 30 };
    for (let i = 0; i < 29; i++) {
      const sure = winsToRare(s, 'relay1') === 1;
      const r = replay(s, 'relay1')!;
      if (sure) expect(r.loot.module!.rarity).toBeGreaterThan(0);
      s = r.save;
    }
  });
});

describe('threat levels', () => {
  const s = far();
  it('open one after the other, once Relay 7 is won', () => {
    expect(openLevels(win(newGame(1), 'relay1').save, 'relay1')).toBe(1);
    expect(openLevels(s, 'relay1')).toBe(2);
    expect(openLevels(s, 'cold5')).toBe(1);
    expect(openLevels(win(s, 'relay1#2').save, 'relay1')).toBe(3);
  });
  it('are tougher, pay more, and keep their own stars and luck', () => {
    const levels = ['relay1', 'relay1#2', 'relay1#3'].map(zoneOf);
    expect(levels.map((z) => levelOf(z.id))).toEqual([1, 2, 3]);
    for (const key of ['power', 'tough'] as const) expect(levels[0]![key] < levels[1]![key] && levels[1]![key] < levels[2]![key]).toBe(true);
    for (const z of ZONES) for (const id of [z.id, `${z.id}#2`, `${z.id}#3`]) {
      const { drops } = zoneOf(id);
      expect(drops.odds.reduce((a, b) => a + b), id).toBe(100);
      expect([...drops.odds, ...Object.values(drops.fragments), drops.cycles, drops.scrap].every((n) => Number.isInteger(n) && n >= 0), id).toBe(true);
    }
    const after = win(s, 'relay1#2', [true, false, false]).save;
    expect(after.zones['relay1']).toEqual(s.zones['relay1']);
    expect(zoneSave(after, 'relay1#2').stars).toEqual([true, false, false]);
    expect(after.map.cleared).toEqual(s.map.cleared);
  });
  it('the first win on a level gives more Signals', () => {
    const first = win(s, 'relay1#2', [true, false, false]).save;
    expect(first.signals - s.signals).toBe(SIGNALS.win + SIGNALS.star + SIGNALS.level);
    expect(win(first, 'relay1#2', [true, false, false]).save.signals - first.signals).toBe(SIGNALS.win);
  });
  it('are never asked for, and a stored battle on one can be read again', () => {
    let x = s;
    for (const z of ['relay1#2', 'relay2#2', 'relay3#2']) x = win(x, z).save;
    const step = nextStep(x);
    expect(JSON.stringify(step)).not.toContain('#');
    const open = ok(startBattle(x, 'relay1#3'));
    expect((readSave(JSON.parse(JSON.stringify(open))) as Save).battle!.zone).toBe('relay1#3');
  });
});

describe('tracking', () => {
  const s = far();
  it('names only battles that can be played now and drop it, best first', () => {
    const rank = ok(track(s, { kind: 'rank', agent: 'tine' }));
    const at = sources(rank);
    expect(at.length).toBeGreaterThan(1);
    for (const id of at) expect([zoneOf(id).drops.fragments.hunter! > 0, s.map.cleared.includes(id.split('#')[0]!)]).toEqual([true, true]);
    const able = at.filter((id) => zoneOf(id).power <= squadPower(s));
    expect(at.slice(0, able.length)).toEqual(able);
    const amounts = able.map((id) => zoneOf(id).drops.fragments.hunter!);
    expect(amounts).toEqual([...amounts].sort((a, b) => b - a));
    const set = sources(ok(track(s, { kind: 'set', agent: 'tine', set: 'fork' })));
    for (const id of set) expect(zoneOf(id).drops.sets).toContain('fork');
  });
  it('says how much is missing, and ends by itself when reached', () => {
    const poor = ok(track({ ...s, fragments: { ...s.fragments, hunter: 0 } }, { kind: 'rank', agent: 'tine' }));
    const need = missing(poor)!;
    expect(need).toBeGreaterThan(0);
    const rich = win({ ...poor, fragments: { ...poor.fragments, hunter: need - 1 } }, 'relay1').save;
    expect([missing(poor), rich.track]).toEqual([need, null]);
  });
  it('after a reset, a pin with nothing missing names no battle', () => {
    const t = ok(resetAgent(ok(track({ ...s, fragments: { ...s.fragments, hunter: 0 } }, { kind: 'rank', agent: 'tine' })), 'tine'));
    expect([missing(t), sources(t)]).toEqual([null, []]);
  });
});

describe('a pin that is reached goes away', () => {
  const pinned = (): Save => ({ ...far(), track: { kind: 'rank', agent: 'tine' } });
  it('by a reset, and by a rank', () => {
    const s = pinned();
    s.agents = { ...s.agents, tine: { ...s.agents.tine, rank: 3, spentFragments: 500 } };
    const back = ok(resetAgent(s, 'tine'));
    expect([back.track, missing(back)]).toEqual([null, null]);
    const rich = { ...pinned(), fragments: { ...pinned().fragments, hunter: 999 } };
    expect(missing(rich)).toBe(null);
    expect(ok(rankUp(rich, 'tine')).track).toBe(null);
  });
  it('by a draw', () => {
    const need = missing({ ...pinned(), fragments: { ...pinned().fragments, hunter: 0 } })!;
    let done = 0;
    for (let rng = 1; rng < 60; rng++) {
      const s = { ...pinned(), rng, signals: 10, fragments: { hunter: need - 1, firewall: 999, decoy: 999, crypto: 999, ghost: 999 } };
      const r = intercept(s)!;
      if (r.got.kind !== 'fragments') continue;
      done++;
      expect(r.save.track).toBe(null);
    }
    expect(done).toBeGreaterThan(5);
  });
});
it('ids that this version does not know are left out, not fatal', () => {
  let s: Save = { ...far(), seen: [...SYSTEMS.map((x) => `open.${x}`)] };
  s = ok(startRun(s, 'undertow'));
  s.records = { undertow: { wave: 7, squad: ['newbie' as AgentId, 'tine'] } };
  s.run!.state.def.loadouts!.tine!.variant = 'zzz' as VariantId;
  const read = readSave(JSON.parse(JSON.stringify(s))) as Save;
  expect(read.records['undertow']).toEqual({ wave: 7, squad: ['tine'] });
  expect(read.run!.state.def.loadouts!.tine!.variant).toBeUndefined();
  const empty = JSON.parse(JSON.stringify(s)) as Save;
  Object.assign(empty.run!, { offer: [] }).state.phase = 'won';
  expect((readSave(empty) as Save).run).toBe(null);
});

describe('new systems', () => {
  it('nothing is new at the start, and they are told one at a time', () => {
    expect([news(newGame(1)), SYSTEMS.some((x) => isOpen(newGame(1), x))]).toEqual([null, false]);
    let s = far();
    const order = [];
    for (let i = 0; i < 9; i++) {
      const now = news(s);
      if (!now) break;
      expect(SYSTEMS.filter((x) => isOpen(s, x) && !s.seen.includes(`open.${x}`))).toEqual([now]);
      order.push(now);
      s = told(s, now);
    }
    expect(order).toEqual(['replay', 'track', 'threat', 'away', 'intercept']);
  });
});
