import { describe, expect, it } from 'vitest';
import { ABILITY, AGENTS, CHIP, ENEMIES, RANK, SET3 } from '../../src/content/balance';
import { fullHp } from '../../src/sim/damage';
import { rangeOf } from '../../src/sim/agents';
import { spawn } from '../../src/sim/enemies';
import { PLAIN, type Loadout } from '../../src/sim/loadout';
import type { AgentId, BattleState, EnemyKind, EnemyState } from '../../src/sim/types';
import { agent, applyOrder, battle, line, run } from './helpers';

/** in - a - b - core in a line, 100 apart. Agents: [id, node, what they have]. */
function field(...agents: [AgentId, 'a' | 'b', Partial<Loadout>?][]): BattleState {
  const s = battle({ ...line(), loadouts: Object.fromEntries(agents.map(([id, , l]) => [id, { ...PLAIN, ...l }])) });
  for (const [id, node] of agents) applyOrder(s, { type: 'deploy', agent: id, node });
  return s;
}
/** An enemy `pos` along the cable out of `from`. */
function put(s: BattleState, kind: EnemyKind, from: 'in' | 'a' | 'b', pos: number, hp = 1e6): EnemyState {
  const e = spawn(s, kind, 'in');
  const i = ['in', 'a', 'b'].indexOf(from);
  return Object.assign(e, { hp, from, to: ['a', 'b', 'core'][i], cable: i, pos, mode: 'move', x: 0, y: i * 100 + pos });
}
const cast = (s: BattleState, id: AgentId, x: number, y: number) => applyOrder(s, { type: 'ability', agent: id, x, y });
const quiet = (s: BattleState) => s.agents.forEach((a) => (a.nextShot = 1e9));
const lost = (e: EnemyState) => 1e6 - e.hp;

describe('growth in battle', () => {
  it('multiplies damage, integrity, range, recharge and Bandwidth', () => {
    const s = field(['tine', 'b', { damage: 2, hp: 3, range: 1.5, recharge: 0.5, refund: 9 }]);
    const e = put(s, 'worm', 'in', 60);
    expect([fullHp(s, agent(s, 'tine')), agent(s, 'tine').hp, rangeOf(s, agent(s, 'tine'))]).toEqual([300, 300, 135 * 1.5]);
    expect(s.bandwidth).toBe(1000 - AGENTS.tine.cost + 9);
    run(s, 1);
    expect(lost(e)).toBe(48);
    cast(s, 'tine', 0, 0);
    expect([lost(e), agent(s, 'tine').abilityReadyAt]).toEqual([48 + 2 * ABILITY.lanceDamage, 1 + 7 * 30]);
  });
  it('tougher zones raise enemy integrity and damage, not Core damage', () => {
    const s = field(['tine', 'a']);
    s.def.tough = 2;
    expect(spawn(s, 'worm', 'in').hp).toBe(2 * ENEMIES.worm.hp);
    quiet(s);
    s.enemies = [];
    put(s, 'worm', 'in', 99.9);
    run(s, 1);
    expect(agent(s, 'tine').hp).toBe(100 - 14);
    put(s, 'worm', 'b', 99.9);
    run(s, 1);
    expect(s.core).toBe(18);
  });
  it('shields grow with Hasp and with the agent receiving them', () => {
    const s = field(['hasp', 'a', { hp: 2 }], ['tine', 'b', { shield: 1.5 }]);
    cast(s, 'hasp', 0, 200);
    expect(agent(s, 'tine').shield).toBe(ABILITY.unlockShield * 3);
  });
});

describe('chips', () => {
  const crowd = (s: BattleState, n: number) => Array.from({ length: n }, () => put(s, 'worm', 'in', 99.9));
  it('Keystone holds twice as many and can’t be moved', () => {
    const s = field(['lintel', 'a', { chip: 'a' }]);
    quiet(s);
    crowd(s, 8);
    run(s, 1);
    expect(s.enemies.filter((e) => e.mode === 'held')).toHaveLength(6);
    expect(applyOrder(s, { type: 'reroute', agent: 'lintel', node: 'b' })[0]).toMatchObject({ type: 'refused', reason: 'fixed' });
  });
  it('Threshold holds one, and hurts everything that passes', () => {
    const s = field(['lintel', 'a', { chip: 'b' }]);
    quiet(s);
    const all = crowd(s, 4);
    run(s, 1);
    expect(all.map((e) => lost(e) > 0)).toEqual([false, true, true, true]);
    expect(lost(all[1]!)).toBeCloseTo(AGENTS.lintel.damage * CHIP.threshold.hurt);
  });
  it('Long Shot reaches farther with slower, heavier shots', () => {
    const s = field(['tine', 'b', { chip: 'a' }]);
    const e = put(s, 'traffic', 'in', 10);
    e.kind = 'controller';
    run(s, 1);
    expect(rangeOf(s, agent(s, 'tine'))).toBe(135 * CHIP.longShot.range);
    expect(lost(e)).toBeCloseTo(24 * CHIP.longShot.damage);
    expect(agent(s, 'tine').nextShot).toBe(1 + Math.floor(0.8 * CHIP.longShot.every * 30));
  });
  it('Volley hits 3 targets for less each', () => {
    const s = field(['tine', 'b', { chip: 'b' }]);
    const all = [0, 1, 2, 3].map((i) => put(s, 'worm', 'a', 40 + i));
    run(s, 1);
    expect(all.filter((e) => Math.abs(lost(e) - 24 * CHIP.volley.damage) < 1e-6)).toHaveLength(3);
  });
  it('Siren takes more damage', () => {
    const s = field(['murmur', 'a', { chip: 'a' }]);
    quiet(s);
    put(s, 'worm', 'in', 99.9);
    run(s, 1);
    expect(agent(s, 'murmur').hp).toBeCloseTo(220 - 7 * CHIP.siren.taken);
  });
  it('Mirage leaves a false Core where it was', () => {
    const s = field(['murmur', 'a', { chip: 'b' }]);
    const e = put(s, 'worm', 'b', 30);
    applyOrder(s, { type: 'reroute', agent: 'murmur', node: 'b' });
    expect(s.echo).toMatchObject({ node: 'a', until: CHIP.mirage.seconds * 30 });
    run(s, 2);
    expect(e.to).toBe('b');
    run(s, 90);
    expect(s.echo).toBe(null);
  });
  it('Deep Freeze slows more and no longer shields', () => {
    const plain = field(['hasp', 'a']), deep = field(['hasp', 'a', { chip: 'a' }]);
    const [p, d] = [plain, deep].map((s) => (quiet(s), put(s, 'worm', 'in', 50)));
    for (const s of [plain, deep]) run(s, 30);
    expect(d!.pos).toBeLessThan(p!.pos);
    expect([agent(plain, 'hasp').shield > 0, agent(deep, 'hasp').shield]).toEqual([true, 0]);
  });
  it('Guardian shields twice as fast and twice as much, and slows half as much', () => {
    const plain = field(['hasp', 'a']), guard = field(['hasp', 'a', { chip: 'b' }]);
    const e = put(guard, 'worm', 'in', 50);
    for (const s of [plain, guard]) quiet(s), run(s, 30);
    expect(agent(guard, 'hasp').shield).toBe(2 * agent(plain, 'hasp').shield);
    expect(e.pos).toBeCloseTo(50 + 26 * (1 - 0.35 / 2));
    for (const s of [plain, guard]) run(s, 30 * 60);
    expect(agent(guard, 'hasp').shield).toBe(2 * agent(plain, 'hasp').shield);
  });
  it('Spotlight marks one enemy at a time, for 80%', () => {
    const s = field(['vesper', 'a', { chip: 'a' }]);
    const first = put(s, 'worm', 'in', 60);
    run(s, 1);
    const second = put(s, 'worm', 'a', 10);
    run(s, 15);
    expect([first.markedUntil > s.tick, second.markedUntil > s.tick]).toEqual([false, true]);
    const before = lost(second);
    run(s, 15);
    expect(lost(second) - before).toBeCloseTo(9 * 1.8);
  });
  it('Lantern marks everything in range for 50% and shoots for half', () => {
    const s = field(['vesper', 'a', { chip: 'b' }], ['tine', 'b']);
    const all = [put(s, 'worm', 'in', 60), put(s, 'worm', 'in', 70)];
    for (const id of ['tine', 'vesper'] as const) agent(s, id).nextShot = 1e9;
    run(s, 16);
    expect(all.map((e) => [e.markedUntil > s.tick, lost(e)])).toEqual([[true, 0], [true, 0]]);
    agent(s, 'vesper').nextShot = 0;
    run(s, 1);
    expect(Math.max(...all.map(lost))).toBeCloseTo((9 / 2) * 1.5);
    agent(s, 'vesper').nextShot = 1e9;
    for (const e of all) e.hp = 1000;
    agent(s, 'tine').nextShot = 0;
    run(s, 1);
    expect(Math.min(...all.map((e) => e.hp))).toBeCloseTo(1000 - 24 * 1.5);
  });
});

describe('rank 3', () => {
  it('Seal hurts enemies on the cable', () => {
    const s = field(['lintel', 'b', { rank: 3 }]);
    quiet(s);
    const e = put(s, 'worm', 'in', 50);
    cast(s, 'lintel', 0, 50);
    run(s, 60);
    expect([e.pos, lost(e)]).toEqual([50, 2 * RANK.sealHurt]);
  });
  it('each enemy Lance destroys shortens its recharge, up to a limit', () => {
    const s = field(['tine', 'b', { rank: 3 }]);
    for (let i = 0; i < 2; i++) put(s, 'worm', 'a', 50, 1);
    cast(s, 'tine', 0, 100);
    expect(agent(s, 'tine').abilityReadyAt).toBe((AGENTS.tine.recharge - 2 * RANK.lanceBack) * 30);
    agent(s, 'tine').abilityReadyAt = 0;
    for (let i = 0; i < 20; i++) put(s, 'worm', 'a', 50, 1);
    cast(s, 'tine', 0, 100);
    expect(agent(s, 'tine').abilityReadyAt).toBe((AGENTS.tine.recharge - RANK.lanceBackMax) * 30);
  });
  it('Echo bursts when it ends', () => {
    const s = field(['murmur', 'b', { rank: 3, damage: 2 }]);
    quiet(s);
    cast(s, 'murmur', 0, 100);
    run(s, 178);
    const near = put(s, 'worm', 'a', 10), far = put(s, 'worm', 'b', 90);
    run(s, 3);
    expect([lost(near), lost(far)]).toEqual([2 * RANK.burst, 0]);
  });
  it('Unlock also shields agents nearby', () => {
    const s = field(['hasp', 'a', { rank: 3 }], ['tine', 'b']);
    cast(s, 'hasp', 0, 200);
    expect([agent(s, 'tine').shield, agent(s, 'hasp').shield]).toEqual([90, 90 * RANK.unlockAround]);
  });
  it('Sweep stays in place for 3 seconds', () => {
    const s = field(['vesper', 'b', { rank: 3 }]);
    quiet(s);
    cast(s, 'vesper', 0, 40);
    run(s, 60);
    const late = put(s, 'worm', 'in', 40);
    run(s, 16);
    expect(late.markedUntil).toBeGreaterThan(s.tick);
    run(s, 60);
    const later = put(s, 'worm', 'in', 40);
    run(s, 16);
    expect(later.markedUntil).toBe(0);
  });
});

describe('rank 5', () => {
  it('Lintel stands up again, once', () => {
    const s = field(['lintel', 'a', { rank: 5 }]);
    quiet(s);
    const fall = () => {
      agent(s, 'lintel').hp = 1;
      put(s, 'worm', 'in', 99.9).spent = true;
      s.enemies.at(-1)!.kind = 'drone';
      for (let i = 0; i < 3; i++) put(s, 'worm', 'in', 99.8);
      run(s, 40);
    };
    fall();
    expect([agent(s, 'lintel').offlineWhy, agent(s, 'lintel').hp > 1]).toEqual([null, true]);
    fall();
    expect(agent(s, 'lintel').offlineWhy).toBe('down');
  });
  it('Tine’s first shot at each enemy does double damage', () => {
    const s = field(['tine', 'b', { rank: 5 }]);
    const e = put(s, 'worm', 'a', 50);
    run(s, 1);
    expect(lost(e)).toBe(48);
    run(s, 24);
    expect(lost(e)).toBe(72);
  });
  it('drones that pass Murmur are weakened', () => {
    const s = field(['murmur', 'a', { rank: 5 }]);
    quiet(s);
    const drone = put(s, 'drone', 'in', 99.9), worm = put(s, 'worm', 'in', 99.9);
    run(s, 1);
    expect([drone.hp, worm.hp]).toEqual([5e5, 1e6]);
  });
  it('locks near Hasp end by themselves after 4 seconds', () => {
    const s = field(['hasp', 'b', { rank: 5 }], ['tine', 'a', { hp: 50 }]);
    quiet(s);
    put(s, 'ransomware', 'in', 99.9);
    run(s, 2);
    expect(agent(s, 'tine').lockedBy).not.toBe(0);
    run(s, RANK.lockSeconds * 30 - 5);
    expect(agent(s, 'tine').lockedBy).not.toBe(0);
    run(s, 10);
    expect(agent(s, 'tine').lockedBy).toBe(0);
  });
  it('marked enemies give 1 extra Bandwidth with Vesper', () => {
    const s = field(['vesper', 'b', { rank: 5 }]);
    const e = put(s, 'worm', 'a', 50, 1);
    e.markedUntil = 999;
    const before = s.bandwidth;
    run(s, 1);
    expect(s.bandwidth - before).toBe(ENEMIES.worm.reward + RANK.markReward);
  });
});

describe('sets of three', () => {
  const set = (id: NonNullable<Loadout['set']>['id']): Partial<Loadout> => ({ set: { id, pieces: 3 } });
  it('two pieces do not change behavior', () => {
    const s = field(['tine', 'b', { set: { id: 'fork', pieces: 2 } }]);
    const all = [put(s, 'worm', 'a', 50, 2e6), put(s, 'worm', 'a', 51)];
    run(s, 100);
    expect(lost(all[1]!)).toBe(0);
  });
  it('Overflow blasts enemies nearby when a shield breaks', () => {
    const s = field(['murmur', 'a', set('overflow')]);
    quiet(s);
    agent(s, 'murmur').shield = 3;
    const e = put(s, 'worm', 'in', 99.9), far = put(s, 'worm', 'b', 50);
    run(s, 1);
    expect([lost(e), lost(far)]).toEqual([SET3.overflow.damage, 0]);
  });
  it('an enemy the blast destroys does nothing more', () => {
    const s = field(['murmur', 'a', set('overflow')]);
    quiet(s);
    agent(s, 'murmur').shield = 3;
    put(s, 'worm', 'in', 99.9);
    put(s, 'ransomware', 'in', 99.9, 1);
    put(s, 'worm', 'in', 60, 1).age = 1e6;
    run(s, 1);
    expect([agent(s, 'murmur').lockedBy, s.stats.wormCopies, s.enemies.length]).toEqual([0, 0, 1]);
  });
  it('Packet Loss sometimes throws slowed enemies back', () => {
    const back = (withHasp: boolean) => {
      const s = field(['tine', 'b', set('packetLoss')], ...(withHasp ? [['hasp', 'a'] as [AgentId, 'a']] : []));
      const e = put(s, 'worm', 'a', 50);
      let times = 0;
      for (let i = 0; i < 1500; i++) {
        const before = e.pos;
        e.age = 0;
        run(s, 1);
        if (e.pos < before) times++;
        if (e.pos > 90) e.pos = 50;
        else if (e.pos < 20) e.pos = 50;
        s.enemies = [e];
      }
      return times;
    };
    expect(back(true)).toBeGreaterThan(3);
    expect(back(false)).toBeLessThan(25);
  });
  it('Zero Trust reveals and marks enemies passing its socket', () => {
    const s = field(['tine', 'a', set('zeroTrust')]);
    quiet(s);
    const e = put(s, 'worm', 'in', 99.9);
    run(s, 1);
    expect(e.markedUntil).toBeGreaterThan(s.tick + 60);
  });
  it('Fork hits a second target with every 4th shot', () => {
    const s = field(['tine', 'b', set('fork')]);
    put(s, 'controller', 'a', 50, 2e6);
    const other = put(s, 'controller', 'a', 51);
    const shots = run(s, 24 * 8).filter((e) => e.type === 'shot').length;
    expect([shots, lost(other)]).toEqual([10, 48]);
  });
  it('Handshake takes time off the nearest agent’s recharge', () => {
    const s = field(['hasp', 'a', set('handshake')], ['tine', 'b']);
    agent(s, 'tine').abilityReadyAt = 300;
    cast(s, 'hasp', 0, 100);
    expect(agent(s, 'tine').abilityReadyAt).toBe(300 - SET3.handshake.seconds * 30);
  });
  it('Cold Start moves in half the time, then hits twice as hard', () => {
    const s = field(['tine', 'a', set('coldStart')]);
    applyOrder(s, { type: 'reroute', agent: 'tine', node: 'b' });
    expect(agent(s, 'tine').offlineUntil).toBe(30);
    const e = put(s, 'controller', 'a', 30);
    run(s, 31);
    expect(lost(e)).toBe(48);
    agent(s, 'tine').nextShot = 1e9;
    run(s, 160);
    agent(s, 'tine').nextShot = 0;
    e.pos = 50;
    e.from = 'a', e.to = 'b', e.cable = 1, e.mode = 'move';
    run(s, 2);
    expect(lost(e)).toBe(72);
  });
});
