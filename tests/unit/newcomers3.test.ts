import { describe, expect, it } from 'vitest';
import { ABILITY, AGENTS, CHIP, ENEMIES, FIND, LAMP, MARK, RANK, TICKS_PER_SECOND as T, VARIANT } from '../../src/content/balance';
import { mark } from '../../src/sim/damage';
import { spawn } from '../../src/sim/enemies';
import { PLAIN, type Loadout } from '../../src/sim/loadout';
import type { AgentId, BattleState, EnemyKind, EnemyState, VariantId } from '../../src/sim/types';
import { agent, applyOrder, battle, line, run, runUntil } from './helpers';

/** in - a - b - core in a line, 100 apart. */
function field(...agents: [AgentId, 'a' | 'b', Partial<Loadout>?][]): BattleState {
  const s = battle({ ...line(), agents: agents.map(([id]) => id), loadouts: Object.fromEntries(agents.map(([id, , l]) => [id, { ...PLAIN, ...l }])) });
  for (const [id, node] of agents) applyOrder(s, { type: 'deploy', agent: id, node });
  return s;
}
function put(s: BattleState, kind: EnemyKind, from: 'in' | 'a' | 'b', pos: number, hp = 1e6): EnemyState {
  const i = ['in', 'a', 'b'].indexOf(from);
  return Object.assign(spawn(s, kind, 'in'), { hp, from, to: ['a', 'b', 'core'][i], cable: i, pos, mode: 'move', x: 0, y: i * 100 + pos });
}
const cast = (s: BattleState, id: AgentId, x: number, y: number) => applyOrder(s, { type: 'ability', agent: id, x, y });
const quiet = (s: BattleState) => (s.agents.forEach((a) => (a.nextShot = 1e9)), s);
const lost = (e: EnemyState) => Math.round((1e6 - e.hp) * 100) / 100;
const as = (variant: VariantId, rank = 1): Partial<Loadout> => ({ variant, rank });
const shots = (s: BattleState, id: AgentId, ticks: number): number => run(s, ticks).filter((e) => e.type === 'shot' && e.agent === id).length;
const refused = (events: { type: string }[]) => events[0]!.type === 'refused';

describe('Plumb', () => {
  it('shoots at the strongest enemy, anywhere on the field', () => {
    const s = field(['plumb', 'b']);
    const [far, near] = [put(s, 'worm', 'in', 2, 9e5), put(s, 'worm', 'b', 5, 5e5)];
    run(s, 2);
    expect([9e5 - far.hp, 5e5 - near.hp]).toEqual([AGENTS.plumb.damage, 0]);
    expect(shots(s, 'plumb', AGENTS.plumb.every * T - 5)).toBe(0);
  });
  it('Deadline destroys whoever has little left, and otherwise hits hard', () => {
    const s = quiet(field(['plumb', 'b']));
    const { hp } = ENEMIES.ransomware;
    const weak = put(s, 'ransomware', 'in', 50, hp * ABILITY.deadlineShare - 1);
    cast(s, 'plumb', 0, 50);
    expect([weak.hp <= 0, s.enemies.length, s.stats.kills]).toEqual([true, 0, 1]);
    const t = quiet(field(['plumb', 'b']));
    const strong = put(t, 'ransomware', 'in', 50);
    cast(t, 'plumb', 0, 50);
    expect(lost(strong)).toBe(ABILITY.deadlineHurt);
  });
  it('Deadline never destroys a boss, a masked or a hidden enemy', () => {
    const s = quiet(field(['plumb', 'b']));
    const boss = put(s, 'collector', 'in', 50, 500);
    cast(s, 'plumb', 0, 50);
    expect(boss.hp).toBe(500 - ABILITY.deadlineHurt);
    const t = quiet(field(['plumb', 'b']));
    const masked = put(t, 'spoofer', 'in', 50, 5);
    cast(t, 'plumb', 0, 50);
    expect([masked.hp, masked.mask]).toEqual([5, undefined]);
    const u = quiet(field(['plumb', 'b']));
    put(u, 'rootkit', 'in', 50, 5);
    expect(refused(cast(u, 'plumb', 0, 50))).toBe(true);
  });
  it('rank 3: ready in half the time when it destroys someone. Rank 5: what is left over goes on', () => {
    for (const [hp, share] of [[5, 0.5], [1e6, 1]] as const) {
      const s = quiet(field(['plumb', 'b', { rank: 3 }]));
      put(s, 'worm', 'in', 50, hp);
      cast(s, 'plumb', 0, 50);
      expect(agent(s, 'plumb').abilityReadyAt - s.tick).toBe(AGENTS.plumb.recharge * T * share);
    }
    const s = field(['plumb', 'b', { rank: 5 }]);
    const [first, next] = [put(s, 'worm', 'in', 50, 40), put(s, 'worm', 'in', 80, 30)];
    run(s, 2);
    expect([first.hp <= 0, next.hp <= 0]).toEqual([true, true]);
  });
  it('Counterweight is slower and heavier, Short Line faster and nearer', () => {
    const s = field(['plumb', 'b', { chip: 'a' }]);
    const e = put(s, 'worm', 'in', 5);
    run(s, 2);
    expect(lost(e)).toBeCloseTo(AGENTS.plumb.damage * CHIP.counterweight.damage, 5);
    expect(shots(s, 'plumb', AGENTS.plumb.every * T * CHIP.counterweight.every - 5)).toBe(0);
    const t = field(['plumb', 'b', { chip: 'b' }]);
    const far = put(t, 'worm', 'in', 2);
    run(t, 10);
    expect(lost(far)).toBe(0);
    Object.assign(far, { from: 'a', to: 'b', cable: 1, pos: 50 });
    expect(shots(t, 'plumb', 90)).toBeGreaterThanOrEqual(2);
  });
  it('Pendulum hits the three strongest. Level hits everything at one height', () => {
    const s = quiet(field(['plumb', 'b', as('pendulum')]));
    const es = [9e5, 8e5, 7e5, 6e5].map((hp, i) => put(s, 'worm', 'in', 10 + i * 20, hp));
    cast(s, 'plumb', 0, 0);
    expect(es.map((e, i) => [9e5, 8e5, 7e5, 6e5][i]! - e.hp)).toEqual([1, 1, 1, 0].map((n) => n * VARIANT.pendulum.damage));
    const t = quiet(field(['plumb', 'b', as('level', 3)]));
    const [on, off] = [put(t, 'worm', 'in', 50), put(t, 'worm', 'in', 80)];
    on.x = 300;
    cast(t, 'plumb', 0, 50);
    expect([lost(on), lost(off), (on.frozen ?? 0) > t.tick]).toEqual([VARIANT.level.damage, 0, true]);
  });
});

describe('Wick', () => {
  it('finds what is hidden, farther than it shoots', () => {
    const s = quiet(field(['wick', 'b']));
    const [rootkit, masked] = [put(s, 'rootkit', 'in', 15), put(s, 'spoofer', 'in', 20)];
    run(s, 1);
    expect(FIND.reach).toBeGreaterThan(AGENTS.wick.range);
    expect([rootkit.revealed, masked.mask]).toEqual([true, undefined]);
  });
  it('Lamp stays for a while. Whoever is in it is found and takes more damage', () => {
    const s = quiet(field(['wick', 'b', { range: 0.01 }], ['tine', 'a']));
    const e = put(s, 'rootkit', 'in', 50);
    e.frozen = 1e9;
    cast(s, 'wick', 0, 50);
    run(s, T);
    expect(e.revealed).toBe(true);
    agent(s, 'tine').nextShot = 0;
    run(s, 1);
    expect(lost(e)).toBeCloseTo(AGENTS.tine.damage * (1 + LAMP.bonus), 5);
    run(s, ABILITY.lampSeconds * T);
    expect([s.lights, e.markedUntil > s.tick]).toEqual([[], false]);
  });
  it('rank 3: the light lasts longer. Rank 5: whoever Wick finds is marked', () => {
    const s = quiet(field(['wick', 'b', { rank: 3 }]));
    cast(s, 'wick', 0, 50);
    expect(s.lights![0]!.until - s.tick).toBe((ABILITY.lampSeconds + RANK.lampMore) * T);
    const t = quiet(field(['wick', 'b', { rank: 5 }]));
    const e = put(t, 'rootkit', 'in', 50);
    run(t, 1);
    expect(e.markedUntil).toBeGreaterThan(t.tick + RANK.foundMark * T - 5);
    run(t, RANK.foundMark * T);
    expect(e.markedUntil).toBeLessThanOrEqual(t.tick); // only once
  });
  it('Long Wick finds and marks everything, and never shoots. Trimmed reaches half as far and hits harder', () => {
    const s = field(['wick', 'b', { chip: 'a', range: 0.1 }]);
    const e = put(s, 'rootkit', 'in', 2);
    expect(shots(s, 'wick', 60)).toBe(0);
    expect([e.markedUntil > s.tick, e.mark]).toEqual([true, CHIP.longWick.bonus]);
    expect(e.revealed).toBe(true);
    const t = field(['wick', 'b', { chip: 'b' }]);
    const o = put(t, 'worm', 'a', 80);
    run(t, 2);
    expect(lost(o)).toBeCloseTo(AGENTS.wick.damage * CHIP.trimmed.damage, 5);
  });
  it('Flash finds and stops a circle. Candle lights one agent', () => {
    const s = quiet(field(['wick', 'b', { ...as('flash'), range: 0.01 }]));
    const e = put(s, 'rootkit', 'in', 50);
    cast(s, 'wick', 0, 50);
    expect([e.revealed, e.frozen]).toEqual([true, s.tick + VARIANT.flash.seconds * T]);
    const t = quiet(field(['wick', 'b', as('candle')], ['tine', 'a']));
    const o = put(t, 'worm', 'in', 50);
    cast(t, 'wick', 0, 100);
    agent(t, 'tine').nextShot = 0;
    run(t, 1);
    expect(lost(o)).toBeCloseTo(AGENTS.tine.damage * VARIANT.candle.damage, 5);
  });
  it('a stronger mark stays under the Lamp', () => {
    expect(LAMP.bonus).toBeGreaterThan(MARK.bonus);
    const s = quiet(field(['wick', 'b']));
    const e = put(s, 'worm', 'in', 50);
    Object.assign(e, { markedUntil: 1e9, mark: 0.9 });
    cast(s, 'wick', 0, 50);
    run(s, 20);
    expect(e.mark).toBe(0.9);
  });
});

it('a battle with both, saved in the middle, goes on the same', () => {
  const s = field(['plumb', 'a', { rank: 5 }], ['wick', 'b', { ...as('candle', 5) }]);
  for (let i = 0; i < 6; i++) put(s, i % 2 ? 'rootkit' : 'spoofer', 'in', 20 + i * 10, 300);
  cast(s, 'wick', 0, 100);
  run(s, 20);
  const copy = JSON.parse(JSON.stringify(s)) as BattleState;
  runUntil(s, () => s.phase !== 'playing', 1200);
  runUntil(copy, () => copy.phase !== 'playing', 1200);
  expect(copy).toEqual(JSON.parse(JSON.stringify(s)));
});

describe('found in the review', () => {
  it('what a shot has left over counts a mark once', () => {
    const s = field(['plumb', 'b', { rank: 5 }]);
    const [first, next] = [put(s, 'trojan', 'a', 50, 40), put(s, 'worm', 'a', 55, 30)];
    first.revealed = true;
    for (const e of [first, next]) Object.assign(e, { markedUntil: 1e6, mark: 0.5 });
    next.hp = 39; // weaker than the first, so the first is shot
    const big = AGENTS.plumb.damage;
    next.hp = 39;
    const before = next.hp;
    s.def.loadouts!.plumb!.damage = 50 / big; // 75 with the mark: 40 for the first, 35 for the next
    run(s, 2);
    expect(first.hp).toBeLessThanOrEqual(0);
    expect(before - next.hp).toBeCloseTo(35, 5);
  });
  it('a short strong mark does not end a longer weak one', () => {
    const s = quiet(field(['wick', 'b']));
    const e = put(s, 'trojan', 'in', 5);
    mark(s, e, s.tick + 100, 0.3);
    mark(s, e, s.tick + 10, 0.4);
    expect(e.mark).toBe(0.4);
    e.frozen = 1e6;
    run(s, 20);
    expect([e.markedUntil > s.tick, e.mark ?? MARK.bonus]).toEqual([true, 0.3]);
    mark(s, e, s.tick + 10, 0.4);
    mark(s, e, s.tick + 60, 0.3); // the weak one comes second
    run(s, 20);
    expect(e.markedUntil > s.tick).toBe(true);
    run(s, 100);
    expect(e.markedUntil > s.tick).toBe(false);
  });
  it('a locked agent gets no new shield from Hasp, so that a lock ends some day', () => {
    const s = quiet(field(['hasp', 'b', { hp: 8 }], ['murmur', 'a']));
    const e = put(s, 'ransomware', 'a', 0);
    Object.assign(e, { mode: 'attached', from: 'a' });
    agent(s, 'murmur').lockedBy = e.id;
    runUntil(s, () => agent(s, 'murmur').offlineWhy !== null, 60 * T);
    expect(agent(s, 'murmur').offlineWhy).toBe('down');
  });
});
