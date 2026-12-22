import { AGENTS, CHIP, TICKS_PER_SECOND } from '../content/balance';
import type { Chip, SetId } from '../economy/types';
import type { AgentId, BattleState, VariantId } from './types';

/** What an agent brings into a battle. Plain numbers, so battles never read the save. */
export interface Loadout {
  /** Times the base value. For recharge, times the waiting time. */
  damage: number;
  hp: number;
  range: number;
  recharge: number;
  shield: number;
  /** Bandwidth given back when deployed. */
  refund: number;
  level: number;
  rank: number;
  chip: Chip | null;
  set: { id: SetId; pieces: 2 | 3 } | null;
  /** Another side of the agent, with another ability. */
  variant?: VariantId;
}
export const PLAIN: Loadout = { damage: 1, hp: 1, range: 1, recharge: 1, shield: 1, refund: 0, level: 1, rank: 1, chip: null, set: null };

export const loadoutOf = (state: BattleState, id: AgentId): Loadout => state.def.loadouts?.[id] ?? PLAIN;
export const hasChip = (state: BattleState, id: AgentId, chip: Chip): boolean => loadoutOf(state, id).chip === chip;
export const hasRank = (state: BattleState, id: AgentId, rank: number): boolean => loadoutOf(state, id).rank >= rank;
export const hasSet = (state: BattleState, id: AgentId, set: SetId): boolean => {
  const own = loadoutOf(state, id).set;
  return own?.id === set && own.pieces === 3;
};
export const rechargeOf = (state: BattleState, id: AgentId): number => Math.floor(AGENTS[id].recharge * loadoutOf(state, id).recharge * (id === 'foil' && hasChip(state, id, 'b') ? CHIP.understudy.recharge : 1) * TICKS_PER_SECOND);
