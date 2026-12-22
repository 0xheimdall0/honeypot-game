import { describe, expect, it } from 'vitest';
import { createLoop } from '../../src/app/loop';
import type { BattleEvent } from '../../src/sim/types';
import { battle, line } from './helpers';

function start() {
  const state = battle(line());
  const events: BattleEvent[] = [];
  return { state, events, loop: createLoop(state, (e) => events.push(...e)) };
}
const frames = (loop: ReturnType<typeof createLoop>, ms: number) => {
  for (let t = 0; t < ms; t += 10) loop.advance(10);
};

describe('loop', () => {
  it('runs 30 ticks per second at 1x and 60 at 2x', () => {
    const { state, loop } = start();
    frames(loop, 1000);
    expect(state.tick).toBe(30);
    loop.setSpeed(2);
    frames(loop, 1000);
    expect(state.tick).toBe(90);
  });
  it('slows to a quarter while aiming', () => {
    const { state, loop } = start();
    loop.setAiming(true);
    frames(loop, 1000);
    expect([7, 8]).toContain(state.tick);
  });
  it('stands still when paused, but still takes orders', () => {
    const { state, events, loop } = start();
    loop.setPaused(true);
    loop.queue({ type: 'deploy', agent: 'tine', node: 'a' });
    frames(loop, 1000);
    expect(state.tick).toBe(0);
    expect(state.agents).toHaveLength(1);
    expect(events).toEqual([{ type: 'deployed', agent: 'tine' }]);
  });
  it('does not race ahead after a long gap', () => {
    const { state, loop } = start();
    loop.advance(60_000);
    expect(state.tick).toBeLessThanOrEqual(3);
  });
  it('stands still after the battle has ended', () => {
    const { state, loop } = start();
    state.phase = 'lost';
    expect([loop.advance(10), loop.advance(10), loop.advance(30)]).toEqual([1, 1, 1]);
  });
  it('blends between ticks', () => {
    const { loop } = start();
    expect(loop.advance(20)).toBeCloseTo(0.6);
  });
});
