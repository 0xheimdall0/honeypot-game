import { describe, expect, it } from 'vitest';
import { AGENTS, ENEMIES, LIKENESS, MASKS, TICKS_PER_SECOND as T } from '../../src/content/balance';
import { hitEnemy } from '../../src/sim/damage';
import { spawn } from '../../src/sim/enemies';
import type { AgentId, BattleEvent, BattleState, EnemyKind, EnemyState } from '../../src/sim/types';
import { agent, applyOrder, battle, line, run, runUntil } from './helpers';

function field(...agents: [AgentId, 'a' | 'b'][]): BattleState {
  const s = battle({ ...line(), agents: agents.map(([id]) => id) });
  for (const [id, node] of agents) applyOrder(s, { type: 'deploy', agent: id, node });
  return s;
}
function put(s: BattleState, kind: EnemyKind, i: number, pos: number, hp = 1e6): EnemyState {
  return Object.assign(spawn(s, kind, 'in'), { hp, from: ['in', 'a', 'b'][i], to: ['a', 'b', 'core'][i], cable: i, pos, mode: 'move', x: 0, y: i * 100 + pos });
}
const quiet = (s: BattleState) => (s.agents.forEach((a) => (a.nextShot = 1e9)), s);
const lost = (e: EnemyState) => 1e6 - e.hp;

describe('Spoofer', () => {
  it('comes in the look of someone else, and always one that exists', () => {
    const s = field();
    const masks = Array.from({ length: 60 }, () => spawn(s, 'spoofer', 'in').mask!);
    expect(new Set(masks)).toEqual(new Set(MASKS));
    expect(spawn(s, 'worm', 'in').mask).toBeUndefined();
  });
  it('the first hit only takes off the mask, however heavy it is', () => {
    const s = quiet(field(['tine', 'b']));
    const e = put(s, 'spoofer', 1, 40);
    const events = applyOrder(s, { type: 'ability', agent: 'tine', x: 0, y: 100 });
    expect([lost(e), e.mask, events.some((e) => e.type === 'revealed')]).toEqual([0, undefined, true]);
    agent(s, 'tine').abilityReadyAt = 0;
    applyOrder(s, { type: 'ability', agent: 'tine', x: 0, y: 100 });
    expect(lost(e)).toBeGreaterThan(90);
  });
  it('a Ghost takes it off without wasting a hit, in range or with its ability', () => {
    for (const id of ['vesper', 'moth'] as const) {
      const s = quiet(field([id, 'b']));
      const e = put(s, 'spoofer', 1, 40);
      run(s, 1);
      expect([e.mask, lost(e)], id).toEqual([undefined, 0]);
    }
    const s = quiet(field(['vesper', 'b']));
    const far = put(s, 'spoofer', 0, 10);
    run(s, 1);
    expect(far.mask).toBeDefined();
    applyOrder(s, { type: 'ability', agent: 'vesper', x: 0, y: 10 });
    expect(far.mask).toBeUndefined();
  });
  it('passing an agent takes it off, and it behaves like none of those it looks like', () => {
    const s = quiet(field(['tine', 'b']));
    const e = put(s, 'spoofer', 1, 99);
    e.mask = 'ransomware';
    run(s, 5);
    expect([e.mask, agent(s, 'tine').lockedBy]).toEqual([undefined, 0]);
    const t = field();
    put(t, 'spoofer', 0, 1).mask = 'worm';
    run(t, 9 * T);
    expect(t.enemies).toHaveLength(1);
  });
});

describe('the second boss', () => {
  const hit = (s: BattleState, e: EnemyState, by: AgentId, amount: number): BattleEvent[] => {
    const events: BattleEvent[] = [];
    hitEnemy(s, e, amount, events, by);
    return events;
  };
  it('takes the look of whoever hurt it most. That agent can’t hurt it then, everyone else can', () => {
    const s = quiet(field(['tine', 'b'], ['sleet', 'a']));
    const e = put(s, 'likeness', 0, 5);
    hit(s, e, 'tine', 50);
    hit(s, e, 'sleet', 20);
    expect(e.face).toBeUndefined();
    run(s, LIKENESS.bare * T + 1);
    expect(e.face).toBe('tine');
    const { hp } = e;
    expect(hit(s, e, 'tine', 100).some((e) => e.type === 'parried')).toBe(true);
    expect(e.hp).toBe(hp);
    hit(s, e, 'sleet', 100);
    expect(e.hp).toBe(hp - 100);
  });
  it('changes after a while, with a moment in between when everyone can hurt it', () => {
    const s = quiet(field(['tine', 'b'], ['sleet', 'a']));
    const e = put(s, 'likeness', 0, 5);
    hit(s, e, 'tine', 50);
    runUntil(s, () => e.face === 'tine');
    hit(s, e, 'sleet', 10);
    run(s, LIKENESS.wears * T + 1);
    expect(e.face).toBeUndefined();
    hit(s, e, 'tine', 5);
    run(s, LIKENESS.bare * T + 1);
    expect(e.face).toBe('sleet');
  });
  it('stays bare until someone has hurt it, and a battle against it ends', () => {
    const s = quiet(field(['tine', 'b']));
    const e = put(s, 'likeness', 0, 5);
    run(s, 10 * T);
    expect(e.face).toBeUndefined();
    const t = field(['tine', 'b']);
    put(t, 'likeness', 0, 5);
    runUntil(t, () => t.phase !== 'playing', 200 * T);
    expect(t.phase).toBe('lost');
  });
  it('shots, abilities and everything that stays on the field count for their agent', () => {
    const uses: [AgentId, 'shot' | 'ability'][] = [['tine', 'shot'], ['sleet', 'ability'], ['cinder', 'ability'], ['moth', 'ability'], ['rime', 'shot'], ['foil', 'shot']];
    for (const [id, how] of uses) {
      const s = field([id, 'b']);
      const e = put(s, 'likeness', 1, 60);
      if (how === 'ability') quiet(s), applyOrder(s, { type: 'ability', agent: id, x: 0, y: 160 });
      e.face = id;
      e.faceUntil = 1e9;
      run(s, 40);
      expect(lost(e), id).toBe(0);
      e.face = 'hasp';
      if (how === 'shot') agent(s, id).nextShot = 0;
      run(s, 40);
      expect(lost(e), id).toBeGreaterThan(0);
    }
  });
  it('can’t be held, sent back or pulled over', () => {
    for (const id of ['lintel', 'bollard', 'eddy'] as const) {
      const s = quiet(field([id, 'b']));
      const e = put(s, 'likeness', 1, 99.9);
      run(s, 3);
      expect(e.to, id).toBe('core');
      expect(agent(s, id).hp).toBe(AGENTS[id].hp - ENEMIES.likeness.damage);
    }
  });
});
