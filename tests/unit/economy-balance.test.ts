import { describe, expect, it } from 'vitest';
import { AWAY, INTERCEPT } from '../../src/content/balance';
import { VARIANTS } from '../../src/content/variants';
import { ZONES } from '../../src/content/zones';
import { playRun } from '../bots/runs';
import { AGENT_IDS } from '../../src/economy/agents';
import type { SetId } from '../../src/economy/types';
import { playMap, playStory, winsToRank5, type Journey } from '../bots/economy';
import { score, SETS } from '../bots/score';

const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length;
const longest = (runs: Journey[], from: number, to: number) => Math.max(...runs.flatMap((r) => r.extra.slice(from, to)));

describe('the whole story, estimated', () => {
  const runs = [1, 2, 3, 4, 5, 6].map(playStory);
  it('takes 8 to 12 hours', () => {
    const hours = mean(runs.map((r) => r.hours));
    expect(hours).toBeGreaterThanOrEqual(8);
    expect(hours).toBeLessThanOrEqual(12);
  });
  it('brings a real step forward every 3 battles or sooner', () => {
    expect(mean(runs.map((r) => mean(r.gaps)))).toBeLessThanOrEqual(3);
  });
  it('asks for at most 2 extra wins in a row in regions 1 and 2, and 4 later', () => {
    expect(longest(runs, 0, 16)).toBeLessThanOrEqual(2);
    expect(longest(runs, 16, ZONES.length)).toBeLessThanOrEqual(4);
    // Only a sketch, close to the highest level. Region 5 has to bring this down to 4 as well.
    expect(longest(runs, ZONES.length, 40)).toBeLessThanOrEqual(5);
  });
});
it('the first rank 5 takes 20 to 25 wins in one zone', () => {
  expect(winsToRank5()).toBeGreaterThanOrEqual(20);
  expect(winsToRank5()).toBeLessThanOrEqual(25);
});
it('the whole map, with real battles, can be finished without long waits', () => {
  const run = playMap(1);
  expect(run.extra).toHaveLength(ZONES.length);
  expect(Math.max(...run.extra.slice(0, 16))).toBeLessThanOrEqual(2);
  expect(Math.max(...run.extra)).toBeLessThanOrEqual(4);
  expect(run.battles).toBeLessThanOrEqual(3 * ZONES.length);
  expect(run.losses).toBeLessThanOrEqual(0.4 * ZONES.length);
  // Another side of an agent: 20% each time, or for certain on the last of `sure` draws.
  const draws = (1 - 0.8 ** INTERCEPT.sure) / 0.2;
  const battles = (draws * INTERCEPT.cost) / (run.signals! / run.battles);
  expect(battles, 'battles for each variant').toBeGreaterThan(12);
  expect(battles, 'battles for each variant').toBeLessThanOrEqual(30);
}, 60_000);
it('playing brings more in an hour than being away for a whole day', () => {
  expect(60 / 5).toBeGreaterThan(AWAY.wins); // a battle and the way to the next take about 5 minutes
});
it('someone who just finished the story so far holds 15 to 25 waves', () => {
  const waves = [1, 2, 3, 4, 5, 6].map((seed) => playRun('undertow', seed).waves);
  expect(mean(waves), waves.join(' ')).toBeGreaterThanOrEqual(15);
  expect(mean(waves), waves.join(' ')).toBeLessThanOrEqual(25);
}, 60_000);
// Two places, because a side can suit one of them. `pnpm balance variants` plays more.
it.each(['rake', 'needle', 'skeleton'] as const)('%s is neither a trap nor a must', (v) => {
  const { agent } = VARIANTS[v];
  const [own, other] = [score(agent, 'overflow', null, 9, ['cold5', 'cold6']), score(agent, 'overflow', null, 9, ['cold5', 'cold6'], v)];
  expect(other / own).toBeGreaterThan(0.7);
  expect(other / own).toBeLessThan(1.4);
}, 60_000);
// A small sample. `pnpm balance builds` plays many more.
it('no set is best for every agent', () => {
  const best = (['tine', 'murmur', 'hasp'] as const).map((a) => {
    const scores = SETS.map((set) => score(a, set, null, 9, ['cold8']));
    return SETS[scores.indexOf(Math.max(...scores))]!;
  });
  expect(new Set<SetId>(best).size, best.join(', ')).toBeGreaterThan(1);
}, 60_000);
it('no chip is a trap', () => {
  for (const a of AGENT_IDS) {
    const none = score(a, 'overflow', null, 9, ['cold6']);
    for (const chip of ['a', 'b'] as const) expect(score(a, 'overflow', chip, 9, ['cold6']), `${a} ${chip}`).toBeGreaterThan(none * 0.6);
  }
}, 60_000);
