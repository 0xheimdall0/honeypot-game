import { GROWTH } from '../content/balance';
import { MEETING_ORDER } from '../content/practice';
import { ZONES, zoneOf, type Zone } from '../content/zones';
import type { AgentId } from '../sim/types';
import { FAMILIES, FAMILY_OF, levelCost, rankCost } from './agents';
import { bestModules } from './auto';
import { zoneSave } from './loot';
import { lead, nodeOf, type Lead } from './map';
import { moduleOf, upgradeCost } from './modules';
import { agentPower, squadPower } from './power';
import type { Save } from './types';

/** Below this share of the recommended power, an easier battle comes first. */
const ENOUGH = 0.85;

export interface Systems {
  levels: boolean;
  ranks: boolean;
  modules: boolean;
}
/** What the player can use by now. `seen` keeps a system open once it has been used. */
export function systems(save: Save): Systems {
  const seen = (what: string): boolean => save.seen.includes(`system.${what}`);
  return {
    levels: seen('levels') || Object.values(save.zones).some((z) => z.wins > 0),
    ranks: seen('ranks') || FAMILIES.some((f) => save.fragments[f] >= GROWTH.rankCost[0]!),
    modules: seen('modules') || (seen('levels') && save.modules.length > 0),
  };
}

export type Step =
  | { kind: 'practice'; agent: AgentId }
  | { kind: 'rank' | 'chip' | 'level'; agent: AgentId }
  | { kind: 'equip'; agent: AgentId }
  | { kind: 'plus'; agent: AgentId; module: number }
  /** Again, in a zone that was already won. */
  | { kind: 'fight'; zone: string }
  /** The next lead on the map. */
  | ({ kind: 'place' } & Lead);

export const practiced = (save: Save, agent: AgentId): boolean => save.seen.includes(`practice.${agent}`);
/** The next agent to get to know, or null. */
export const toMeet = (save: Save): AgentId | null => MEETING_ORDER.find((a) => save.found.includes(a) && !practiced(save, a)) ?? null;

/** The one thing most worth doing now. */
export function nextStep(save: Save): Step {
  const stranger = toMeet(save);
  if (stranger) return { kind: 'practice', agent: stranger };
  const open = systems(save);
  const byLevel = [...save.found].sort((a, b) => save.agents[a].level - save.agents[b].level);
  if (open.ranks) {
    const agent = save.found.find((a) => save.fragments[FAMILY_OF[a]] >= (rankCost(save.agents[a].rank) ?? Infinity));
    if (agent) return { kind: 'rank', agent };
  }
  const chipless = save.found.find((a) => save.agents[a].level >= GROWTH.chipLevel && !save.agents[a].chip);
  if (chipless) return { kind: 'chip', agent: chipless };
  if (open.modules) {
    const gains = save.found.map((agent) => ({ agent, gain: bestModules(save, agent).power - agentPower(save, agent) })).sort((a, b) => b.gain - a.gain);
    if (gains[0]!.gain > 0) return { kind: 'equip', agent: gains[0]!.agent };
  }
  if (open.levels) {
    const agent = byLevel.find((a) => save.cycles >= (levelCost(save.agents[a].level) ?? Infinity));
    if (agent) return { kind: 'level', agent };
  }
  if (open.modules) {
    for (const agent of byLevel) {
      for (const id of save.agents[agent].modules) {
        const m = moduleOf(save, id);
        if (m && save.scrap >= (upgradeCost(m) ?? Infinity)) return { kind: 'plus', agent, module: m.id };
      }
    }
  }
  const strong = (z: Zone): boolean => squadPower(save) >= z.power * ENOUGH;
  const next = lead(save);
  const won = ZONES.filter((z) => zoneSave(save, z.id).wins > 0);
  if (next && (next.scan || nodeOf(next.id)?.kind !== 'battle' || strong(zoneOf(next.id)) || !won.length)) return { kind: 'place', ...next };
  const able = won.filter(strong);
  const unfinished = able.filter((z) => zoneSave(save, z.id).stars.includes(false));
  return { kind: 'fight', zone: ((next ? able.at(-1) : (unfinished.at(-1) ?? able.at(-1))) ?? won[0] ?? ZONES[0]!).id };
}
