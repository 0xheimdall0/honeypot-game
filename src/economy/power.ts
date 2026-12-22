import { FAMILY_BONUS, GROWTH, POWER_WEIGHTS as W, SET_BONUS } from '../content/balance';
import type { Loadout } from '../sim/loadout';
import type { AgentId } from '../sim/types';
import { FAMILY_OF } from './agents';
import { mainValue, moduleOf } from './modules';
import type { Module, Save, SetId, StatId } from './types';

export function setOf(modules: readonly (Module | undefined)[]): Loadout['set'] {
  const count = new Map<SetId, number>();
  for (const m of modules) if (m) count.set(m.set, (count.get(m.set) ?? 0) + 1);
  for (const [id, pieces] of count) if (pieces >= 2) return { id, pieces: pieces as 2 | 3 };
  return null;
}

/** What an agent gets from others of its family in the squad. */
export const familyBonus = (save: Save, agent: AgentId) =>
  save.squad.includes(agent) ? FAMILY_BONUS[save.squad.filter((a) => FAMILY_OF[a] === FAMILY_OF[agent]).length] : undefined;

/** Adds up level, rank, modules and set. `modules` lets a screen try something on. */
export function loadout(save: Save, agent: AgentId, modules = save.agents[agent].modules.map((id) => moduleOf(save, id))): Loadout {
  const { level, rank, chip } = save.agents[agent];
  const plus: Record<StatId, number> = { damage: 0, hp: 0, range: 0, recharge: 0, shield: 0, refund: 0 };
  for (const m of modules) {
    if (!m) continue;
    plus[m.main] += mainValue(m);
    for (const e of m.extras) plus[e.stat] += e.value;
  }
  const set = setOf(modules);
  if (set) plus[SET_BONUS[set.id].stat] += SET_BONUS[set.id].value;
  const team = familyBonus(save, agent);
  const grown = (1 + GROWTH.perLevel * (level - 1)) * (1 + GROWTH.perRank * (rank - 1));
  return {
    damage: grown * (1 + plus.damage / 100) * (1 + (team?.damage ?? 0) / 100),
    hp: grown * (1 + plus.hp / 100) * (1 + (team?.hp ?? 0) / 100),
    // Plumb reaches the whole field already, unless Short Line takes that away.
    range: agent === 'plumb' && chip !== 'b' ? 1 : 1 + plus.range / 100,
    recharge: 1 / (1 + (plus.recharge + (team?.recharge ?? 0)) / 100),
    shield: 1 + plus.shield / 100,
    refund: Math.floor(plus.refund),
    level, rank, chip, set,
    ...(save.variants.worn[agent] ? { variant: save.variants.worn[agent] } : {}),
  };
}

/** One number per agent. 100 is a new agent. It informs, and never blocks anything. */
export function powerOf(l: Loadout): number {
  const extras = (l.chip ? 1 : 0) + (l.rank >= 3 ? 1 : 0) + (l.rank >= 5 ? 1 : 0) + (l.set?.pieces === 3 ? 1 : 0);
  return Math.round(100 * l.damage ** W.damage * l.hp ** W.hp * l.range ** W.range * l.recharge ** -W.recharge * l.shield ** W.shield * (1 + W.refund * l.refund) * (1 + W.extra * extras));
}
export const agentPower = (save: Save, agent: AgentId): number => powerOf(loadout(save, agent));
export const squadPower = (save: Save): number => Math.round(save.squad.reduce((sum, a) => sum + agentPower(save, a), 0) / save.squad.length);
