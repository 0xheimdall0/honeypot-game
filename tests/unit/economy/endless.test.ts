import { describe, expect, it } from 'vitest';
import { BATTLE, ENDLESS, SIGNALS } from '../../../src/content/balance';
import { DEEP, MODIFIER_IDS, MODIFIERS, waveOf } from '../../../src/content/endless';
import { newGame } from '../../../src/economy/agents';
import { choose, endRun, isDeepOpen, payBlock, saveRun, startRun } from '../../../src/economy/endless';
import { startBattle } from '../../../src/economy/battles';
import { readSave } from '../../../src/economy/migrations';
import type { Result, Save } from '../../../src/economy/types';
import type { BattleState } from '../../../src/sim/types';

const ok = (r: Result): Save => {
  if (!r.ok) throw new Error(r.reason);
  return r.save;
};
const open: Save = { ...newGame(7), map: { cleared: ['home', 'cold9'], scanned: [], uncovered: [], choices: {} } };
const [first, second] = DEEP.map((d) => d.id) as [string, string];
/** The run as it is right after the last enemy of a block. */
const cleared = (s: Save): BattleState => ({ ...structuredClone(s.run!.state), phase: 'won', wave: s.run!.state.def.waves.length - 1 });
const block = (s: Save) => payBlock(s, cleared(s))!;

describe('waves without end', () => {
  it('the same seed gives the same waves, and they use real ways in', () => {
    for (const d of DEEP) for (let n = 0; n < 60; n++) {
      const wave = waveOf(d, 99, n);
      expect(waveOf(d, 99, n)).toEqual(wave);
      expect(wave.length).toBeGreaterThan(0);
      for (const g of wave) {
        expect(d.network.nodes.find((x) => x.id === g.entry)?.kind).toBe('entry');
        expect(Number.isInteger(g.count) && g.count > 0 && g.at + g.count * g.gap <= BATTLE.waveSeconds, `${d.id} ${n} ${g.kind}`).toBe(true);
      }
      expect(wave.reduce((sum, g) => sum + g.count, 0)).toBeLessThanOrEqual(ENDLESS.most);
    }
  });
  it('combinations change, and get larger', () => {
    const kinds = Array.from({ length: 30 }, (_, n) => [...new Set(waveOf(DEEP[0]!, 5, n).map((g) => g.kind))].sort().join());
    expect(new Set(kinds).size).toBeGreaterThan(12);
    const size = (n: number) => waveOf(DEEP[0]!, 5, n).reduce((sum, g) => sum + g.count, 0);
    expect(size(20) + size(21) + size(22)).toBeGreaterThan(size(0) + size(1) + size(2));
  });
});

describe.each(['rootkit', 'spoofer'] as const)('%ss', (kind) => {
  const who = `${kind}s` as const;
  const met: Save = { ...open, seen: [`met.${kind}`] };
  const kinds = (s: Save, waves = 60) => new Set(Array.from({ length: waves }, (_, n) => waveOf(DEEP[0]!, s.run!.seed, n, s.run!)).flat().map((g) => g.kind));
  it('come only to those who have met them', () => {
    expect(kinds(ok(startRun(open, first))).has(kind)).toBe(false);
    expect(kinds(ok(startRun(met, first))).has(kind)).toBe(true);
  });
  it('are decided when the run starts, also for a run of an older version', () => {
    const old = block(ok(startRun(open, first))).save;
    const s = ok(choose({ ...old, seen: [`met.${kind}`] }, old.run!.offer![0]!));
    expect(s.run!.state.def.waves[5]).toEqual(waveOf(DEEP[0]!, s.run!.seed, 5));
    const now = ok(startRun(met, first));
    const paid = block(now).save;
    const on = ok(choose(readSave(JSON.parse(JSON.stringify(paid))) as Save, paid.run!.offer![0]!));
    expect(on.run!.state.def.waves.slice(5)).toEqual([5, 6, 7, 8, 9].map((n) => waveOf(DEEP[0]!, now.run!.seed, n, { [who]: true })));
  });
  it('change nothing in the waves of those who have not', () => {
    for (let n = 0; n < 40; n++) expect(waveOf(DEEP[1]!, 12, n, {})).toEqual(waveOf(DEEP[1]!, 12, n));
  });
});

describe('a run', () => {
  it('opens after the boss, one network after the other', () => {
    expect(startRun(newGame(1), first).ok).toBe(false);
    expect([isDeepOpen(open, first), isDeepOpen(open, second)]).toEqual([true, false]);
    expect(isDeepOpen({ ...open, records: { [first]: { wave: ENDLESS.next, squad: ['tine'] } } }, second)).toBe(true);
  });
  it('has its own place next to a battle of the story', () => {
    const s = ok(startRun(ok(startBattle(open, 'relay1')), first));
    expect(s.run!.before).toBe(0);
    expect([s.battle!.zone, s.run!.network, s.run!.state.def.waves.length]).toEqual(['relay1', first, ENDLESS.block]);
    expect(startRun(s, first).ok).toBe(false);
  });
  it('pays every 5 waves, once, and then offers 3 different modifiers', () => {
    const s = ok(startRun(open, first));
    const paid = block(s);
    expect([paid.loot.cycles > 0, paid.save.cycles, paid.save.modules.length]).toEqual([true, paid.loot.cycles, 1]);
    expect(new Set(paid.save.run!.offer).size).toBe(3);
    expect(payBlock(paid.save, cleared(paid.save))).toBe(null);
    const again = readSave(JSON.parse(JSON.stringify(paid.save))) as Save;
    expect(again.run).toEqual(paid.save.run);
  });
  it('goes on from where it stood, with 5 new waves', () => {
    const paid = block(ok(startRun(open, first))).save;
    expect(choose(paid, MODIFIER_IDS.find((m) => !paid.run!.offer!.includes(m))!).ok).toBe(false);
    const s = ok(choose(paid, paid.run!.offer![0]!));
    const { state, offer, modifiers } = s.run!;
    expect([state.phase, state.wave, state.def.waves.length, offer, modifiers]).toEqual(['playing', 5, 10, null, [paid.run!.offer![0]]]);
    expect(state.def.waves[5]).toEqual(waveOf(DEEP[0]!, s.run!.seed, 5));
    expect(readSave(JSON.parse(JSON.stringify(s)))).toEqual(s);
  });
  it('a record is the waves cleared, with the squad, and only a better one replaces it', () => {
    let s = block(ok(startRun(open, first))).save;
    expect(s.records[first]).toEqual({ wave: 5, squad: open.squad });
    s = ok(choose(s, s.run!.offer![0]!));
    s = endRun(s, { ...s.run!.state, wave: 8, phase: 'lost' });
    expect([s.run, s.records[first]!.wave]).toEqual([null, 8]);
    const before = s.cycles;
    s = endRun(ok(startRun(s, first)), undefined);
    expect([s.records[first]!.wave, s.cycles]).toEqual([8, before]);
  });
  it('Signals come for a new record at every 10th wave, once', () => {
    const play = (start: Save, blocks: number) => {
      let s = ok(startRun(start, first));
      for (let i = 0; i < blocks; i++) {
        s = block(s).save;
        if (i < blocks - 1) s = ok(choose(s, s.run!.offer![0]!));
      }
      return endRun(s);
    };
    const s = play(open, 4);
    expect(s.signals).toBe(2 * SIGNALS.record);
    expect(play(s, 4).signals).toBe(s.signals);
    expect(play(s, 6).signals).toBe(3 * SIGNALS.record);
  });
  it('a long run stays small', () => {
    let s = ok(startRun(open, first));
    for (let i = 0; i < 14; i++) s = ok(choose(block(s).save, s.run!.offer?.[0] ?? block(s).save.run!.offer![0]!));
    expect(s.run!.state.wave).toBe(70);
    expect(JSON.stringify(s).length).toBeLessThan(60_000);
  });
  it('a wave is stored as it starts', () => {
    const s = ok(startRun(open, first));
    const state = { ...structuredClone(s.run!.state), wave: 2 };
    expect(ok(saveRun(s, state)).run!.state.wave).toBe(2);
  });
});

describe('modifiers', () => {
  it('there are 12, and at least 5 also cost something', () => {
    expect(MODIFIER_IDS).toHaveLength(12);
    expect(MODIFIER_IDS.filter((m) => MODIFIERS[m].bad).length).toBeGreaterThanOrEqual(5);
  });
  it.each(MODIFIER_IDS)('%s does what it says, and nothing for free', (id) => {
    const paid = block(ok(startRun(open, first))).save;
    paid.run!.offer = [id, id, id];
    paid.run!.state.core = 5;
    const before = paid.run!.state;
    const after = ok(choose(paid, id)).run!;
    const m = MODIFIERS[id];
    for (const a of open.squad) for (const [key, times] of Object.entries(m.agents ?? {})) expect(after.state.def.loadouts![a]![key as 'damage']).toBeCloseTo((before.def.loadouts![a]![key as 'damage'] as number) * times, 6);
    if (m.tough) expect(after.state.def.tough).toBeCloseTo(before.def.tough! * m.tough, 6);
    if (m.speed) expect(after.state.def.speed).toBeCloseTo(m.speed, 6);
    if (m.income) expect(after.state.def.income).toBeCloseTo(m.income, 6);
    if (m.bandwidth) expect(after.state.bandwidth).toBe(before.bandwidth + m.bandwidth);
    if (m.core) expect(after.state.core).toBe(Math.min(BATTLE.core, 5 + m.core));
    if (m.loot) expect(after.loot).toBeCloseTo(m.loot, 6);
    expect(Object.keys(m).some((k) => k !== 'good' && k !== 'bad' && k !== 'name')).toBe(true);
  });
});
