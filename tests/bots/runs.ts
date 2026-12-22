import { ENDLESS } from '../../src/content/balance';
import { zoneOf } from '../../src/content/zones';
import { choose, payBlock, startRun } from '../../src/economy/endless';
import type { Save } from '../../src/economy/types';
import { step } from '../../src/sim/battle';
import { casual, layoutsFor } from './players';
import { squadOf } from './squads';

/** A relaxed person right after the story so far, or stronger. Picks one of the three by chance. */
export function playRun(network: string, seed: number, strength = 1): { waves: number; cycles: number; ms: number; size: number; biggest: number; minutes: number } {
  const start: Save = { ...squadOf(zoneOf('cold9').power * strength), rng: seed * 104729, seen: ['open.endless'] };
  start.records = Object.fromEntries(['undertow', 'crossfire'].map((id) => [id, { wave: ENDLESS.next, squad: ['tine' as const] }]));
  const began = startRun(start, network);
  if (!began.ok) throw new Error(began.reason);
  let save = began.save;
  const layout = layoutsFor(save.run!.state.def.network, save.squad)[seed % 3]!;
  let [slowest, size, biggest] = [0, 0, 0];
  for (;;) {
    const { state } = save.run!;
    const bot = casual(layout);
    const t = performance.now();
    const from = state.tick;
    while (state.phase === 'playing') {
      step(state, bot(state));
      biggest = Math.max(biggest, state.enemies.length);
    }
    slowest = Math.max(slowest, (performance.now() - t) / (state.tick - from));
    if (state.phase as string !== 'won' || state.wave >= 99) return { waves: state.wave, cycles: save.cycles - start.cycles, ms: slowest, size, biggest, minutes: state.tick / 1800 };
    save = payBlock(save, state)!.save;
    const next = choose(save, save.run!.offer![(seed + state.wave) % 3]!);
    if (!next.ok) throw new Error(next.reason);
    save = next.save;
    size = JSON.stringify(save).length;
  }
}
