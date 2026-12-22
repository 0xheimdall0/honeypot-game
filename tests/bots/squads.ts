import { AGENT_IDS, newGame } from '../../src/economy/agents';
import { LEADS } from '../../src/content/map';
import { zoneOf } from '../../src/content/zones';
import { nodeOf } from '../../src/economy/map';
import { suggestSquad } from '../../src/economy/squad';
import { squadPower } from '../../src/economy/power';
import type { AgentId } from '../../src/sim/types';
import type { Module, Save } from '../../src/economy/types';

/** The game as it is when the lead reaches this zone. */
export function savedAt(zone: string): Save {
  let save = newGame(1);
  for (const id of LEADS.slice(0, LEADS.indexOf(zone))) {
    const agent = nodeOf(id)!.agent;
    save = { ...save, map: { ...save.map, cleared: [...save.map.cleared, id], scanned: [...save.map.scanned, id] }, found: agent ? [...save.found, agent] : save.found };
  }
  return save;
}
/** The suggested squad at that moment, everyone with about this much power: levels first, ranks alongside. */
export function squadAt(zone: string, power: number): Save {
  const save = savedAt(zone);
  save.squad = suggestSquad(save, zoneOf(zone));
  return grow(save, power);
}
export const FIVE: readonly AgentId[] = AGENT_IDS.slice(0, 5);
/** These agents, or the first five, with about this much power each. */
export const squadOf = (power: number, squad: readonly AgentId[] = FIVE): Save => grow({ ...newGame(1), found: [...squad], squad: [...squad] }, power);
function grow(save: Save, power: number): Save {
  for (let step = 0; squadPower(save) < power && step < 39; step++) {
    for (const a of AGENT_IDS) {
      save.agents[a].level = 2 + step;
      save.agents[a].rank = Math.min(5, 1 + Math.floor((step + 1) / 8));
    }
  }
  // Levels and ranks end at 441. Beyond that, modules, better and better ones.
  for (let better = 0; squadPower(save) < power && better <= 40; better++) {
    const [rarity, plus] = [Math.min(3, Math.floor(better / 10)) as 0 | 1 | 2 | 3, better === 40 ? 10 : better % 10];
    save.modules = save.squad.flatMap((_, i) => (['damage', 'hp', 'range'] as const).map((main, slot): Module => ({ id: i * 3 + slot + 1, set: 'overflow', slot: slot as 0 | 1 | 2, rarity, main, plus, extras: [], spent: 0, locked: false })));
    save.squad.forEach((a, i) => (save.agents[a].modules = [i * 3 + 1, i * 3 + 2, i * 3 + 3]));
  }
  return save;
}
