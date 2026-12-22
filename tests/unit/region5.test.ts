import { describe, expect, it } from 'vitest';
import { AGENTS, ENEMIES, HOST, TICKS_PER_SECOND as T } from '../../src/content/balance';
import { hitEnemy } from '../../src/sim/damage';
import { spawn } from '../../src/sim/enemies';
import { PLAIN } from '../../src/sim/loadout';
import type { AgentId, BattleEvent, BattleState, EnemyState } from '../../src/sim/types';
import { agent, applyOrder, battle, line, run, runUntil } from './helpers';

function field(...agents: [AgentId, 'a' | 'b'][]): BattleState {
  const s = battle({ ...line(), agents: agents.map(([id]) => id) });
  for (const [id, node] of agents) applyOrder(s, { type: 'deploy', agent: id, node });
  return s;
}
const boss = (s: BattleState, i = 0, pos = 5): EnemyState => Object.assign(spawn(s, 'host', 'in'), { from: ['in', 'a', 'b'][i], to: ['a', 'b', 'core'][i], cable: i, pos, mode: 'move', x: 0, y: i * 100 + pos });
const quiet = (s: BattleState) => (s.agents.forEach((a) => (a.nextShot = 1e9)), s);
const hit = (s: BattleState, e: EnemyState, amount: number, by: AgentId = 'tine'): BattleEvent[] => {
  const events: BattleEvent[] = [];
  hitEnemy(s, e, amount, events, by);
  return events;
};
const guests = (s: BattleState) => s.enemies.filter((e) => e.kind !== 'host');
const FULL = ENEMIES.host.hp;

describe('the last boss', () => {
  it('shuts itself each time a part of it is gone, however heavy the hit', () => {
    const s = quiet(field(['tine', 'b']));
    const e = boss(s);
    expect(hit(s, e, FULL * 5).map((x) => x.type)).toEqual(['shut']);
    expect([e.hp, e.doors]).toEqual([FULL * (HOST.doors / (HOST.doors + 1)), 1]);
    hit(s, e, 500);
    expect(e.hp).toBe(FULL * (HOST.doors / (HOST.doors + 1)));
  });
  it('while it is shut it stands still, and at every entrance someone comes in', () => {
    const s = quiet(field(['tine', 'b']));
    const e = boss(s);
    hit(s, e, FULL);
    const { pos } = e;
    run(s, HOST.seconds * T - 1);
    expect(e.pos).toBe(pos);
    expect(guests(s).map((g) => g.kind)).toEqual(Array(HOST.each[0]!).fill(HOST.guests[0]));
    run(s, 10);
    expect(e.pos).toBeGreaterThan(pos);
    expect(guests(s)).toHaveLength(HOST.each[0]!);
  });
  it('opens as often as it has doors, each time for others, and then it can be destroyed', () => {
    const s = quiet(field(['tine', 'b']));
    const e = boss(s);
    for (let i = 0; i < HOST.doors; i++) {
      hit(s, e, FULL);
      run(s, HOST.seconds * T);
    }
    expect(e.hp).toBeGreaterThan(0);
    expect(hit(s, e, FULL).some((x) => x.type === 'killed')).toBe(true);
    expect(new Set(guests(s).map((g) => g.kind))).toEqual(new Set(HOST.guests));
  });
  it('nobody wastes a shot on it while it is shut, and the shots go to the others', () => {
    const s = field(['tine', 'b']);
    const e = boss(s, 1, 50);
    hit(s, e, FULL);
    agent(s, 'tine').nextShot = 0;
    expect(run(s, 5).some((x) => x.type === 'shot')).toBe(false);
    const other = Object.assign(spawn(s, 'worm', 'in'), { from: 'a', to: 'b', cable: 1, pos: 20, mode: 'move', y: 120 });
    run(s, 2);
    expect(other.hp).toBeLessThan(ENEMIES.worm.hp);
  });
  it('can’t be held, sent back, pulled over or destroyed by a Deadline', () => {
    for (const id of ['lintel', 'bollard', 'eddy'] as const) {
      const s = quiet(field([id, 'b']));
      const e = boss(s, 1, 99.9);
      run(s, 3);
      expect(e.to, id).toBe('core');
      expect(agent(s, id).hp).toBe(AGENTS[id].hp - ENEMIES.host.damage);
    }
    const s = quiet(field(['plumb', 'b']));
    const e = Object.assign(boss(s, 0, 50), { doors: HOST.doors, hp: 200 });
    applyOrder(s, { type: 'ability', agent: 'plumb', x: 0, y: 50 });
    expect([e.hp > 0, e.hp < 200]).toEqual([true, true]);
  });
  it('a battle against it ends, also when nobody is there, and goes on the same after a pause', () => {
    const s = field();
    boss(s);
    runUntil(s, () => s.phase !== 'playing', 200 * T);
    expect(s.phase).toBe('lost');
    const t = field(['tine', 'b']);
    hit(t, boss(t), FULL);
    run(t, 20);
    const copy = JSON.parse(JSON.stringify(t)) as BattleState;
    run(t, 300);
    run(copy, 300);
    expect(JSON.parse(JSON.stringify(copy))).toEqual(JSON.parse(JSON.stringify(t)));
  });
  it('takes no ability while it is shut: Deadline, Swing and Pierce go to others, or are refused', () => {
    for (const variant of [undefined, 'pendulum', 'spire'] as const) {
      const id = variant === 'spire' ? 'tine' : 'plumb';
      const s = quiet(field([id, 'b']));
      s.def.loadouts = { [id]: { ...PLAIN, ...(variant ? { variant } : {}) } };
      const e = boss(s, 1, 50);
      hit(s, e, FULL);
      const cast = () => applyOrder(s, { type: 'ability', agent: id, x: 0, y: 150 });
      expect(cast()[0]!.type, variant).toBe('refused');
      expect(agent(s, id).abilityReadyAt).toBeLessThanOrEqual(s.tick);
      const other = Object.assign(spawn(s, 'trojan', 'in'), { from: 'a', to: 'b', cable: 1, pos: 60, mode: 'move', x: 0, y: 160, hp: 1e5, revealed: true });
      cast();
      expect(other.hp, variant).toBeLessThan(1e5);
    }
  });
  it('Recoil leaves it where it is while it is shut', () => {
    const s = quiet(field(['lintel', 'b']));
    s.def.loadouts = { lintel: { ...PLAIN, variant: 'recoil' } };
    const e = boss(s, 1, 50);
    hit(s, e, FULL);
    applyOrder(s, { type: 'ability', agent: 'lintel', x: 0, y: 150 });
    expect(e.pos).toBe(50);
  });
});
