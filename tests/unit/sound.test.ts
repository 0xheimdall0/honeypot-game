import { describe, expect, test } from 'vitest';
import { cueOf, danger } from '../../src/app/cues';
import { readVolumes } from '../../src/app/sound';
import { BATTLE } from '../../src/content/balance';
import { LEVELS, NORMAL, SOUNDS, type Sound } from '../../src/content/sound';
import { ZONES } from '../../src/content/zones';
import { AGENT_IDS } from '../../src/economy/agents';
import { createBattle } from '../../src/sim/battle';
import { graphOf } from '../../src/sim/graph';
import type { BattleState, EnemyKind, EnemyState } from '../../src/sim/types';

const battle = (): BattleState => {
  const { network, waves } = Object.values(ZONES)[0]!;
  return createBattle({ network, waves, agents: ['tine'] }, 1);
};
const enemy = (state: BattleState, kind: EnemyKind, away: number, more: Partial<EnemyState> = {}): EnemyState => {
  const graph = graphOf(state.def.network);
  const core = graph.nodes.get(graph.core)!;
  return { id: 1, kind, wave: 0, hp: 10, mode: 'move', from: '', to: '', cable: 0, pos: 0, x: core.x, y: core.y - away, lane: 0, age: 0, revealed: false, markedUntil: 0, spent: false, ...more };
};

describe('the tension of the music', () => {
  test('is nothing in an empty field, and after the battle', () => {
    const state = battle();
    expect(danger(state)).toBe(0);
    state.enemies = [enemy(state, 'worm', 10)];
    state.phase = 'lost';
    expect(danger(state)).toBe(0);
  });
  test('grows as a threat comes near, as the Core is hurt and with a boss', () => {
    const state = battle();
    const at = (kind: EnemyKind, away: number): number => danger({ ...state, enemies: [enemy(state, kind, away)] });
    expect(at('worm', 40)).toBeGreaterThan(at('worm', 200));
    expect(at('collector', 200)).toBeGreaterThan(at('worm', 200) + 0.2);
    state.enemies = [enemy(state, 'worm', 200)];
    const before = danger(state);
    state.core = BATTLE.core / 2;
    expect(danger(state)).toBeGreaterThan(before + 0.1);
  });
  test('never gives away what is hidden', () => {
    const state = battle();
    for (const kind of ['traffic', 'trojan', 'rootkit'] as const) expect(danger({ ...state, enemies: [enemy(state, kind, 5)] })).toBe(0);
    expect(danger({ ...state, enemies: [enemy(state, 'rootkit', 5, { revealed: true })] })).toBeGreaterThan(0.3);
  });
  test('stays between 0 and 1', () => {
    const state = battle();
    state.core = -5;
    state.enemies = Array.from({ length: 90 }, () => enemy(state, 'host', 0));
    expect(danger(state)).toBe(1);
  });
});
test('every agent has a sound for its shots and its ability', () => {
  const state = battle();
  for (const agent of AGENT_IDS) {
    expect(SOUNDS).toHaveProperty(cueOf({ type: 'shot', agent, enemy: 1, x: 90, y: 0 }, state)!.sound);
    expect(cueOf({ type: 'ability', agent, x: 90, y: 0, fromX: 0, fromY: 0 }, state)).toEqual({ sound: expect.stringMatching(/Ability$/), x: 90 });
  }
  expect(cueOf({ type: 'agentHit', agent: 'tine', amount: 1 }, state)).toBeNull();
});
test('no sound is longer or louder than it should be, and frequent ones can’t pile up', () => {
  for (const [id, sound] of Object.entries(SOUNDS) as [string, Sound][]) {
    for (const p of sound.parts) {
      expect(p.gain, id).toBeLessThanOrEqual(0.4);
      expect(p.gain, id).toBeGreaterThan(0.0001);
      expect((p.at ?? 0) + p.length, id).toBeLessThanOrEqual(2.5);
      expect(p.attack ?? 0.004, id).toBeLessThan(p.length);
    }
  }
  for (const id of ['firewall', 'hunter', 'decoy', 'crypto', 'ghost', 'hit', 'core', 'burst'] as const) expect((SOUNDS[id] as Sound).gap, id).toBeGreaterThan(0.05);
});
test('volumes that can’t be read fall back to normal', () => {
  const normal = { music: NORMAL, effects: NORMAL };
  for (const text of [null, '', 'x', 'null', '[]', '{"music":9,"effects":-1}', '{"music":1.5}']) expect(readVolumes(text)).toEqual(normal);
  expect(readVolumes('{"music":0,"effects":3}')).toEqual({ music: 0, effects: LEVELS.length - 1 });
});
