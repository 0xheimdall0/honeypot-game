import { ABILITY, AGENTS, BATTLE, ENEMIES, TICKS_PER_SECOND, VARIANT } from '../../src/content/balance';
import { createBattle, step } from '../../src/sim/battle';
import { fullHp, isBoss, isHidden, scaleOf } from '../../src/sim/damage';
import { distance } from '../../src/sim/graph';
import { loadoutOf } from '../../src/sim/loadout';
import { whyNot } from '../../src/sim/orders';
import { FAMILY_OF } from '../../src/economy/agents';
import type { AgentId, BattleDef, BattleState, EnemyState, NetworkDef, Order } from '../../src/sim/types';

export type Player = (state: BattleState) => Order[];
export type Layout = [AgentId, string][];

/** A sensible defence: firewall in front of the Core, hunter behind it, decoy pulling enemies past both. */
export const LAYOUT: Layout = [['tine', 'g'], ['vesper', 'f'], ['lintel', 'i'], ['murmur', 'c'], ['hasp', 'j']];

export const LAYOUTS: Record<string, Layout> = {
  base: LAYOUT,
  front: [['tine', 'c'], ['vesper', 'e'], ['lintel', 'g'], ['murmur', 'f'], ['hasp', 'i']],
  back: [['tine', 'i'], ['murmur', 'g'], ['lintel', 'f'], ['vesper', 'j'], ['hasp', 'h']],
};
/** Three ways to stand on each network: a sensible one, one near the entrance, one near the Core. */
export const LAYOUTS_ON: Record<string, Record<string, Layout>> = {
  oldMailRelay: LAYOUTS,
  deadLetters: {
    base: [['tine', 'd'], ['vesper', 'b'], ['lintel', 'f'], ['murmur', 'a'], ['hasp', 'g']],
    front: [['tine', 'a'], ['vesper', 'b'], ['lintel', 'd'], ['murmur', 'c'], ['hasp', 'e']],
    back: [['tine', 'g'], ['vesper', 'd'], ['lintel', 'f'], ['murmur', 'e'], ['hasp', 'c']],
  },
  bounceLoop: {
    base: [['tine', 'f'], ['vesper', 'e'], ['lintel', 'g'], ['murmur', 'd'], ['hasp', 'h']],
    front: [['tine', 'f'], ['vesper', 'a'], ['lintel', 'd'], ['murmur', 'b'], ['hasp', 'e']],
    back: [['tine', 'g'], ['vesper', 'f'], ['lintel', 'h'], ['murmur', 'd'], ['hasp', 'e']],
  },
  loadingDock: {
    base: [['tine', 'd'], ['vesper', 'e'], ['lintel', 'g'], ['murmur', 'f'], ['hasp', 'h']],
    front: [['tine', 'd'], ['vesper', 'a'], ['lintel', 'e'], ['murmur', 'g'], ['hasp', 'f']],
    back: [['tine', 'g'], ['vesper', 'd'], ['lintel', 'h'], ['murmur', 'f'], ['hasp', 'c']],
  },
  mirrorHall: {
    base: [['tine', 'n'], ['vesper', 'd'], ['lintel', 'e'], ['murmur', 'c'], ['hasp', 'f']],
    front: [['tine', 'n'], ['vesper', 'a'], ['lintel', 'c'], ['murmur', 'b'], ['hasp', 'd']],
    back: [['tine', 'e'], ['vesper', 'n'], ['lintel', 'f'], ['murmur', 'd'], ['hasp', 'c']],
  },
  frontRoom: {
    base: [['tine', 'd'], ['vesper', 'e'], ['lintel', 'g'], ['murmur', 'c'], ['hasp', 'f']],
    front: [['tine', 'b'], ['vesper', 'a'], ['lintel', 'd'], ['murmur', 'e'], ['hasp', 'g']],
    back: [['tine', 'g'], ['murmur', 'd'], ['lintel', 'e'], ['vesper', 'f'], ['hasp', 'h']],
  },
  longTable: {
    base: [['tine', 'd'], ['vesper', 'e'], ['lintel', 'i'], ['murmur', 'f'], ['hasp', 'j']],
    front: [['tine', 'b'], ['vesper', 'c'], ['lintel', 'd'], ['murmur', 'a'], ['hasp', 'e']],
    back: [['tine', 'i'], ['vesper', 'e'], ['lintel', 'j'], ['murmur', 'h'], ['hasp', 'd']],
  },
  winterGarden: {
    base: [['tine', 'g'], ['vesper', 'e'], ['lintel', 'j'], ['murmur', 'f'], ['hasp', 'i']],
    front: [['tine', 'e'], ['vesper', 'a'], ['lintel', 'g'], ['murmur', 'f'], ['hasp', 'j']],
    back: [['tine', 'i'], ['vesper', 'g'], ['lintel', 'j'], ['murmur', 'h'], ['hasp', 'e']],
  },
  lowDoor: {
    base: [['tine', 'd'], ['vesper', 'e'], ['lintel', 'j'], ['murmur', 'f'], ['hasp', 'g']],
    front: [['tine', 'd'], ['vesper', 'b'], ['lintel', 'g'], ['murmur', 'c'], ['hasp', 'f']],
    back: [['tine', 'j'], ['vesper', 'g'], ['lintel', 'h'], ['murmur', 'i'], ['hasp', 'f']],
  },
  theBend: {
    base: [['tine', 'e'], ['vesper', 'b'], ['lintel', 'h'], ['murmur', 'g'], ['hasp', 'd']],
    front: [['tine', 'g'], ['vesper', 'a'], ['lintel', 'e'], ['murmur', 'f'], ['hasp', 'h']],
    back: [['tine', 'e'], ['vesper', 'g'], ['lintel', 'd'], ['murmur', 'c'], ['hasp', 'h']],
  },
  stairs: {
    base: [['tine', 'f'], ['vesper', 'c'], ['lintel', 'j'], ['murmur', 'd'], ['hasp', 'g']],
    front: [['tine', 'c'], ['vesper', 'b'], ['lintel', 'g'], ['murmur', 'e'], ['hasp', 'f']],
    back: [['tine', 'j'], ['vesper', 'f'], ['lintel', 'i'], ['murmur', 'h'], ['hasp', 'g']],
  },
  darkHall: {
    base: [['tine', 'd'], ['vesper', 'e'], ['lintel', 'j'], ['murmur', 'h'], ['hasp', 'i']],
    front: [['tine', 'b'], ['vesper', 'e'], ['lintel', 'd'], ['murmur', 'a'], ['hasp', 'h']],
    back: [['tine', 'h'], ['vesper', 'd'], ['lintel', 'j'], ['murmur', 'f'], ['hasp', 'i']],
  },
  sixDrawers: {
    base: [['tine', 'c'], ['vesper', 'g'], ['lintel', 'j'], ['murmur', 'd'], ['hasp', 'f']],
    front: [['tine', 'c'], ['vesper', 'b'], ['lintel', 'f'], ['murmur', 'a'], ['hasp', 'g']],
    back: [['tine', 'j'], ['vesper', 'f'], ['lintel', 'i'], ['murmur', 'h'], ['hasp', 'g']],
  },
  openHouse: {
    base: [['tine', 'm'], ['vesper', 'd'], ['lintel', 'i'], ['murmur', 'f'], ['hasp', 'h']],
    front: [['tine', 'm'], ['vesper', 'b'], ['lintel', 'd'], ['murmur', 'c'], ['hasp', 'e']],
    back: [['tine', 'h'], ['vesper', 'm'], ['lintel', 'i'], ['murmur', 'g'], ['hasp', 'f']],
  },
  undertow: {
    base: [['tine', 'd'], ['vesper', 'e'], ['lintel', 'h'], ['murmur', 'f'], ['hasp', 'g']],
    front: [['tine', 'd'], ['vesper', 'b'], ['lintel', 'e'], ['murmur', 'a'], ['hasp', 'h']],
    back: [['tine', 'h'], ['vesper', 'd'], ['lintel', 'g'], ['murmur', 'f'], ['hasp', 'e']],
  },
  crossfire: {
    base: [['tine', 'e'], ['vesper', 'd'], ['lintel', 'f'], ['murmur', 'c'], ['hasp', 'g']],
    front: [['tine', 'e'], ['vesper', 'a'], ['lintel', 'c'], ['murmur', 'b'], ['hasp', 'd']],
    back: [['tine', 'g'], ['vesper', 'e'], ['lintel', 'f'], ['murmur', 'c'], ['hasp', 'd']],
  },
  longLoop: {
    base: [['tine', 'h'], ['vesper', 'a'], ['lintel', 'f'], ['murmur', 'd'], ['hasp', 'g']],
    front: [['tine', 'a'], ['vesper', 'b'], ['lintel', 'c'], ['murmur', 'd'], ['hasp', 'h']],
    back: [['tine', 'h'], ['vesper', 'g'], ['lintel', 'f'], ['murmur', 'd'], ['hasp', 'e']],
  },
  collection: {
    base: [['tine', 'd'], ['vesper', 'b'], ['lintel', 'g'], ['murmur', 'c'], ['hasp', 'e']],
    front: [['tine', 'd'], ['vesper', 'a'], ['lintel', 'b'], ['murmur', 'c'], ['hasp', 'g']],
    back: [['tine', 'g'], ['vesper', 'd'], ['lintel', 'e'], ['murmur', 'f'], ['hasp', 'b']],
  },
};
/** Those five, and for everyone who came later the place of their family: the same one when it is free, else the nearest to it. */
export function layoutsFor(network: NetworkDef, squad: readonly AgentId[]): Layout[] {
  const sockets = network.nodes.filter((n) => n.kind === 'socket');
  return Object.values(LAYOUTS_ON[network.id]!).map((five) => {
    const taken = new Set(five.filter(([a]) => squad.includes(a)).map(([, at]) => at));
    return five.flatMap(([first, at]) => {
      const here = sockets.find((n) => n.id === at)!;
      const near = [...sockets].sort((a, b) => distance(a.x, a.y, here.x, here.y) - distance(b.x, b.y, here.x, here.y));
      return squad.filter((a) => FAMILY_OF[a] === FAMILY_OF[first]).sort((a, b) => Number(b === first) - Number(a === first)).flatMap((a): Layout => {
        if (a === first) return [[a, at]];
        const free = near.find((n) => !taken.has(n.id));
        return free ? (taken.add(free.id), [[a, free.id]]) : [];
      });
    });
  });
}
/** The same bot on every layout of a battle's network, with the agents that came along. */
export const onNetwork = (def: BattleDef, make: (layout: Layout) => Player): (() => Player) => acrossLayouts(make, undefined, Object.fromEntries(layoutsFor(def.network, def.agents).entries()));

/** Plays every layout in turn, with some agents left out. */
export function acrossLayouts(make: (layout: Layout) => Player, keep: (a: AgentId) => boolean = () => true, layouts: Record<string, Layout> = LAYOUTS): () => Player {
  let game = 0;
  const list = Object.values(layouts);
  return () => make(list[game++ % list.length]!.filter(([a]) => keep(a)));
}

/** Only places and overclocks agents. */
export const placement = (layout: Layout = LAYOUT): Player => (state) => {
  const missing = layout.find(([agent]) => !state.agents.some((a) => a.id === agent));
  if (missing) return state.bandwidth >= AGENTS[missing[0]].cost ? [{ type: 'deploy', agent: missing[0], node: missing[1] }] : [];
  const next = [...state.agents].sort((a, b) => a.overclock - b.overclock || layout.findIndex(([id]) => id === a.id) - layout.findIndex(([id]) => id === b.id))[0];
  const cost = next && BATTLE.overclockCost[next.overclock];
  return next && cost !== undefined && state.bandwidth >= cost ? [{ type: 'overclock', agent: next.id }] : [];
};

/** Also uses abilities the way an attentive person would, a few times per second. */
export const active = (layout: Layout = LAYOUT): Player => {
  const place = placement(layout);
  return (state) => {
    const orders = place(state);
    if (state.tick % 8) return orders;
    const cast = (agent: AgentId, x: number, y: number) => {
      const order: Order = { type: 'ability', agent, x, y };
      if (whyNot(state, order) === null) orders.push(order);
    };
    const threats = state.enemies.filter((e) => !isHidden(e));
    const around = (e: EnemyState, r: number, list = threats) => list.filter((o) => distance(e.x, e.y, o.x, o.y) <= r);
    const best = <T>(items: T[], score: (t: T) => number): T | undefined => [...items].sort((a, b) => score(b) - score(a))[0];

    const tine = state.agents.find((a) => a.id === 'tine');
    if (tine) {
      const value = (e: EnemyState) => {
        const d = distance(tine.x, tine.y, e.x, e.y) || 1;
        const dx = (e.x - tine.x) / d, dy = (e.y - tine.y) / d;
        return threats.filter((o) => (o.x - tine.x) * dx + (o.y - tine.y) * dy > 0 && Math.abs((o.x - tine.x) * dy - (o.y - tine.y) * dx) < 13)
          .reduce((sum, o) => sum + Math.min(o.hp, 95), 0);
      };
      const e = best(threats, value);
      if (e && value(e) >= 90) cast('tine', e.x, e.y);
    }
    const locked = state.agents.find((a) => a.lockedBy) ?? state.agents.find((a) => a.offlineWhy === null && a.hp + a.shield < fullHp(state, a) * 0.4);
    if (locked) cast('hasp', locked.x, locked.y);
    // Traffic is worth checking: a Trojan looks the same.
    const unknown = state.enemies.filter(isHidden);
    const crowd = best([...unknown, ...threats], (e) => around(e, 70, state.enemies).length);
    // A cable that trembles is a Rootkit for certain, so one is enough.
    const trembling = best(unknown.filter((e) => e.kind === 'rootkit'), (e) => e.y);
    if (trembling) cast('vesper', trembling.x, trembling.y);
    else if (crowd && (unknown.length ? around(crowd, 70, unknown).length >= 2 : around(crowd, 70).length >= 4)) cast('vesper', crowd.x, crowd.y);
    // The four from region 3: three for crowds, and Moth for whoever takes longest.
    const throng = best(threats, (e) => around(e, 50).reduce((sum, o) => sum + Math.min(o.hp, 120), 0));
    if (throng && around(throng, 50).length >= 3) for (const a of ['sleet', 'cinder', 'rime'] as const) cast(a, throng.x, throng.y);
    const tough = best(threats, (e) => e.hp);
    if (tough && tough.hp >= 120) cast('moth', tough.x, tough.y);
    // The four from region 4. Double for whoever hits hardest while there is something to hit, a crowd is sent back, whoever is down is restarted.
    const on = (a: AgentId) => state.agents.find((o) => o.id === a && o.offlineWhy === null && !o.lockedBy);
    const hitter = (['tine', 'sleet', 'cinder', 'moth'] as const).map(on).find(Boolean);
    const as = (a: AgentId) => (state.def.agents.includes(a) ? loadoutOf(state, a).variant : null);
    if (hitter && around({ ...hitter } as unknown as EnemyState, 130).length >= 3) cast('foil', hitter.x, hitter.y);
    const pushed = best(threats.filter((e) => e.mode === 'move' && e.y > 180 && !isBoss(e)), (e) => around(e, 55).reduce((sum, o) => sum + Math.min(o.hp, 300), 0));
    const far = as('eddy') === 'backwash' ? best(threats.filter((e) => e.y > 240 && !isBoss(e)), (e) => e.hp) : pushed;
    if (far && (as('eddy') === 'backwash' || around(far, 55).length >= 2)) cast('eddy', far.x, far.y);
    const down = state.agents.find((a) => a.id !== 'splice' && a.offlineWhy === 'down') ?? state.agents.find((a) => a.id !== 'splice' && a.offlineWhy === null && !a.lockedBy && a.hp < fullHp(state, a) * 0.35);
    const tired = state.agents.find((a) => a.id !== 'splice' && a.offlineWhy === null && a.abilityReadyAt > state.tick + 12 * TICKS_PER_SECOND);
    const patched = as('splice') === 'jumper' ? tired : as('splice') === 'patch' ? state.agents.filter((a) => a.offlineWhy === null && a.hp < fullHp(state, a) * 0.65)[1] : down;
    if (patched) cast('splice', patched.x, patched.y);
    const bollard = on('bollard');
    const heavy = as('bollard') === 'capstan' ? best(threats.filter((e) => e.mode === 'move' && !isBoss(e)), (e) => e.hp) : as('bollard') === 'mooring' && pushed && around(pushed, 80).length >= 3 ? pushed : undefined;
    if (heavy) cast('bollard', heavy.x, heavy.y);
    else if (bollard && !as('bollard') && around({ ...bollard } as unknown as EnemyState, 90).filter((e) => e.mode === 'move').length >= 3) cast('bollard', bollard.x, bollard.y);
    // The two from region 5. Deadline for the most it can finish, Lamp for a crowd or whoever is toughest.
    const over = best(threats.filter((e) => !isBoss(e) && !e.mask && e.hp <= ABILITY.deadlineShare * ENEMIES[e.kind].hp * scaleOf(state, e)), (e) => e.hp);
    const chalked = best(threats, (e) => threats.filter((o) => Math.abs(o.y - e.y) <= VARIANT.level.half).length);
    const due = as('plumb') === 'level' ? chalked : as('plumb') === 'pendulum' ? tough : over && over.hp > 150 ? over : tough && (isBoss(tough) || tough.hp > 600) ? tough : undefined;
    if (due) cast('plumb', due.x, due.y);
    const dim = throng && around(throng, 65).length >= 3 ? throng : tough && isBoss(tough) ? tough : undefined;
    const candle = as('wick') === 'candle' ? on('plumb') ?? hitter : dim;
    if (candle && threats.length) cast('wick', candle.x, candle.y);
    const close = threats.filter((e) => e.y > 300);
    if (close.length >= 2) {
      const murmur = state.def.network.id === 'oldMailRelay' ? { x: 110, y: 220 } : state.agents.find((a) => a.id === 'murmur');
      if (murmur) cast('murmur', murmur.x, murmur.y);
      cast('lintel', close[0]!.x, close[0]!.y + 20);
    }
    return orders;
  };
};

export interface Outcome {
  won: boolean;
  core: number;
  seconds: number;
  copies: number;
  leaks: BattleState['stats']['coreDamage'];
  biggest: number;
}
export function playBattle(def: BattleDef, player: Player, seed: number): Outcome {
  const state = createBattle(def, seed);
  let biggest = 0;
  while (state.phase === 'playing' && state.tick < 600 * TICKS_PER_SECOND) {
    step(state, player(state));
    biggest = Math.max(biggest, state.enemies.length);
  }
  return { won: state.phase === 'won', core: state.core, seconds: state.tick / TICKS_PER_SECOND, copies: state.stats.wormCopies, leaks: state.stats.coreDamage, biggest };
}
export function series(def: BattleDef, player: () => Player, games = 20) {
  const all = Array.from({ length: games }, (_, i) => playBattle(def, player(), 100 + i * 7919));
  const mean = (f: (o: Outcome) => number) => all.reduce((s, o) => s + f(o), 0) / games;
  const leaks: Record<string, number> = {};
  for (const o of all) for (const [k, v] of Object.entries(o.leaks)) leaks[k] = (leaks[k] ?? 0) + v / games;
  return { wins: mean((o) => (o.won ? 1 : 0)), core: mean((o) => o.core), seconds: mean((o) => o.seconds), copies: mean((o) => o.copies), clean: mean((o) => (o.core === BATTLE.core ? 1 : 0)), biggest: Math.max(...all.map((o) => o.biggest)), leaks };
}

/** A relaxed person: places agents well, but looks for a chance to use an ability only every 6 seconds. */
export const casual = (layout: Layout = LAYOUT): Player => {
  const attentive = active(layout);
  const place = placement(layout);
  const five = LAYOUT.map(([a]) => a);
  return (state) => {
    if (state.tick % 184 !== 0) return place(state);
    const orders = attentive(state);
    const abilities = orders.filter((o) => o.type === 'ability');
    // With six agents, the same ones would always come first.
    const first = state.def.agents.every((a) => five.includes(a)) ? 0 : (state.tick / 184) % Math.max(1, abilities.length);
    return [...orders.filter((o) => o.type !== 'ability'), ...abilities.slice(first, first + 1)];
  };
};
