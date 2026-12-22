import type { AgentId, BattleState } from '../sim/types';

export type Family = 'firewall' | 'hunter' | 'decoy' | 'crypto' | 'ghost';
export type Rarity = 0 | 1 | 2 | 3;
export type Slot = 0 | 1 | 2;
export type StatId = 'damage' | 'hp' | 'range' | 'recharge' | 'shield' | 'refund';
export type SetId = 'overflow' | 'packetLoss' | 'zeroTrust' | 'fork' | 'handshake' | 'coldStart';
export type Chip = 'a' | 'b';

export interface Extra {
  stat: StatId;
  value: number;
}
export interface Module {
  id: number;
  set: SetId;
  slot: Slot;
  rarity: Rarity;
  main: StatId;
  plus: number;
  extras: Extra[];
  /** Scrap spent on it, all given back when recycled. */
  spent: number;
  locked: boolean;
}
export type Equipped = [number | null, number | null, number | null];
export interface Build {
  name: string;
  chip: Chip | null;
  modules: Equipped;
}
export interface AgentSave {
  level: number;
  rank: number;
  chip: Chip | null;
  modules: Equipped;
  builds: Build[];
  /** What a reset gives back. Stored, so later price changes can't alter it. */
  spentCycles: number;
  spentFragments: number;
}
export interface ZoneSave {
  wins: number;
  stars: [boolean, boolean, boolean];
  /** Wins since the last rare or better module. */
  dry: number;
}
export interface MapSave {
  /** Battles won and other places finished. My server from the start. */
  cleared: string[];
  /** Places I looked around from. */
  scanned: string[];
  /** Hidden places that were found. */
  uncovered: string[];
  choices: Record<string, string>;
}
export interface Save {
  version: number;
  rng: number;
  cycles: number;
  scrap: number;
  fragments: Record<Family, number>;
  agents: Record<AgentId, AgentSave>;
  modules: Module[];
  nextModule: number;
  zones: Record<string, ZoneSave>;
  /** A changed stat waiting for the player to keep the old or the new one. */
  reroll: { module: number; index: number; offer: Extra } | null;
  /** The unfinished battle, stored at the start of each wave. */
  battle: { zone: string; state: BattleState } | null;
  seen: string[];
  map: MapSave;
  /** Agents that were found, in that order. */
  found: AgentId[];
  /** Who goes to battle. */
  squad: AgentId[];
}

export type Reason =
  | 'cycles' | 'fragments' | 'scrap' | 'max' | 'level' | 'slot' | 'locked' | 'equipped' | 'inBuild' | 'waiting' | 'missing' | 'full' | 'dark' | 'notCleared' | 'done';
export type Result = { ok: true; save: Save } | { ok: false; reason: Reason };

export interface Loot {
  won: boolean;
  cycles: number;
  scrap: number;
  fragments: Partial<Record<Family, number>>;
  module: Module | null;
  /** The module came from guaranteed luck. */
  lucky: boolean;
  newStars: number;
  opened: string | null;
}
export interface BattleResult {
  won: boolean;
  stars: [boolean, boolean, boolean];
  wavesCleared: number;
}
