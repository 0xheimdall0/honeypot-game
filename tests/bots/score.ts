import { zoneOf } from '../../src/content/zones';
import { battleFor } from '../../src/economy/battles';
import type { Chip, Module, SetId } from '../../src/economy/types';
import type { AgentId, VariantId } from '../../src/sim/types';
import { casual, onNetwork, series } from './players';
import { FAMILY_OF } from '../../src/economy/agents';
import { FIVE, squadOf } from './squads';

export const SETS: SetId[] = ['overflow', 'packetLoss', 'zeroTrust', 'fork', 'handshake', 'coldStart'];
/** Average Core left, over two zones where a casual player is a little too weak, with the same seeds for everyone. */
export function score(agent: AgentId, set: SetId, chip: Chip | null, games = 18, zones: string[] = ['cold6', 'cold8'], variant?: VariantId): number {
  const results = zones.map((id) => {
    // Someone who came later stands in for the first of the family.
    const save = squadOf(zoneOf(id).power * 0.85, FIVE.includes(agent) ? FIVE : FIVE.map((a) => (FAMILY_OF[a] === FAMILY_OF[agent] ? agent : a)));
    const mains = ['damage', 'hp', 'range'] as const;
    save.modules = mains.map((main, slot): Module => ({ id: slot + 1, set, slot: slot as 0 | 1 | 2, rarity: 0, main, plus: 0, extras: [], spent: 0, locked: false }));
    save.agents[agent].modules = [1, 2, 3];
    save.agents[agent].chip = chip;
    if (variant) save.variants = { owned: [variant], worn: { [agent]: variant }, dry: 0 };
    const def = battleFor(save, id);
    return series(def, onNetwork(def, casual), games).core;
  });
  return results.reduce((a, b) => a + b, 0) / results.length;
}
