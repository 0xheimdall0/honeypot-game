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
/** Plays every layout in turn, with some agents left out. */
export function acrossLayouts(make: (layout: Layout) => Player, keep: (a: AgentId) => boolean = () => true): () => Player {
  let game = 0;
  const list = Object.values(LAYOUTS);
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
      cast('murmur', 110, 220);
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
