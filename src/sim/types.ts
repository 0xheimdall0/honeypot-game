import type { Loadout } from './loadout';

export type AgentId = 'lintel' | 'tine' | 'murmur' | 'hasp' | 'vesper' | 'cinder' | 'sleet' | 'rime' | 'moth' | 'foil' | 'eddy' | 'splice' | 'bollard' | 'plumb' | 'wick';
export type EnemyKind = 'worm' | 'drone' | 'controller' | 'trojan' | 'ransomware' | 'traffic' | 'spyware' | 'bomb' | 'collector' | 'rootkit' | 'spoofer' | 'likeness' | 'host';

export interface NodeDef {
  id: string;
  x: number;
  y: number;
  kind: 'entry' | 'relay' | 'socket' | 'core';
}
export interface NetworkDef {
  id: string;
  nodes: NodeDef[];
  cables: [string, string][];
}
/** `count` enemies from `entry`, the first `at` seconds into the wave, then one every `gap` seconds. */
export interface WaveGroup {
  at: number;
  kind: EnemyKind;
  count: number;
  gap: number;
  entry: string;
}
export type VariantId = 'rake' | 'spire' | 'sluice' | 'recoil' | 'vigil' | 'needle' | 'chorus' | 'static' | 'skeleton' | 'bulwark'
  | 'troupe' | 'dummy' | 'gyre' | 'backwash' | 'patch' | 'jumper' | 'capstan' | 'mooring' | 'pendulum' | 'level' | 'flash' | 'candle'
  | 'kiln' | 'smoke' | 'squall' | 'icicle' | 'glaze' | 'shatter' | 'beacon' | 'siphon';
export interface BattleDef {
  network: NetworkDef;
  waves: WaveGroup[][];
  agents: AgentId[];
  /** Times the integrity and damage of every enemy. */
  tough?: number;
  /** Times the speed of every enemy, and times the Bandwidth that comes in by itself. */
  speed?: number;
  income?: number;
  /** How far each agent has grown. Without it, everyone is new. */
  loadouts?: Partial<Record<AgentId, Loadout>>;
}

export interface AgentState {
  id: AgentId;
  node: string;
  x: number;
  y: number;
  hp: number;
  shield: number;
  overclock: number;
  /** Ticks. The agent does nothing before `offlineUntil`. */
  offlineUntil: number;
  offlineWhy: 'moving' | 'down' | null;
  moveReadyAt: number;
  abilityReadyAt: number;
  nextShot: number;
  /** Id of the ransomware holding this agent, or 0. */
  lockedBy: number;
  // Only there when growth needs them.
  lockTicks?: number;
  hotUntil?: number;
  shots?: number;
  stoodUp?: true;
  /** A double from Foil attacks along: this many times as often. */
  doubled?: { until: number; rate: number };
  /** Nothing can hurt or lock it. */
  safe?: number;
  /** Restarted by Splice, and hitting harder. */
  boost?: number;
  /** Wick's Candle stands beside it, until this tick. */
  lit?: number;
}

/** Clings to an enemy and jumps on when it falls. `gain`: Bandwidth per second instead of damage. */
export interface Swarm {
  until: number;
  hurt: number;
  jumps: number;
  gain?: number;
}
export interface EnemyState {
  id: number;
  kind: EnemyKind;
  wave: number;
  hp: number;
  mode: 'move' | 'node' | 'held' | 'attached';
  from: string;
  to: string;
  cable: number;
  pos: number;
  x: number;
  y: number;
  /** -1 to 1: where it travels across the cable. Drawing only. */
  lane: number;
  age: number;
  revealed: boolean;
  markedUntil: number;
  /** Ransomware that was pulled off an agent can't lock again. */
  spent: boolean;
  /** Extra damage while marked, when it isn't the usual one. */
  mark?: number;
  /** A weaker mark that lasts longer. */
  under?: { until: number; bonus: number };
  /** Bandwidth that spyware carries. */
  loot?: number;
  /** What the Collector has taken in. */
  pieces?: number;
  /** Tine has already shot at it. */
  struck?: true;
  /** Sleet's hits so far. */
  hits?: number;
  /** Cinder's fire reached it, until this tick. With Embers it goes on hurting. */
  burning?: number;
  ember?: { until: number; hurt: number };
  /** From Rime: how much slower it is, and until when it stands still. */
  chill?: { share: number; until: number };
  frozen?: number;
  /** It has stopped once from the cold, and on this ice. */
  stopped?: true;
  iced?: number;
  /** From Moth. `hurt` is per second. */
  traces?: { until: number; hurt: number }[];
  swarm?: Swarm;
  /** How often Eddy has sent it back, and until when it walks away from the Core. */
  sent?: number;
  /** Whom a Spoofer looks like, until its mask is off. */
  mask?: EnemyKind;
  /** The second boss: whose look it has and until when, or since when it has none, and how much each agent has hurt it since the last change. */
  face?: AgentId;
  faceUntil?: number;
  felt?: Partial<Record<AgentId, number>>;
  back?: number;
  /** The last boss: how many doors it has opened, and until when it is shut. */
  doors?: number;
  shut?: number;
}

export interface BattleState {
  def: BattleDef;
  tick: number;
  rng: number;
  phase: 'playing' | 'won' | 'lost';
  core: number;
  bandwidth: number;
  wave: number;
  waveStart: number;
  /** First tick at which the field was clear after the current wave, or -1. */
  clearAt: number;
  spawned: number[];
  nextId: number;
  agents: AgentState[];
  enemies: EnemyState[];
  /** With `slow`, the cable stays open. */
  seals: { cable: number; until: number; hurt?: number; slow?: number }[];
  /** `fresh` until enemies on a cable have reacted. `burst` is its damage when it ends, `hurt` its damage per second, `then` how long a second one at Murmur lasts. */
  echo: { node: string; until: number; fresh?: boolean; burst?: number; hurt?: number; then?: number } | null;
  /** Sweeps that stay in place. */
  sweeps?: { x: number; y: number; until: number }[];
  /** Cables on fire, or full of smoke. `hurt` is per second. */
  burns?: { cable: number; until: number; hurt: number; smoke?: true }[];
  /** Hail: `hurt` per second, or all of it at tick `at`. It can wander. */
  storms?: { x: number; y: number; until: number; hurt: number; reach: number; dx?: number; dy?: number; at?: number }[];
  ice?: { cable: number; until: number }[];
  /** Circles in which nothing moves. `hurt` is per second. */
  anchors?: { x: number; y: number; until: number; reach: number; hurt: number; by: AgentId }[];
  /** From Moth, or with `lamp` from Wick. */
  lights?: { x: number; y: number; until: number; hurt: number; lamp?: true }[];
  /** Waves whose botnet controller is dead. */
  cutWaves: number[];
  stats: { wormCopies: number; kills: number; coreDamage: Partial<Record<EnemyKind, number>>; locks?: number; downs?: number; blasts?: number };
}

export type Order =
  | { type: 'deploy'; agent: AgentId; node: string }
  | { type: 'overclock'; agent: AgentId }
  | { type: 'reroute'; agent: AgentId; node: string }
  | { type: 'ability'; agent: AgentId; x: number; y: number };

export type Refusal = 'bandwidth' | 'occupied' | 'locked' | 'moving' | 'cooldown' | 'offline' | 'fixed' | 'invalid';

export type BattleEvent =
  | { type: 'refused'; order: Order; reason: Refusal }
  | { type: 'deployed' | 'overclocked' | 'rerouted' | 'locked' | 'freed' | 'down' | 'online'; agent: AgentId }
  | { type: 'ability'; agent: AgentId; x: number; y: number; fromX: number; fromY: number }
  | { type: 'shot'; agent: AgentId; enemy: number; x: number; y: number }
  | { type: 'agentHit'; agent: AgentId; amount: number }
  | { type: 'killed' | 'revealed' | 'copied'; enemy: number; kind: EnemyKind; x: number; y: number }
  /** A logic bomb. `burst` is the one of my agents. */
  | { type: 'blast'; x: number; y: number; reach: number }
  | { type: 'collected'; x: number; y: number; toX: number; toY: number }
  | { type: 'burst'; x: number; y: number; reach: number; agent?: AgentId }
  /** Foil fooled a ransomware, Eddy sent someone back, a boss shrugged off a hit. */
  | { type: 'shut'; x: number; y: number }
  | { type: 'foiled' | 'sent' | 'parried'; agent: AgentId; x: number; y: number }
  /** Moth's swarm goes on to the next enemy. */
  | { type: 'jumped'; x: number; y: number; toX: number; toY: number }
  | { type: 'coreHit'; kind: EnemyKind; amount: number }
  | { type: 'wave'; wave: number }
  | { type: 'won' | 'lost' };
