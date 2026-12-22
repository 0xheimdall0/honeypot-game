import { createBattle, step } from '../../src/sim/battle';
import { applyOrder } from '../../src/sim/orders';
import type { AgentState, BattleDef, BattleEvent, BattleState, EnemyKind, EnemyState, WaveGroup } from '../../src/sim/types';

/** entry - a - b - core, 100 apart in a straight line. */
export function line(waves: WaveGroup[][] = [[{ at: 9999, kind: 'worm', count: 1, gap: 1, entry: 'in' }]]): BattleDef {
  return {
    agents: ['lintel', 'tine', 'murmur', 'hasp', 'vesper'],
    network: {
      id: 'line',
      nodes: [
        { id: 'in', x: 0, y: 0, kind: 'entry' },
        { id: 'a', x: 0, y: 100, kind: 'socket' },
        { id: 'b', x: 0, y: 200, kind: 'socket' },
        { id: 'core', x: 0, y: 300, kind: 'core' },
      ],
      cables: [['in', 'a'], ['a', 'b'], ['b', 'core']],
    },
    waves,
  };
}
export const one = (kind: EnemyKind, count = 1, gap = 0.1): WaveGroup[][] => [[{ at: 0, kind, count, gap, entry: 'in' }]];
export function battle(def: BattleDef, seed = 1): BattleState {
  const state = createBattle(def, seed);
  state.bandwidth = 1000;
  return state;
}
export function run(state: BattleState, ticks: number): BattleEvent[] {
  const events: BattleEvent[] = [];
  for (let i = 0; i < ticks; i++) events.push(...step(state, []));
  return events;
}
export function runUntil(state: BattleState, done: () => boolean, max = 6000): BattleEvent[] {
  const events: BattleEvent[] = [];
  let i = 0;
  do events.push(...step(state, []));
  while (!done() && ++i < max);
  if (!done()) throw new Error('never happened');
  return events;
}
export const agent = (s: BattleState, id: string): AgentState => s.agents.find((a) => a.id === id)!;
export const enemy = (s: BattleState, i = 0): EnemyState => s.enemies[i]!;
export { applyOrder, createBattle, step };
