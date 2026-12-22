import { expect, it } from 'vitest';
import { nodeOf, slots } from '../../src/economy/map';
import { LEADS } from '../../src/content/map';
import { enemiesOf, zoneOf, ZONES } from '../../src/content/zones';
import { FAMILY_OF } from '../../src/economy/agents';
import { suggestSquad } from '../../src/economy/squad';
import { battleFor } from '../../src/economy/battles';
import type { Save } from '../../src/economy/types';
import type { AgentId } from '../../src/sim/types';
import { casual, onNetwork, series } from './players';
import { squadAt } from './squads';

const wins = (save: Save, zone: string, games: number) => {
  const def = battleFor(save, zone);
  return series(def, onNetwork(def, casual), games).wins;
};
const choose = (from: AgentId[], n: number): AgentId[][] => (n === 0 ? [[]] : from.flatMap((a, i) => choose(from.slice(i + 1), n - 1).map((rest) => [a, ...rest])));
/** Only a Ghost finds a Rootkit, so until there is a second one, the first has to come along. */
const onlyGhost = (save: Save): boolean => save.found.filter((a) => FAMILY_OF[a] === 'ghost').length === 1;
/** One file per region or two, so that they run side by side. */
export function checkZones(...regions: number[]): void {
  const names = ZONES.map((z) => z.id).filter((id) => regions.includes(nodeOf(id)!.region));
  it.concurrent.each(names)('%s can be won at its recommended power, by someone who plays casually', async (zone) => {
    expect(wins(squadAt(zone, zoneOf(zone).power), zone, 12)).toBeGreaterThanOrEqual(0.66);
  }, 60_000);

  /** Once there are more agents than places, any one of them can stay at home, with a few levels more. The one the map has just given may be needed. */
  const free = names.flatMap((zone) => {
    const save = squadAt(zone, zoneOf(zone).power * 1.15);
    const given = nodeOf(LEADS[LEADS.indexOf(zone) - 1] ?? '')?.agent;
    return save.found.length > slots(save) ? save.found.filter((a) => a !== given && !(onlyGhost(save) && enemiesOf(zoneOf(zone)).includes('rootkit') && a === 'vesper')).map((agent) => ({ zone, agent, save })) : [];
  });
  it.concurrent.each(free)('$zone can be won without $agent', async ({ zone, agent, save }) => {
    // The suggestion without that agent usually does. Only when it doesn't, all others are tried.
    const rest = save.found.filter((a) => a !== agent);
    const squads = [suggestSquad({ ...save, found: rest }, zoneOf(zone)), ...choose(rest, slots(save))];
    expect(squads.some((squad) => wins({ ...save, squad }, zone, 9) >= 0.5)).toBe(true);
  }, 60_000);
}
