import { describe, expect, it } from 'vitest';
import { ABILITY, AGENTS, BATTLE, BOOST, CHIP, ENEMIES, FOIL, MARK, POWER, RANK, TICKS_PER_SECOND as T, VARIANT } from '../../src/content/balance';
import { VARIANTS } from '../../src/content/variants';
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

describe('Foil', () => {
  it('ransomware near it locks nobody. Foil takes a hit instead', () => {
    const s = quiet(field(['foil', 'b'], ['tine', 'a']));
    const e = put(s, 'ransomware', 'in', 99);
    const events = run(s, 5);
    expect([agent(s, 'tine').lockedBy, e.spent, e.mode]).toEqual([0, true, 'move']);
    expect(agent(s, 'foil').hp).toBe(AGENTS.foil.hp - ENEMIES.ransomware.damage * FOIL.takes);
    expect(agent(s, 'tine').hp).toBe(AGENTS.tine.hp);
    expect(events.some((e) => e.type === 'foiled')).toBe(true);
  });
  it('can’t be locked itself, but protects nobody far away or while it is down', () => {
    const s = quiet(field(['foil', 'b']));
    put(s, 'ransomware', 'a', 99);
    run(s, 5);
    expect(agent(s, 'foil').lockedBy).toBe(0);
    const t = quiet(field(['foil', 'b', { range: 0.5 }], ['tine', 'a']));
    put(t, 'ransomware', 'in', 99);
    run(t, 5);
    expect(agent(t, 'tine').lockedBy).toBeGreaterThan(0);
    const u = quiet(field(['foil', 'b'], ['tine', 'a']));
    Object.assign(agent(u, 'foil'), { offlineWhy: 'down', offlineUntil: 1e9 });
    put(u, 'ransomware', 'in', 99);
    run(u, 5);
    expect(agent(u, 'tine').lockedBy).toBeGreaterThan(0);
  });
  it('spyware near it steals nothing', () => {
    const [near, far] = [quiet(field(['foil', 'b'])), quiet(field(['foil', 'b']))];
    const [e, o] = [put(near, 'spyware', 'a', 50), put(far, 'spyware', 'in', 5)];
    run(near, T + 5);
    run(far, T + 5);
    expect([e.loot ?? 0, (o.loot ?? 0) > 0]).toEqual([0, true]);
  });
  it('Double lets one other agent attack twice as often for 8 seconds, 3 longer from rank 3', () => {
    const count = (rank: number, wait: number, double: boolean): number => {
      const s = field(['foil', 'b', { rank }], ['tine', 'a']);
      agent(s, 'foil').nextShot = 1e9;
      const e = put(s, 'worm', 'a', 5);
      if (double) cast(s, 'foil', 0, 100);
      run(s, wait);
      Object.assign(e, { from: 'a', to: 'b', cable: 1, pos: 5, mode: 'move', y: 105 });
      return shots(s, 'tine', 60);
    };
    expect(count(1, 0, true)).toBe(2 * count(1, 0, false) - 1);
    expect(count(1, (ABILITY.doubleSeconds + 1) * T, true)).toBe(count(1, (ABILITY.doubleSeconds + 1) * T, false));
    expect(count(3, (ABILITY.doubleSeconds + 1) * T - 60, true)).toBeGreaterThan(count(3, 0, false));
    const alone = field(['foil', 'b']);
    expect(refused(cast(alone, 'foil', 0, 200))).toBe(true);
  });
  it('rank 5: whoever it fools loses half its integrity', () => {
    const s = quiet(field(['foil', 'b', { rank: 5 }]));
    const e = put(s, 'ransomware', 'a', 99);
    run(s, 5);
    expect(lost(e)).toBe(1e6 * (1 - RANK.fooledHp));
  });
  it('Scapegoat takes half of what hits agents nearby', () => {
    const s = quiet(field(['foil', 'b', { chip: 'a' }], ['tine', 'a']));
    put(s, 'trojan', 'in', 99);
    run(s, 5);
    const { damage } = ENEMIES.trojan;
    expect([AGENTS.tine.hp - agent(s, 'tine').hp, AGENTS.foil.hp - agent(s, 'foil').hp]).toEqual([damage * (1 - CHIP.scapegoat.share), damage * CHIP.scapegoat.share]);
  });
  it('Understudy recharges sooner, and protects only itself', () => {
    const s = quiet(field(['foil', 'b', { chip: 'b' }], ['tine', 'a']));
    cast(s, 'foil', 0, 100);
    expect(agent(s, 'foil').abilityReadyAt).toBe(Math.floor(AGENTS.foil.recharge * CHIP.understudy.recharge * T));
    put(s, 'ransomware', 'in', 99);
    run(s, 5);
    expect(agent(s, 'tine').lockedBy).toBeGreaterThan(0);
  });
  it('Troupe speeds everyone up. With Dummy nothing hurts or locks one agent', () => {
    const s = quiet(field(['foil', 'b', as('troupe')], ['tine', 'a']));
    cast(s, 'foil', 0, 0);
    expect(s.agents.map((a) => a.doubled?.rate)).toEqual([VARIANT.troupe.rate, VARIANT.troupe.rate]);
    const t = quiet(field(['foil', 'b', { ...as('dummy'), range: 0.3 }], ['tine', 'a']));
    cast(t, 'foil', 0, 100);
    put(t, 'trojan', 'in', 99);
    put(t, 'ransomware', 'in', 98);
    run(t, 10);
    expect([agent(t, 'tine').hp, agent(t, 'tine').lockedBy]).toEqual([AGENTS.tine.hp, 0]);
    run(t, VARIANT.dummy.seconds * T);
    put(t, 'trojan', 'in', 99);
    run(t, 5);
    expect(agent(t, 'tine').hp).toBeLessThan(AGENTS.tine.hp);
  });
});

describe('Eddy', () => {
  it('sends whoever passes back one cable, once, and is not hurt by it', () => {
    const s = quiet(field(['eddy', 'b']));
    const e = put(s, 'worm', 'a', 99);
    run(s, 5);
    expect([e.from, e.to, e.mode]).toEqual(['b', 'a', 'move']);
    expect(agent(s, 'eddy').hp).toBe(AGENTS.eddy.hp);
    runUntil(s, () => e.from === 'b' && e.to === 'core');
    expect(agent(s, 'eddy').hp).toBeLessThan(AGENTS.eddy.hp);
  });
  it('neither harmless traffic nor the boss', () => {
    for (const kind of ['traffic', 'collector'] as const) {
      const s = quiet(field(['eddy', 'b']));
      const e = put(s, kind, 'a', 99.9);
      run(s, 5);
      expect(e.to, kind).toBe('core');
    }
  });
  it('Turn lets everything in the circle walk away from the Core for 3 seconds, then on again', () => {
    for (const rank of [1, 3]) {
      const s = quiet(field(['eddy', 'b', { rank }]));
      const [e, far] = [put(s, 'worm', 'a', 60), put(s, 'worm', 'in', 5)];
      cast(s, 'eddy', 0, 160);
      run(s, 30);
      expect([e.y < 140, far.y > 20]).toEqual([true, true]);
      const until = (ABILITY.turnSeconds + (rank === 3 ? RANK.turnMore : 0)) * T;
      run(s, until - 32);
      const { y } = e;
      run(s, 1);
      expect(e.y).toBeLessThanOrEqual(y);
      run(s, 10);
      expect(e.y).toBeGreaterThan(y);
    }
  });
  it('whoever reaches the end of the cable waits there, and comes to nobody', () => {
    const s = quiet(field(['eddy', 'b'], ['tine', 'a']));
    const e = put(s, 'worm', 'a', 10);
    cast(s, 'eddy', 0, 120);
    run(s, 60);
    expect([e.y, agent(s, 'tine').hp]).toEqual([100, AGENTS.tine.hp]);
  });
  it('a boss walks back for a third of the time', () => {
    const s = quiet(field(['eddy', 'b']));
    const e = put(s, 'collector', 'a', 50);
    cast(s, 'eddy', 0, 150);
    expect(e.back).toBe(Math.floor((ABILITY.turnSeconds * T) / 3));
  });
  it('rank 5 marks whoever it sends back', () => {
    const s = quiet(field(['eddy', 'b', { rank: 5 }]));
    const e = put(s, 'worm', 'a', 99);
    run(s, 5);
    expect(e.markedUntil).toBeGreaterThan(s.tick + (MARK.shotSeconds - 1) * T);
  });
  it('Whirlpool sends back twice and hits half as hard. Riptide hurts, and never shoots', () => {
    const s = field(['eddy', 'b', { chip: 'a' }]);
    const e = put(s, 'worm', 'a', 99);
    run(s, 1);
    expect(lost(e)).toBe(AGENTS.eddy.damage * CHIP.whirlpool.damage);
    quiet(s);
    runUntil(s, () => e.sent === 2);
    const t = field(['eddy', 'b', { chip: 'b' }]);
    const o = put(t, 'worm', 'a', 80);
    run(t, 10);
    expect(lost(o)).toBe(0);
    run(t, 30);
    expect(lost(o)).toBe(CHIP.riptide.hurt);
  });
  it('Gyre pulls everyone on a cable together, and holds them. Backwash sends one back to the start', () => {
    const s = quiet(field(['eddy', 'b', as('gyre')]));
    const es = [20, 50, 90].map((pos) => put(s, 'worm', 'a', pos));
    cast(s, 'eddy', 10, 155);
    expect(es.map((e) => e.y)).toEqual([155, 155, 155]);
    run(s, 15);
    expect(es.map((e) => e.y)).toEqual([155, 155, 155]);
    run(s, VARIANT.gyre.hold * T + 10);
    expect(es[0]!.y).toBeGreaterThan(155);
    const t = quiet(field(['eddy', 'b', as('backwash')]));
    const [near, other] = [put(t, 'spyware', 'b', 60), put(t, 'worm', 'a', 60)];
    cast(t, 'eddy', 0, 250);
    run(t, 1);
    expect([near.y < 3, other.y > 150]).toEqual([true, true]);
    const u = quiet(field(['eddy', 'b', as('backwash')]));
    put(u, 'collector', 'b', 60);
    expect(refused(cast(u, 'eddy', 0, 260))).toBe(true);
  });
});

describe('Splice', () => {
  const hurt = (l: Partial<Loadout> = {}): BattleState => {
    const s = quiet(field(['splice', 'b', l], ['tine', 'a']));
    agent(s, 'tine').hp = 10;
    return s;
  };
  it('repairs agents nearby every second, up to full, but nobody who is locked', () => {
    const s = hurt();
    run(s, 2 * T);
    expect(agent(s, 'tine').hp).toBe(10 + 2 * POWER.spliceRepair[0]!);
    run(s, 60 * T);
    expect(agent(s, 'tine').hp).toBe(AGENTS.tine.hp);
    const t = hurt();
    agent(t, 'tine').lockedBy = 999;
    run(t, 2 * T);
    expect(agent(t, 'tine').hp).toBe(10);
  });
  it('Restart brings an agent back at once, whole, and hitting harder for 5 seconds', () => {
    const s = hurt();
    Object.assign(agent(s, 'tine'), { hp: 0, offlineWhy: 'down', offlineUntil: 1e9 });
    const e = put(s, 'worm', 'a', 5);
    const events = cast(s, 'splice', 0, 100);
    expect(events.some((e) => e.type === 'online')).toBe(true);
    expect([agent(s, 'tine').offlineWhy, agent(s, 'tine').hp]).toEqual([null, AGENTS.tine.hp]);
    agent(s, 'tine').nextShot = 0;
    run(s, 1);
    expect(lost(e)).toBe(AGENTS.tine.damage * BOOST.damage);
    const t = hurt();
    agent(t, 'tine').lockedBy = 999;
    expect(refused(cast(t, 'splice', 0, 100))).toBe(true);
  });
  it('rank 3: the restarted agent’s ability is ready sooner. Rank 5: agents nearby come back in half the time', () => {
    const s = hurt({ rank: 3 });
    agent(s, 'tine').abilityReadyAt = 1000;
    cast(s, 'splice', 0, 100);
    expect(agent(s, 'tine').abilityReadyAt).toBe(1000 - RANK.restartReady * T);
    for (const [rank, share] of [[1, 1], [5, RANK.rebootShare]] as const) {
      const t = hurt({ rank });
      agent(t, 'tine').hp = 1;
      put(t, 'trojan', 'in', 99);
      runUntil(t, () => agent(t, 'tine').offlineWhy === 'down');
      expect(agent(t, 'tine').offlineUntil - t.tick).toBe(BATTLE.rebootSeconds * T * share);
    }
  });
  it('Solder repairs only the most damaged one, faster. Live Wire repairs nobody, and others hit harder', () => {
    const s = hurt({ chip: 'a' });
    agent(s, 'splice').hp = 100;
    run(s, T);
    expect([agent(s, 'tine').hp, agent(s, 'splice').hp]).toEqual([10 + POWER.spliceRepair[0]! * CHIP.solder.times, 100]);
    const t = hurt({ chip: 'b' });
    const e = put(t, 'worm', 'a', 5);
    agent(t, 'tine').nextShot = 0;
    run(t, 1);
    expect(lost(e)).toBeCloseTo(AGENTS.tine.damage * (1 + CHIP.liveWire.more), 5);
    run(t, 2 * T);
    expect(agent(t, 'tine').hp).toBe(10);
  });
  it('Patch repairs everyone by a share. Jumper makes an ability ready', () => {
    const s = hurt(as('patch'));
    cast(s, 'splice', 0, 0);
    expect(agent(s, 'tine').hp).toBe(10 + AGENTS.tine.hp * VARIANT.patch.share);
    const t = hurt(as('jumper'));
    expect(refused(cast(t, 'splice', 0, 100))).toBe(true);
    agent(t, 'tine').abilityReadyAt = 1000;
    cast(t, 'splice', 0, 100);
    expect(agent(t, 'tine').abilityReadyAt).toBeLessThanOrEqual(t.tick);
    expect(agent(t, 'tine').boost).toBeGreaterThan(t.tick);
  });
});

describe('Bollard', () => {
  it('holds the strongest that came, and lets go of a weaker one', () => {
    const s = quiet(field(['bollard', 'b']));
    const [weak, strong, weakest] = [put(s, 'worm', 'a', 99.5, 1000), put(s, 'trojan', 'a', 90, 5000), put(s, 'worm', 'a', 75, 500)];
    run(s, 3);
    expect(weak.mode).toBe('held');
    run(s, 30);
    expect([strong.mode, weak.to, weakest.to]).toEqual(['held', 'core', 'core']);
  });
  it('holds ransomware too, but not the boss', () => {
    const s = quiet(field(['bollard', 'b']));
    const e = put(s, 'ransomware', 'a', 99.5);
    run(s, 3);
    expect([e.mode, agent(s, 'bollard').lockedBy]).toEqual(['held', 0]);
    const t = quiet(field(['bollard', 'b']));
    const boss = put(t, 'collector', 'a', 99.9);
    run(t, 5);
    expect(boss.to).toBe('core');
  });
  it('Anchor stops everything near it for 3 seconds, and hurts it from rank 3', () => {
    for (const rank of [1, 3]) {
      const s = quiet(field(['bollard', 'b', { rank }]));
      const [near, far, boss] = [put(s, 'worm', 'a', 50), put(s, 'worm', 'in', 20), put(s, 'collector', 'a', 40)];
      cast(s, 'bollard', 0, 0);
      run(s, T);
      expect([near.y, far.y > 40]).toEqual([150, true]);
      expect(boss.y - 140).toBeCloseTo(ENEMIES.collector.speed / 3, 5);
      expect(lost(near)).toBe(rank === 3 ? RANK.anchorHurt : 0);
      run(s, ABILITY.anchorSeconds * T);
      expect(near.y).toBeGreaterThan(150);
    }
  });
  it('rank 5: what it holds does half the damage', () => {
    const taken = (rank: number): number => {
      const s = quiet(field(['bollard', 'b', { rank }]));
      put(s, 'trojan', 'a', 99.5);
      run(s, 65);
      return AGENTS.bollard.hp - agent(s, 'bollard').hp;
    };
    expect(taken(5)).toBe(taken(1) * RANK.heldHurts);
  });
  it('Chain holds two and hurts each half as much. Ballast hits harder, and only what it holds', () => {
    const s = field(['bollard', 'b', { chip: 'a' }]);
    agent(s, 'bollard').nextShot = 10;
    const es = [put(s, 'worm', 'a', 99.5), put(s, 'worm', 'a', 99)];
    run(s, 12);
    expect(es.map((e) => [e.mode, lost(e)])).toEqual([0, 1].map(() => ['held', AGENTS.bollard.damage * CHIP.chain.damage]));
    const t = field(['bollard', 'b', { chip: 'b' }]);
    const e = put(t, 'worm', 'a', 80);
    run(t, 15);
    expect(lost(e)).toBe(0);
    run(t, 25);
    expect([e.mode, lost(e) >= AGENTS.bollard.damage * CHIP.ballast.damage]).toEqual(['held', true]);
  });
  it('Capstan pulls one over and holds it, also off a locked agent. Mooring anchors anywhere', () => {
    const s = quiet(field(['bollard', 'b', as('capstan')], ['tine', 'a']));
    const e = put(s, 'ransomware', 'in', 99.5);
    runUntil(s, () => agent(s, 'tine').lockedBy > 0);
    cast(s, 'bollard', 0, 100);
    run(s, 5);
    expect([agent(s, 'tine').lockedBy, e.mode, e.from]).toEqual([0, 'held', 'b']);
    const t = quiet(field(['bollard', 'b', as('mooring')]));
    const o = put(t, 'worm', 'in', 50);
    cast(t, 'bollard', 0, 50);
    run(t, 30);
    expect(o.y).toBe(50);
  });
});

describe('what the review found', () => {
  it('Splice never repairs itself, and Solder is not spent on it', () => {
    const s = quiet(field(['splice', 'b', { chip: 'a' }], ['tine', 'a']));
    [agent(s, 'splice').hp, agent(s, 'tine').hp] = [20, 60];
    run(s, 61);
    expect(agent(s, 'splice').hp).toBe(20);
    expect(agent(s, 'tine').hp).toBeGreaterThan(60);
  });
  it('Bollard compares how strong they are when whole, and keeps the one it has among equals', () => {
    const s = quiet(field(['bollard', 'b']));
    const worn = put(s, 'ransomware', 'a', 99, 5);
    run(s, 5);
    const [fresh, equal] = [put(s, 'worm', 'a', 99), put(s, 'ransomware', 'a', 99)];
    run(s, 5);
    expect([worn.mode, fresh.mode, equal.mode]).toEqual(['held', 'move', 'move']);
  });
  it('ransomware can never lock Bollard, not even while it holds someone stronger', () => {
    const s = quiet(field(['bollard', 'b']));
    put(s, 'spoofer', 'a', 99);
    run(s, 5);
    put(s, 'ransomware', 'a', 99);
    run(s, 10);
    expect([agent(s, 'bollard').lockedBy, s.stats.locks ?? 0]).toEqual([0, 0]);
  });
  it('a logic bomb that is pushed out keeps ticking', () => {
    const s = quiet(field(['bollard', 'b']));
    const bomb = put(s, 'bomb', 'a', 99);
    run(s, 60);
    expect(bomb.mode).toBe('held');
    put(s, 'ransomware', 'a', 99);
    run(s, 5);
    expect(bomb.mode).toBe('move');
    expect(bomb.age).toBeGreaterThan(60);
  });
  it('a held worm that Backwash returns gets its full time again', () => {
    const s = quiet(field(['eddy', 'a', as('backwash')], ['lintel', 'b']));
    const e = put(s, 'worm', 'a', 99);
    run(s, 300);
    expect(e.mode).toBe('held');
    cast(s, 'eddy', 0, 200);
    run(s, 30);
    expect(s.enemies).toHaveLength(1);
  });
  it('Backwash and Capstan take only whom the player can see', () => {
    for (const [id, variant] of [['eddy', 'backwash'], ['bollard', 'capstan']] as const) {
      const s = quiet(field([id, 'b', as(variant)]));
      const hidden = put(s, 'rootkit', 'in', 50);
      expect(refused(cast(s, id, 0, 50)), variant).toBe(true);
      const seen = put(s, 'worm', 'in', 65);
      cast(s, id, 0, 52);
      expect([hidden.mode, hidden.pos, hidden.y, seen.y !== 65], variant).toEqual(['move', 50, 50, true]);
    }
  });
  it('Eddy sends nobody nearer to the Core', () => {
    const s = quiet(field(['eddy', 'a']));
    const e = Object.assign(put(s, 'worm', 'a', 1), { from: 'b', to: 'a', pos: 99.5 });
    s.echo = { node: 'in', until: 1e9 } as typeof s.echo;
    run(s, 4);
    expect([e.sent ?? 0, e.to]).toEqual([0, 'in']);
  });
  it('whoever was turned walks on after a Seal as well', () => {
    const s = quiet(field(['eddy', 'b']));
    const e = put(s, 'worm', 'a', 50);
    cast(s, 'eddy', 0, 150);
    expect(e.to).toBe('a');
    s.seals.push({ cable: 1, until: s.tick + (ABILITY.turnSeconds + 1) * T });
    run(s, (ABILITY.turnSeconds + 1) * T + 5);
    expect(e.to).toBe('b');
  });
  it('a mask doesn’t use up the first shot at an enemy', () => {
    const s = field(['tine', 'b', { rank: 5 }]);
    const e = put(s, 'spoofer', 'a', 40);
    runUntil(s, () => e.hp < 1e6);
    expect(lost(e)).toBe(AGENTS.tine.damage * RANK.firstShot);
  });
});

describe('all four', () => {
  it('every variant belongs to them, and a battle saved in the middle of everything goes on the same', () => {
    expect((Object.keys(VARIANTS) as VariantId[]).filter((v) => ['foil', 'eddy', 'splice', 'bollard'].includes(VARIANTS[v].agent))).toHaveLength(8);
    const s = field(['foil', 'a', { rank: 5 }], ['eddy', 'b', { rank: 5 }]);
    s.def.agents.push('splice', 'bollard');
    s.agents.push({ ...structuredClone(agent(s, 'foil')), id: 'bollard' });
    for (let i = 0; i < 6; i++) put(s, i % 2 ? 'worm' : 'ransomware', 'in', 20 + i * 10, 300);
    cast(s, 'foil', 0, 200);
    cast(s, 'eddy', 0, 40);
    cast(s, 'bollard', 0, 0);
    run(s, 20);
    const copy = JSON.parse(JSON.stringify(s)) as BattleState;
    run(s, 600);
    run(copy, 600);
    expect(copy).toEqual(JSON.parse(JSON.stringify(s)));
  });
});
