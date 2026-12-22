import { expect, it } from 'vitest';
import { OLD_MAIL_RELAY } from '../../src/content/networks';
import { createBattle, step } from '../../src/sim/battle';
import { acrossLayouts, active, placement } from '../bots/players';

/** Growth must not change a battle fought without any. Recorded before growth existed. */
it('battles without growth play exactly as in M1', () => {
  const place = acrossLayouts(placement);
  const play = acrossLayouts(active);
  const seen = Array.from({ length: 6 }, (_, i) => {
    const state = createBattle(OLD_MAIL_RELAY, 31 + i * 977);
    const bot = i % 2 ? place() : play();
    while (state.phase === 'playing') step(state, bot(state));
    return [state.phase, state.tick, state.rng, state.core, state.bandwidth, state.stats.kills, state.stats.wormCopies, state.nextId].join(' ');
  });
  expect(seen).toMatchInlineSnapshot(`
    [
      "won 6041 251519316 20 54 153 8 175",
      "won 6137 2147027303 8 21 145 5 172",
      "won 5135 202732673 20 74 145 0 167",
      "won 5793 1394887493 16 165 147 3 170",
      "won 6721 683959003 20 76 175 30 197",
      "lost 6483 1436101744 0 167 164 35 202",
    ]
  `);
});
