import { CHIP, POWER } from '../content/balance';
import { hasChip } from './loadout';
import type { BattleState, NetworkDef, NodeDef } from './types';

export interface Cable {
  a: string;
  b: string;
  length: number;
}
export interface Graph {
  nodes: Map<string, NodeDef>;
  cables: Cable[];
  /** Cable indexes at each node. */
  at: Map<string, number[]>;
  core: string;
}

const cache = new WeakMap<NetworkDef, Graph>();

export function graphOf(network: NetworkDef): Graph {
  const known = cache.get(network);
  if (known) return known;
  const nodes = new Map(network.nodes.map((n) => [n.id, n]));
  const at = new Map<string, number[]>(network.nodes.map((n) => [n.id, []]));
  const cables = network.cables.map(([a, b], i) => {
    at.get(a)!.push(i);
    at.get(b)!.push(i);
    const p = nodes.get(a)!;
    const q = nodes.get(b)!;
    return { a, b, length: distance(p.x, p.y, q.x, q.y) };
  });
  const graph = { nodes, cables, at, core: network.nodes.find((n) => n.kind === 'core')!.id };
  cache.set(network, graph);
  return graph;
}

export function distance(x1: number, y1: number, x2: number, y2: number): number {
  return Math.sqrt((x1 - x2) * (x1 - x2) + (y1 - y2) * (y1 - y2));
}

export const otherEnd = (cable: Cable, node: string): string => (cable.a === node ? cable.b : cable.a);

export const isSealed = (state: BattleState, cable: number): boolean => state.seals.some((s) => s.cable === cable && !s.slow && s.until > state.tick);

export interface Routes {
  /** Remaining route length from each node. Missing when there is no way. */
  left: Map<string, number>;
  cost: number[];
}

/** Where enemies want to go right now, with Murmur's pull, seals and the false Core. */
export function routes(state: BattleState): Routes {
  const graph = graphOf(state.def.network);
  const target = state.echo ? state.echo.node : graph.core;
  const murmur = state.agents.find((a) => a.id === 'murmur' && a.offlineWhy === null && a.lockedBy === 0);
  const cost = graph.cables.map((c, i) => {
    if (isSealed(state, i)) return Infinity;
    const lured = murmur && (c.a === murmur.node || c.b === murmur.node);
    return c.length * (lured ? POWER.murmurLure[murmur.overclock]! * (hasChip(state, 'murmur', 'a') ? CHIP.siren.lure : 1) : 1);
  });
  const left = new Map([[target, 0]]);
  const done = new Set<string>();
  for (;;) {
    let here: string | undefined;
    for (const [id, d] of left) if (!done.has(id) && (here === undefined || d < left.get(here)!)) here = id;
    if (here === undefined) return { left, cost };
    done.add(here);
    for (const i of graph.at.get(here)!) {
      const id = otherEnd(graph.cables[i]!, here);
      // The real Core is never on the way to a false one.
      if (id === graph.core && id !== target) continue;
      const d = left.get(here)! + cost[i]!;
      if (d < (left.get(id) ?? Infinity)) left.set(id, d);
    }
  }
}
