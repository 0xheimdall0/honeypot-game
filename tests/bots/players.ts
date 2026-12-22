import { AGENTS, BATTLE, TICKS_PER_SECOND } from '../../src/content/balance';
import { createBattle, step } from '../../src/sim/battle';
import { fullHp, isHidden } from '../../src/sim/damage';
import { distance } from '../../src/sim/graph';
import { whyNot } from '../../src/sim/orders';
import type { AgentId, BattleDef, BattleState, EnemyState, Order } from '../../src/sim/types';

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
/** The same bot on every layout of a battle's network, with only the agents that came along. */
export const onNetwork = (def: BattleDef, make: (layout: Layout) => Player): (() => Player) => acrossLayouts(make, (a) => def.agents.includes(a), LAYOUTS_ON[def.network.id]);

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
    if (crowd && (unknown.length ? around(crowd, 70, unknown).length >= 2 : around(crowd, 70).length >= 4)) cast('vesper', crowd.x, crowd.y);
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
  return (state) => {
    if (state.tick % 184 !== 0) return place(state);
    const orders = attentive(state);
    return [...orders.filter((o) => o.type !== 'ability'), ...orders.filter((o) => o.type === 'ability').slice(0, 1)];
  };
};
