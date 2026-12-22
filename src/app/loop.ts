import { TICKS_PER_SECOND } from '../content/balance';
import { step } from '../sim/battle';
import { applyOrder } from '../sim/orders';
import type { BattleEvent, BattleState, Order } from '../sim/types';

const TICK_MS = 1000 / TICKS_PER_SECOND;
const MAX_FRAME_MS = 100;
const AIM_SPEED = 0.25;

export interface Loop {
  readonly paused: boolean;
  readonly speed: 1 | 2;
  readonly aiming: boolean;
  setPaused(paused: boolean): void;
  setSpeed(speed: 1 | 2): void;
  setAiming(aiming: boolean): void;
  /** Carries out an order now, also while paused. */
  queue(order: Order): void;
  /** Moves time forward. Returns how far we are between two ticks, 0 to 1. */
  advance(realMs: number): number;
}

export function createLoop(state: BattleState, onEvents: (events: BattleEvent[]) => void): Loop {
  let paused = false;
  let speed: 1 | 2 = 1;
  let aiming = false;
  let waiting = 0;
  const report = (events: BattleEvent[]): void => {
    if (events.length) onEvents(events);
  };
  return {
    get paused() { return paused; },
    get speed() { return speed; },
    get aiming() { return aiming; },
    setPaused(value) { paused = value; },
    setSpeed(value) { speed = value; },
    setAiming(value) { aiming = value; },
    queue(order) { report(applyOrder(state, order)); },
    advance(realMs) {
      if (state.phase !== 'playing') return 1;
      if (!paused) waiting += Math.min(Math.max(realMs, 0), MAX_FRAME_MS) * speed * (aiming ? AIM_SPEED : 1);
      // The small margin keeps rounding from losing a tick.
      while (waiting >= TICK_MS - 1e-6) {
        waiting -= TICK_MS;
        report(step(state, []));
      }
      return Math.max(0, waiting / TICK_MS);
    },
  };
}
