import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FAMILY_BONUS, GROWTH } from '../../../src/content/balance';
import { AGENT_IDS, joinAs, levelUp, newGame, rankUp, resetAgent, SAVE_VERSION } from '../../../src/economy/agents';
import { startBattle, resumeBattle } from '../../../src/economy/battles';
import { resumeRun } from '../../../src/economy/endless';
import { found } from '../../../src/economy/map';
import { readSave } from '../../../src/economy/migrations';
import { agentPower, loadout } from '../../../src/economy/power';
import type { AgentSave, Result, Save } from '../../../src/economy/types';
import { createBattle, hashState, step } from '../../../src/sim/battle';
import type { AgentId } from '../../../src/sim/types';

const ok = (r: Result): Save => {
  if (!r.ok) throw new Error(r.reason);
  return r.save;
};
const text = readFileSync(new URL('../fixtures/save-0.4.0.txt', import.meta.url), 'utf8');
const old = JSON.parse(text.slice(text.indexOf('{'))) as Save;
const five: AgentId[] = ['lintel', 'tine', 'murmur', 'hasp', 'vesper'];

describe('a save from the published 0.4.0', () => {
  const s = readSave(structuredClone(old)) as Save;
  it('keeps everything, and nobody grows or shrinks', () => {
    expect([old.version, s.version]).toEqual([3, SAVE_VERSION]);
    for (const key of Object.keys(old) as (keyof Save)[]) if (key !== 'version' && key !== 'agents') expect(s[key], key).toEqual(old[key]);
    for (const a of five) expect(s.agents[a]).toEqual({ ...old.agents[a], joined: { level: 1, rank: 1 } });
    expect(readSave(JSON.parse(JSON.stringify(s)))).toEqual(s);
  });
  it('goes on with its battle and its endless run exactly as before', () => {
    for (const [then, now] of [[old.battle!.state, resumeBattle(s)!], [old.run!.state, resumeRun(s)!]] as const) {
      const before = structuredClone(then);
      expect(hashState(now)).toBe(hashState(before));
      expect(now.def).toEqual(before.def);
      for (let i = 0; i < 600; i++) step(now, []);
      expect(now.enemies.length + now.stats.kills).toBeGreaterThan(0);
    }
  });
});

describe('agents found later', () => {
  const grown = (): Save => {
    const s = structuredClone(newGame(1));
    s.found = [...five];
    s.squad = ['tine', 'lintel', 'vesper'];
    for (const [a, level, rank] of [['tine', 21, 3], ['lintel', 20, 3], ['vesper', 19, 2]] as const) Object.assign(s.agents[a], { level, rank });
    s.cycles = 100_000;
    s.fragments.hunter = 500;
    return s;
  };
  it('join three levels below the squad, with its rank', () => {
    expect(joinAs(grown())).toEqual({ level: 17, rank: 2 });
    expect(joinAs(newGame(1))).toEqual({ level: 1, rank: 1 });
    const s = structuredClone(grown());
    found(s, 'sleet');
    expect(s.agents.sleet).toMatchObject({ level: 17, rank: 2, joined: { level: 17, rank: 2 }, spentCycles: 0, spentFragments: 0 });
  });
  it('join behind the strongest, so a small squad or one grown alone brings nothing extra', () => {
    expect(joinAs({ ...grown(), squad: ['tine'] })).toEqual({ level: 17, rank: 2 });
    let s = grown();
    for (const a of s.found) Object.assign(s.agents[a], { level: 1, rank: 1 });
    Object.assign(s.agents.tine, { level: 31, rank: 5 });
    s = { ...s, squad: ['tine'] };
    expect(joinAs(s).level).toBeLessThan(17);
    expect(joinAs(s).rank).toBeLessThanOrEqual(2);
  });
  it('give back only what was paid, however often they are reset', () => {
    let s = structuredClone(grown());
    found(s, 'sleet');
    const start = { cycles: s.cycles, fragments: { ...s.fragments }, sleet: structuredClone(s.agents.sleet) as AgentSave };
    for (let i = 0; i < 3; i++) {
      s = ok(rankUp(ok(levelUp(ok(levelUp(s, 'sleet')), 'sleet')), 'sleet'));
      expect(s.agents.sleet).toMatchObject({ level: 19, rank: 3 });
      s = ok(resetAgent(s, 'sleet'));
      expect({ cycles: s.cycles, fragments: s.fragments, sleet: s.agents.sleet }).toEqual(start);
    }
  });
  it('never start above the highest level or rank', () => {
    const s = grown();
    for (const a of s.squad) Object.assign(s.agents[a], { level: GROWTH.maxLevel, rank: 5 });
    expect(joinAs(s)).toEqual({ level: GROWTH.maxLevel - 3, rank: 5 });
  });
  it('a damaged starting level is not accepted', () => {
    const s = structuredClone(readSave(structuredClone(old)) as Save);
    s.agents.moth.joined = { level: 99, rank: 1 };
    expect(readSave(s)).toBe('damaged');
  });
});

describe('two or three of a family', () => {
  const team = (...squad: AgentId[]): Save => ({ ...newGame(1), found: [...AGENT_IDS], squad });
  it('help each other, and only while they are in the squad', () => {
    const [alone, two] = [team('lintel', 'tine'), team('lintel', 'cinder', 'tine')];
    for (const stat of ['damage', 'hp'] as const) expect(loadout(two, 'lintel')[stat] / loadout(alone, 'lintel')[stat]).toBeCloseTo(1 + FAMILY_BONUS[2]![stat] / 100, 10);
    expect(loadout(two, 'tine')).toEqual(loadout(alone, 'tine'));
    expect(loadout(two, 'sleet')).toEqual(loadout(alone, 'sleet'));
    expect(agentPower(two, 'cinder')).toBeGreaterThan(agentPower(alone, 'cinder'));
  });
  it('the big bonus is bigger in every way, and stays small enough for mixed teams', () => {
    expect(FAMILY_BONUS[3]!.damage).toBeGreaterThan(FAMILY_BONUS[2]!.damage);
    expect(FAMILY_BONUS[3]!.recharge).toBeGreaterThan(0);
    expect(FAMILY_BONUS[3]!.damage).toBeLessThanOrEqual(20);
  });
  it('goes into the battle, and a battle that has begun keeps it', () => {
    const s = ok(startBattle(team('lintel', 'cinder'), 'relay1'));
    expect(s.battle!.state.def.loadouts!.lintel!.damage).toBeCloseTo(1.06, 10);
    const other: Save = { ...s, squad: ['lintel'] };
    expect(resumeBattle(other)!.def.loadouts!.lintel!.damage).toBeCloseTo(1.06, 10);
  });
});
it('a battle with nine agents to choose from still takes only the squad', () => {
  const s = ok(startBattle({ ...newGame(1), found: [...AGENT_IDS] }, 'relay1'));
  expect(createBattle(s.battle!.state.def, 1).def.agents).toEqual(['tine', 'lintel']);
});
