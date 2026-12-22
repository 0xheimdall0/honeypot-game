import { describe, expect, it } from 'vitest';
import { OLD_MAIL_RELAY } from '../../../src/content/networks';
import { newGame as fresh } from '../../../src/economy/agents';
import { MAP } from '../../../src/content/map';
import { MEETING_ORDER } from '../../../src/content/practice';
import { autoEquip } from '../../../src/economy/auto';
import { starsOf } from '../../../src/economy/battles';
import { equip, SLOT_MAINS } from '../../../src/economy/modules';
import { nextStep, systems } from '../../../src/economy/next';
import { agentPower, loadout } from '../../../src/economy/power';
import type { Module, Rarity, Save, SetId, Slot } from '../../../src/economy/types';
import { createBattle } from '../../../src/sim/battle';

let id = 1;
const mod = (slot: Slot, set: SetId, rarity: Rarity = 0, plus = 0): Module => ({ id: id++, set, slot, rarity, main: SLOT_MAINS[slot]![0]!, plus, extras: [], spent: 0, locked: false });
const having = (...modules: Module[]): Save => ({ ...newGame(1), modules });
const worn = (s: Save) => s.agents.tine.modules;
const auto = (s: Save): Save => {
  const r = autoEquip(s, 'tine');
  if (!r.ok) throw new Error(r.reason);
  return r.save;
};

describe('auto-equip', () => {
  it('takes the strongest module for each slot', () => {
    const [weak, strong, other] = [mod(0, 'fork'), mod(0, 'overflow', 3), mod(2, 'coldStart')];
    expect(worn(auto(having(weak, strong, other)))).toEqual([strong.id, null, other.id]);
  });
  it('keeps a complete set when it is worth it', () => {
    const set = [mod(0, 'fork', 1), mod(1, 'fork', 1), mod(2, 'fork', 1)];
    const slightly = mod(1, 'overflow', 1, 1);
    expect(loadout(auto(having(...set, slightly)), 'tine').set).toEqual({ id: 'fork', pieces: 3 });
    const much = mod(1, 'overflow', 3, 10);
    expect(worn(auto(having(...set, much)))[1]).toBe(much.id);
  });
  it('never takes from another agent, and never makes things worse', () => {
    const [mine, theirs] = [mod(0, 'fork', 0), mod(0, 'fork', 3)];
    let s = having(mine, theirs);
    for (const [who, m] of [['tine', mine], ['hasp', theirs]] as const) {
      const r = equip(s, who, m.id, 0);
      if (r.ok) s = r.save;
    }
    expect([worn(auto(s))[0], auto(s).agents.hasp.modules[0]]).toEqual([mine.id, theirs.id]);
  });
  it('is quick with 600 modules', () => {
    const sets: SetId[] = ['overflow', 'packetLoss', 'zeroTrust', 'fork', 'handshake', 'coldStart'];
    const s = having(...Array.from({ length: 600 }, (_, i) => mod((i % 3) as Slot, sets[i % 6]!, (i % 4) as Rarity, i % 11)));
    const start = performance.now();
    expect(agentPower(auto(s), 'tine')).toBeGreaterThan(agentPower(s, 'tine'));
    expect(performance.now() - start).toBeLessThan(150);
  });
});

const newGame = (seed: number): Save => ({ ...fresh(seed), seen: MEETING_ORDER.map((a) => `practice.${a}`) });

describe('what to do next', () => {
  it('meets the agents found so far first, one at a time', () => {
    expect(nextStep({ ...fresh(1), seen: ['practice.tine', 'practice.lintel'] }).kind).toBe('place');
    let s: Save = { ...fresh(1), found: [...MEETING_ORDER] };
    for (const agent of MEETING_ORDER) {
      expect(nextStep(s)).toEqual({ kind: 'practice', agent });
      s = { ...s, seen: [...s.seen, `practice.${agent}`] };
    }
    expect(nextStep(s)).toEqual({ kind: 'place', id: 'home', scan: true });
  });
  const at = (...ids: string[]): Save['map'] => ({ cleared: ['home', ...ids], scanned: ['home', ...ids], uncovered: [], choices: {} });
  const won: Save = { ...newGame(1), map: at('relay1'), zones: { relay1: { wins: 1, stars: [true, false, false], dry: 0 } } };
  it('systems open one at a time', () => {
    expect(systems(newGame(1))).toEqual({ levels: false, ranks: false, modules: false });
    expect(systems({ ...won, modules: [mod(0, 'fork')] })).toEqual({ levels: true, ranks: false, modules: false });
    const levelled = structuredClone({ ...won, modules: [mod(0, 'fork')] });
    levelled.seen.push('system.levels');
    expect(systems(levelled).modules).toBe(true);
    levelled.fragments.hunter = 10;
    expect(systems(levelled).ranks).toBe(true);
  });
  it('suggests fighting first, then spending, then the next place', () => {
    expect(nextStep({ ...newGame(1), map: at() })).toEqual({ kind: 'place', id: 'relay1', scan: false });
    expect(nextStep({ ...won, cycles: 100 })).toMatchObject({ kind: 'level' });
    expect(nextStep(won)).toEqual({ kind: 'place', id: 'relay2', scan: false });
    const ranked = structuredClone({ ...won, cycles: 100 });
    ranked.fragments.hunter = 12;
    expect(nextStep(ranked)).toEqual({ kind: 'rank', agent: 'tine' });
  });
  it('sends a squad that is far too weak back to a zone it can win', () => {
    const s = structuredClone(won);
    for (const z of ['relay2', 'relay3', 'relay4']) s.zones[z] = { wins: 1, stars: [true, false, false], dry: 0 };
    s.map = at('relay1', 'relay2', 'lamp', 'relay3', 'cage', 'relay4', 'masks');
    expect(nextStep(s)).toEqual({ kind: 'fight', zone: 'relay2' });
  });
  it('at the end of the map, sends to a zone with a star left', () => {
    const s = structuredClone(won);
    s.map = at(...MAP.map((n) => n.id));
    s.zones['relay2'] = { wins: 1, stars: [true, true, true], dry: 0 };
    expect(nextStep(s)).toEqual({ kind: 'fight', zone: 'relay1' });
  });
});

it('stars follow the challenge of the zone', () => {
  const s = createBattle(OLD_MAIL_RELAY, 1);
  expect(starsOf('relay1', s)).toEqual([false, false, false]);
  s.phase = 'won';
  expect(starsOf('relay1', s)).toEqual([true, true, true]);
  s.core = 19;
  s.stats.wormCopies = 1;
  s.stats.locks = 1;
  expect([starsOf('relay1', s), starsOf('relay2', s), starsOf('relay4', s)]).toEqual([[true, false, false], [true, false, true], [true, false, false]]);
  s.agents.length = 0;
  expect(starsOf('relay5', s)[2]).toBe(true);
});
