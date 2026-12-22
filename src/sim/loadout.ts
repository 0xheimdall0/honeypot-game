import type { Chip, SetId } from '../economy/types';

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
}
export const PLAIN: Loadout = { damage: 1, hp: 1, range: 1, recharge: 1, shield: 1, refund: 0, level: 1, rank: 1, chip: null, set: null };
