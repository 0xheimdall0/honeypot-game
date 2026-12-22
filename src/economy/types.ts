import type { ModifierId } from '../content/endless';
import type { AgentId, BattleState, VariantId } from '../sim/types';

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
  /** How far the agent had grown when it was found. A reset goes back to this. */
  joined: { level: number; rank: number };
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
/** An upgrade the player has pinned: the next rank of an agent, or a whole set for it. */
export type Track = { kind: 'rank'; agent: AgentId } | { kind: 'set'; agent: AgentId; set: SetId };
/** One run of an endless network, stored next to the battle of the story. */
export interface EndlessRun {
  network: string;
  seed: number;
  state: BattleState;
  modifiers: ModifierId[];
  /** Whether Rootkits and Spoofers come. It stays as it was at the start. */
  rootkits?: true;
  spoofers?: true;
  /** The record when the run began. */
  before: number;
  /** Three to choose from. Until then the run waits, and its last waves are paid. */
  offer: ModifierId[] | null;
  /** Times what each block of waves pays. */
  loot: number;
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
  /** Pays for Intercepts. */
  signals: number;
  replays: number;
  track: Track | null;
  /** `dry`: draws since the last one. */
  variants: { owned: VariantId[]; worn: Partial<Record<AgentId, VariantId>>; dry: number };
  /** When the app was last open, in milliseconds. 0: not known yet. */
  away: { since: number };
  run: EndlessRun | null;
  /** The best wave on each endless network, and who held it. */
  records: Record<string, { wave: number; squad: AgentId[] }>;
}

export type Reason =
  | 'cycles' | 'fragments' | 'scrap' | 'max' | 'level' | 'slot' | 'locked' | 'equipped' | 'inBuild' | 'waiting' | 'missing' | 'full' | 'dark' | 'notCleared' | 'done' | 'noPlace' | 'notEmpty';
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
  signals: number;
  replays: number;
}
export interface BattleResult {
  won: boolean;
  stars: [boolean, boolean, boolean];
  wavesCleared: number;
}
