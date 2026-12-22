import { describe, expect, it } from 'vitest';
import { ABILITY, AGENTS, BATTLE, CHILL, CHIP, POWER, RANK, TICKS_PER_SECOND as T, TRACE, VARIANT } from '../../src/content/balance';
import { VARIANTS } from '../../src/content/variants';
import { isHidden } from '../../src/sim/damage';
import { spawn } from '../../src/sim/enemies';
import { PLAIN, type Loadout } from '../../src/sim/loadout';
import type { AgentId, BattleState, EnemyKind, EnemyState, VariantId } from '../../src/sim/types';
import { agent, applyOrder, battle, line, run } from './helpers';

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
const quiet = (s: BattleState) => s.agents.forEach((a) => (a.nextShot = 1e9));
const lost = (e: EnemyState) => Math.round((1e6 - e.hp) * 100) / 100;
/** An agent that only uses its ability, as itself or as a variant. */
function only(id: AgentId, l: Partial<Loadout> = {}, node: 'a' | 'b' = 'b'): BattleState {
  const s = field([id, node, l]);
  quiet(s);
  return s;
}
const as = (variant: VariantId, rank = 1): BattleState => only(VARIANTS[variant].agent, { variant, rank });
const walked = (s: BattleState, e: EnemyState, ticks = 30): number => {
  const { y } = e;
  run(s, ticks);
  return Math.round((e.y - y) * 10) / 10;
};

describe('Rootkit', () => {
  it('no agent shoots at it until a Ghost has it in range. Then it stays found', () => {
    const s = field(['tine', 'b']);
    const e = put(s, 'rootkit', 'a', 20);
    run(s, 30);
    expect([isHidden(e), lost(e)]).toEqual([true, 0]);
    s.def.agents.push('vesper');
    applyOrder(s, { type: 'deploy', agent: 'vesper', node: 'a' });
    run(s, 2);
    expect(isHidden(e)).toBe(false);
    s.agents = s.agents.filter((a) => a.id === 'tine');
    run(s, 30);
    expect(lost(e)).toBeGreaterThan(0);
  });
  it('an area hits it, and only what a Ghost does finds it', () => {
    const s = field(['tine', 'b'], ['vesper', 'a']);
    s.agents[1]!.offlineUntil = 1e9;
    s.agents[1]!.offlineWhy = 'moving';
    const e = put(s, 'rootkit', 'b', 40);
    cast(s, 'tine', 0, 240);
    expect([lost(e), isHidden(e)]).toEqual([ABILITY.lanceDamage, true]);
    s.agents[1]!.offlineWhy = null;
    cast(s, 'vesper', 0, 240);
    expect(isHidden(e)).toBe(false);
  });
  it('Lintel holds it and hurts it', () => {
    const s = field(['lintel', 'b']);
    const e = put(s, 'rootkit', 'a', 99);
    run(s, 60);
    expect(e.mode).toBe('held');
    expect(lost(e)).toBeGreaterThan(0);
  });
});

describe('Cinder', () => {
  it('burns everything on the cables next to it, and holds nobody', () => {
    const s = field(['cinder', 'b']);
    const [near, far, hidden] = [put(s, 'worm', 'a', 60), put(s, 'worm', 'in', 60), put(s, 'trojan', 'a', 60)];
    run(s, 1);
    expect([lost(near), lost(far), lost(hidden)]).toEqual([AGENTS.cinder.damage, 0, 0]);
    near.pos = 99;
    run(s, 10);
    expect([near.from, near.mode]).toEqual(['b', 'move']);
  });
  it('Flare burns a cable, also what is hidden there, and lets everyone through', () => {
    const s = only('cinder');
    const [e, hidden] = [put(s, 'worm', 'a', 5), put(s, 'rootkit', 'a', 5)];
    cast(s, 'cinder', 0, 150);
    run(s, 30);
    expect([lost(e), lost(hidden)]).toEqual([ABILITY.flareHurt, ABILITY.flareHurt]);
    expect(e.pos).toBeGreaterThan(20);
    run(s, ABILITY.flareSeconds * T);
    expect(s.burns).toHaveLength(0);
  });
  it('from rank 3 Flare spreads to the cables that lead into it', () => {
    const s = only('cinder', { rank: 3 });
    const [on, before, after] = [put(s, 'worm', 'a', 5), put(s, 'worm', 'in', 5), put(s, 'worm', 'b', 5)];
    cast(s, 'cinder', 0, 150);
    run(s, 30);
    expect([lost(on), lost(before), lost(after)]).toEqual([ABILITY.flareHurt, ABILITY.flareHurt * RANK.flareSpread, 0]);
  });
  it('from rank 5 burning worms can’t copy themselves', () => {
    for (const rank of [4, 5]) {
      const s = field(['cinder', 'b', { rank }]);
      put(s, 'worm', 'a', 40).age = 8 * T - 5;
      run(s, 20);
      expect(s.enemies).toHaveLength(rank === 4 ? 2 : 1);
    }
  });
  it('Embers keep burning after the cable', () => {
    const s = field(['cinder', 'b', { chip: 'a' }]);
    const e = put(s, 'worm', 'a', 60);
    run(s, 1);
    e.cable = 0;
    Object.assign(e, { from: 'in', to: 'a', pos: 0, x: 0, y: 0, frozen: 1e9 });
    const before = lost(e);
    run(s, 60);
    expect(lost(e)).toBeGreaterThan(before);
    run(s, CHIP.embers.seconds * T);
    const after = lost(e);
    run(s, 30);
    expect(lost(e)).toBe(after);
  });
  it('Hearth holds one enemy, and burns half as much', () => {
    const s = field(['cinder', 'b', { chip: 'b' }]);
    const [one, two] = [put(s, 'worm', 'a', 99), put(s, 'worm', 'a', 98)];
    run(s, 1);
    expect(lost(one)).toBe(AGENTS.cinder.damage * CHIP.hearth.burn);
    run(s, 30);
    expect([one.mode, two.mode]).toEqual(['held', 'move']);
  });
  it('Hearth also burns a hidden Rootkit, once it holds it', () => {
    const s = field(['cinder', 'b', { chip: 'b' }]);
    const e = put(s, 'rootkit', 'a', 99);
    run(s, 40);
    expect([e.mode, isHidden(e), lost(e) > 0]).toEqual(['held', true, true]);
  });
  it('Kiln is hotter and shorter', () => {
    const s = as('kiln');
    const e = put(s, 'worm', 'a', 5);
    cast(s, 'cinder', 0, 150);
    run(s, 30);
    expect(lost(e)).toBe(ABILITY.flareHurt * VARIANT.kiln.heat);
    run(s, 60);
    expect(s.burns).toHaveLength(0);
  });
  it('Smoke slows a cable. Nobody locks or copies there', () => {
    const s = as('smoke');
    const e = put(s, 'worm', 'a', 5);
    const lock = put(s, 'ransomware', 'a', 98);
    e.age = 8 * T - 5;
    cast(s, 'cinder', 0, 150);
    expect(walked(s, e)).toBeCloseTo(26 * (1 - VARIANT.smoke.slow), 1);
    expect([s.enemies.length, agent(s, 'cinder').lockedBy, lock.from]).toEqual([2, 0, 'b']);
    expect(lost(e)).toBeCloseTo(ABILITY.flareHurt * VARIANT.smoke.heat, 0);
  });
});

describe('Sleet', () => {
  it('shoots at the three nearest', () => {
    const s = field(['sleet', 'b']);
    const all = [40, 50, 60, 70].map((pos) => put(s, 'worm', 'a', pos));
    run(s, 1);
    expect(all.map(lost)).toEqual([0, 1, 1, 1].map((n) => n * AGENTS.sleet.damage));
  });
  it('Hail hits everything in a circle, for longer from rank 3', () => {
    for (const rank of [1, 3]) {
      const s = only('sleet', { rank });
      const [e, away, hidden] = [put(s, 'worm', 'a', 0), put(s, 'worm', 'in', 0), put(s, 'rootkit', 'a', 0)];
      for (const x of s.enemies) x.frozen = 1e9;
      cast(s, 'sleet', 0, 100);
      run(s, 30 * 8);
      const total = ABILITY.hailHurt * (ABILITY.hailSeconds + (rank === 3 ? RANK.hailMore : 0));
      expect([lost(e), lost(away), lost(hidden)]).toEqual([total, 0, total]);
    }
  });
  it('from rank 5 each hit on the same enemy is stronger, up to a limit', () => {
    const s = field(['sleet', 'b', { rank: 5 }]);
    const e = put(s, 'worm', 'a', 60);
    e.frozen = 1e9;
    const hits = [];
    for (let i = 0; i < 14; i++) {
      const before = e.hp;
      agent(s, 'sleet').nextShot = 0;
      run(s, 1);
      hits.push((before - e.hp) / AGENTS.sleet.damage);
    }
    expect([hits[0], hits[1], hits[13]].map((n) => Math.round(n! * 100) / 100)).toEqual([1, 1.05, 1.5]);
  });
  it('Downpour hits six, Focus only one', () => {
    for (const chip of ['a', 'b'] as const) {
      const s = field(['sleet', 'b', { chip }]);
      const all = [40, 45, 50, 55, 60, 65, 70].map((pos) => put(s, 'worm', 'a', pos));
      run(s, 1);
      expect(all.map((e) => Math.round((lost(e) / AGENTS.sleet.damage) * 100) / 100)).toEqual(chip === 'a' ? [0, ...Array(6).fill(CHIP.downpour.damage)] : [0, 0, 0, 0, 0, 0, CHIP.focus.damage]);
    }
  });
  it('Squall wanders along a cable, away from the Core', () => {
    const s = as('squall');
    cast(s, 'sleet', 0, 150);
    const start = s.storms![0]!.y;
    run(s, 30);
    expect([start, Math.round(s.storms![0]!.y)]).toEqual([200, 200 - VARIANT.squall.speed]);
  });
  it('Icicle comes late and hits hard. From rank 3 whoever survives stands still', () => {
    const s = as('icicle', 3);
    const e = put(s, 'worm', 'a', 0);
    e.frozen = VARIANT.icicle.wait * T;
    cast(s, 'sleet', 0, 100);
    run(s, VARIANT.icicle.wait * T - 2);
    expect(lost(e)).toBe(0);
    run(s, 3);
    expect(lost(e)).toBe(VARIANT.icicle.damage);
    expect(walked(s, e, 20)).toBe(0);
  });
});

describe('Rime', () => {
  it('chills with every hit, up to a limit, and it wears off', () => {
    const s = field(['rime', 'b']);
    const e = put(s, 'worm', 'a', 10);
    run(s, 1);
    expect(e.chill!.share).toBe(POWER.rimeChill[0]);
    for (let i = 0; i < 9; i++) {
      agent(s, 'rime').nextShot = 0;
      run(s, 1);
    }
    expect(e.chill!.share).toBe(CHILL.max);
    quiet(s);
    expect(walked(s, e)).toBeCloseTo(26 * (1 - CHILL.max), 1);
    run(s, CHILL.seconds * T);
    Object.assign(e, { from: 'a', to: 'b', cable: 1, pos: 10, y: 110 });
    expect(walked(s, e)).toBeCloseTo(26, 1);
  });
  it('chill and Hasp together slow by 70% at most', () => {
    const s = field(['rime', 'b'], ['hasp', 'a', { chip: 'a' }]);
    quiet(s);
    const e = put(s, 'worm', 'a', 10);
    e.chill = { share: CHILL.max, until: 1e9 };
    expect(walked(s, e)).toBeCloseTo(26 * (1 - CHILL.most), 1);
  });
  it('Freeze stops everything in a circle, the Collector only a third as long', () => {
    const s = only('rime');
    const [e, boss] = [put(s, 'worm', 'a', 10), put(s, 'collector', 'a', 10)];
    cast(s, 'rime', 0, 110);
    expect(walked(s, e)).toBe(0);
    run(s, Math.ceil(ABILITY.freezeSeconds * CHILL.boss * T) - T + 5);
    expect([boss.y > 110, e.y]).toEqual([true, 110]);
    run(s, ABILITY.freezeSeconds * T);
    expect(e.y).toBeGreaterThan(110);
  });
  it('from rank 3 whatever stands still takes more damage', () => {
    const s = field(['rime', 'b', { rank: 3 }], ['tine', 'a']);
    quiet(s);
    const e = put(s, 'worm', 'a', 10);
    cast(s, 'rime', 0, 110);
    cast(s, 'tine', 0, 200);
    expect(lost(e)).toBeCloseTo(ABILITY.lanceDamage * (1 + RANK.frozenMore), 5);
  });
  it('from rank 5 a fully chilled enemy stops, once', () => {
    const s = field(['rime', 'b', { rank: 5 }]);
    const e = put(s, 'worm', 'a', 10);
    const hit = () => {
      agent(s, 'rime').nextShot = 0;
      run(s, 1);
    };
    for (let i = 0; i < 9 && !e.frozen; i++) hit();
    const until = e.frozen!;
    expect(until - s.tick).toBe(RANK.stopSeconds * T);
    run(s, 40);
    hit();
    expect(e.frozen).toBe(until);
  });
  it('Thaw does not repair whoever is locked, so a battle always ends', () => {
    const s = field(['rime', 'b', { chip: 'b' }], ['tine', 'a']);
    quiet(s);
    Object.assign(agent(s, 'tine'), { hp: 10, lockedBy: 999 });
    run(s, 60);
    expect(agent(s, 'tine').hp).toBeLessThanOrEqual(10);
  });
  it('whoever is frozen still turns towards an Echo', () => {
    const s = field(['rime', 'b'], ['murmur', 'a']);
    quiet(s);
    const e = put(s, 'worm', 'a', 50);
    cast(s, 'rime', 0, 150);
    cast(s, 'murmur', 0, 100);
    run(s, 5);
    expect([e.y, e.to]).toEqual([150, 'a']);
  });
  it('Black Ice spreads. Thaw chills nobody, and repairs agents nearby', () => {
    const s = field(['rime', 'b', { chip: 'a' }]);
    const [front, beside, far] = [put(s, 'worm', 'a', 60), put(s, 'worm', 'a', 40), put(s, 'worm', 'a', 5)];
    run(s, 1);
    expect([front, beside, far].map((e) => e.chill?.share ?? 0)).toEqual([POWER.rimeChill[0]!, POWER.rimeChill[0]! * CHIP.blackIce.share, 0]);
    const t = field(['rime', 'b', { chip: 'b' }], ['tine', 'a']);
    agent(t, 'tine').hp = 10;
    const e = put(t, 'collector', 'in', 0);
    run(t, 60);
    expect(e.chill).toBeUndefined();
    expect(agent(t, 'tine').hp).toBe(10 + 2 * CHIP.thaw.perSecond);
    run(t, 6000);
    expect(agent(t, 'tine').hp).toBeLessThanOrEqual(AGENTS.tine.hp);
  });
  it('Glaze makes a cable of ice. Everyone who steps on it stops once', () => {
    const s = as('glaze');
    const e = put(s, 'worm', 'a', 5);
    cast(s, 'rime', 0, 150);
    run(s, 1);
    expect(walked(s, e, VARIANT.glaze.hold * T - 2)).toBe(0);
    expect(walked(s, e)).toBeGreaterThan(24);
  });
  it('Shatter hurts more the colder they are, and uses it up before rank 3', () => {
    for (const rank of [1, 3]) {
      const s = as('shatter', rank);
      const [warm, cold] = [put(s, 'worm', 'a', 10), put(s, 'worm', 'a', 10)];
      cold.chill = { share: CHILL.max, until: 1e9 };
      cast(s, 'rime', 0, 110);
      expect([lost(warm), lost(cold)]).toEqual([VARIANT.shatter.least, VARIANT.shatter.most]);
      expect([!!cold.chill, warm.frozen]).toEqual([rank === 3, undefined]);
    }
  });
});

describe('Moth', () => {
  it('finds hidden enemies in range, and its trace keeps hurting without it', () => {
    const s = field(['moth', 'b']);
    const e = put(s, 'rootkit', 'a', 30);
    run(s, 2);
    expect(isHidden(e)).toBe(false);
    agent(s, 'moth').offlineWhy = 'down';
    agent(s, 'moth').offlineUntil = 1e9;
    const before = e.hp;
    run(s, (TRACE.seconds + 1) * T);
    expect(before - e.hp).toBeCloseTo(TRACE.perSecond * TRACE.seconds, -1);
  });
  it('goes for those without a trace first', () => {
    const s = field(['moth', 'b']);
    const [front, back] = [put(s, 'worm', 'a', 60), put(s, 'worm', 'a', 40)];
    run(s, 1);
    expect([!!front.traces, !!back.traces]).toEqual([true, false]);
    agent(s, 'moth').nextShot = 0;
    run(s, 1);
    expect(back.traces).toHaveLength(1);
  });
  it('Swarm clings to one enemy and jumps on when it falls. To two from rank 3', () => {
    for (const rank of [1, 3]) {
      const s = only('moth', { rank });
      const first = put(s, 'worm', 'a', 20, 5);
      const others = [put(s, 'worm', 'a', 30), put(s, 'worm', 'a', 40), put(s, 'worm', 'a', 50)];
      cast(s, 'moth', 0, 118);
      expect(first.swarm).toBeTruthy();
      run(s, 20);
      expect(others.filter((e) => e.swarm)).toHaveLength(rank === 3 ? 2 : 1);
      run(s, (ABILITY.swarmSeconds + 1) * T);
      expect(others.filter((e) => e.swarm && e.hp > 0)).toHaveLength(0);
    }
  });
  it('from rank 5 a trace shows what is hidden next to it', () => {
    for (const rank of [4, 5]) {
      const s = only('moth', { rank, range: 0.01 });
      put(s, 'worm', 'a', 20).traces = [{ until: 1e9, hurt: 1 }];
      const e = put(s, 'rootkit', 'a', 30);
      run(s, 30);
      expect(isHidden(e)).toBe(rank === 4);
    }
  });
  it('Gnaw leaves up to three traces. Glow leaves half of one, and finds farther', () => {
    const s = field(['moth', 'b', { chip: 'a' }]);
    const e = put(s, 'collector', 'a', 60);
    run(s, 120);
    expect(e.traces).toHaveLength(CHIP.gnaw.most);
    const g = field(['moth', 'b', { chip: 'b' }]);
    const [seen, shot] = [put(g, 'rootkit', 'in', 60), put(g, 'worm', 'a', 60)];
    run(g, 2);
    expect([isHidden(seen), shot.traces!.map((x) => x.hurt)]).toEqual([false, [TRACE.perSecond / 2]]);
  });
  it('Beacon finds everything inside and leaves a trace. Siphon brings Bandwidth', () => {
    const s = as('beacon');
    const e = put(s, 'rootkit', 'in', 0);
    cast(s, 'moth', 0, 30);
    run(s, 16);
    expect([isHidden(e), e.traces!.length]).toEqual([false, 1]);
    const p = as('siphon');
    p.def.income = 0;
    const from = put(p, 'worm', 'a', 5);
    const before = p.bandwidth;
    cast(p, 'moth', 0, 105);
    run(p, ABILITY.swarmSeconds * T);
    expect([lost(from), p.bandwidth - before]).toEqual([0, VARIANT.siphon.perSecond * ABILITY.swarmSeconds]);
  });
});
it('nothing here breaks when it lasts longer than the battle', () => {
  const s = field(['cinder', 'a'], ['moth', 'b']);
  s.def.waves = [[{ at: 0, kind: 'worm', count: 20, gap: 0.2, entry: 'in' }]];
  s.spawned = [0];
  for (let i = 0; i < 40 && s.phase === 'playing'; i++) {
    cast(s, 'cinder', 0, 50);
    if (s.enemies[0]) cast(s, 'moth', s.enemies[0].x, s.enemies[0].y);
    run(s, 60);
  }
  expect(s.phase).not.toBe('playing');
  expect(s.core).toBeLessThanOrEqual(BATTLE.core);
});
