import { TICKS_PER_SECOND } from '../content/balance';
import { createBattle } from './battle';
import { spawn } from './enemies';
import { graphOf, otherEnd } from './graph';
import { applyOrder } from './orders';
import type { AgentId, BattleDef, BattleEvent, BattleState, EnemyKind, Order } from './types';

/** Either asks for one order, with time stopped, or lets time run until something has happened. */
export interface PracticeStep {
  say: string;
  /** Enemies that appear when the step begins: kind, cable, and how far along it each one is. */
  send?: [EnemyKind, number, number[]][];
  ask?: {
    order: Order['type'];
    agent: AgentId;
    /** The point to show. */
    at: [number, number];
    /** Tried on a copy first, so a poor attempt costs nothing. */
    good(after: BattleState, events: BattleEvent[]): boolean;
    again: string;
  };
  /** Time runs until this is true, or for `most` seconds. */
  until?(state: BattleState, seconds: number): boolean;
  most?: number;
}
export interface PracticeDef {
  battle: BattleDef;
  /** Agents that are already there. */
  placed: [AgentId, string][];
  steps: PracticeStep[];
}
export interface Practice {
  readonly state: BattleState;
  readonly step: PracticeStep;
  /** Time stands still until the player has done what was asked. */
  readonly waiting: boolean;
  readonly done: boolean;
  /** Tries an order. Returns what happened, or null when it isn't what was asked. */
  give(order: Order): BattleEvent[] | null;
  /** Moves on when the step is over. */
  update(): void;
}

export function createPractice(def: PracticeDef): Practice {
  const state = createBattle(def.battle, 1);
  state.bandwidth = 9999;
  for (const [agent, node] of def.placed) applyOrder(state, { type: 'deploy', agent, node });
  let index = -1;
  let since = 0;
  const next = (): void => {
    index++;
    since = state.tick;
    for (const [kind, cable, places] of def.steps[index]?.send ?? []) {
      const graph = graphOf(def.battle.network);
      const { a } = graph.cables[cable]!;
      for (const pos of places) {
        const e = spawn(state, kind, a);
        const [p, q] = [graph.nodes.get(a)!, graph.nodes.get(otherEnd(graph.cables[cable]!, a))!];
        const part = pos / graph.cables[cable]!.length;
        Object.assign(e, { mode: 'move', from: a, to: q.id, cable, pos, x: p.x + (q.x - p.x) * part, y: p.y + (q.y - p.y) * part });
      }
    }
  };
  next();
  const last = (): PracticeStep => def.steps[Math.min(index, def.steps.length - 1)]!;
  return {
    state,
    get step() { return last(); },
    get waiting() { return index < def.steps.length && !!last().ask; },
    get done() { return index >= def.steps.length; },
    give(order) {
      const ask = this.done ? undefined : last().ask;
      if (!ask || order.type !== ask.order || order.agent !== ask.agent) return null;
      const copy: BattleState = { ...structuredClone({ ...state, def: null }), def: state.def };
      const tried = applyOrder(copy, order);
      if (tried.some((e) => e.type === 'refused') || !ask.good(copy, tried)) return null;
      const events = applyOrder(state, order);
      next();
      return events;
    },
    update() {
      const step = last();
      if (this.done || step.ask) return;
      const seconds = (state.tick - since) / TICKS_PER_SECOND;
      if (step.until?.(state, seconds) || seconds >= (step.most ?? 12)) next();
    },
  };
}
