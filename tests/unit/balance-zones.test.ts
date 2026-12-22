import { expect, it } from 'vitest';
import { nodeOf, slots } from '../../src/economy/map';
import { LEADS } from '../../src/content/map';
import { zoneOf, ZONES } from '../../src/content/zones';
import { battleFor } from '../../src/economy/battles';
import type { Save } from '../../src/economy/types';
import type { AgentId } from '../../src/sim/types';
import { casual, onNetwork, series } from '../bots/players';
import { squadAt } from '../bots/squads';

const wins = (save: Save, zone: string, games: number) => {
  const def = battleFor(save, zone);
  return series(def, onNetwork(def, casual), games).wins;
};
const names = ZONES.map((z) => z.id);

it.concurrent.each(names)('%s can be won at its recommended power, by someone who plays casually', async (zone) => {
  expect(wins(squadAt(zone, zoneOf(zone).power), zone, 12)).toBeGreaterThanOrEqual(0.66);
}, 60_000);

const choose = (from: AgentId[], n: number): AgentId[][] => (n === 0 ? [[]] : from.flatMap((a, i) => choose(from.slice(i + 1), n - 1).map((rest) => [a, ...rest])));
/** Once there are more agents than places, any one of them can stay at home, with a few levels more. The one the map has just given may be needed. */
const free = names.flatMap((zone) => {
  const save = squadAt(zone, zoneOf(zone).power * 1.15);
  const given = nodeOf(LEADS[LEADS.indexOf(zone) - 1] ?? '')?.agent;
  return save.found.length > slots(save) ? save.found.filter((a) => a !== given).map((agent) => ({ zone, agent, save })) : [];
});
it.concurrent.each(free)('$zone can be won without $agent', async ({ zone, agent, save }) => {
  const squads = choose(save.found.filter((a) => a !== agent), slots(save));
  expect(squads.some((squad) => wins({ ...save, squad }, zone, 9) >= 0.5)).toBe(true);
}, 60_000);
