import type { AgentId, EnemyKind } from '../sim/types';

/** Every number that decides how the game plays. Distances are field units, times are seconds. */
export const TICKS_PER_SECOND = 30;

export const BATTLE = {
  core: 20,
  startBandwidth: 120,
  bandwidthPerSecond: 4,
  overclockCost: [60, 110, 180],
  overclockDamage: 0.35,
  waveSeconds: 27,
  /** When the field is clear, the next wave comes after this pause. */
  clearPause: 4,
  rerouteOffline: 2,
  rerouteWait: 8,
  rebootSeconds: 10,
  maxWorms: 60,
  /** Each wave is this much tougher than the one before. */
  hpPerWave: 0.085,
};

interface AgentNumbers {
  cost: number;
  hp: number;
  damage: number;
  every: number;
  range: number;
  recharge: number;
}
export const AGENTS: Record<AgentId, AgentNumbers> = {
  lintel: { cost: 60, hp: 300, damage: 14, every: 0.7, range: 40, recharge: 20 },
  tine: { cost: 70, hp: 100, damage: 24, every: 0.8, range: 135, recharge: 14 },
  murmur: { cost: 50, hp: 220, damage: 10, every: 0.6, range: 90, recharge: 22 },
  hasp: { cost: 60, hp: 120, damage: 6, every: 0.6, range: 95, recharge: 16 },
  vesper: { cost: 60, hp: 100, damage: 9, every: 0.5, range: 110, recharge: 18 },
};

/** One value per overclock level, 0 to 3. */
export const POWER = {
  lintelHold: [3, 4, 5, 6],
  /** Cables next to Murmur count as this much of their length. Lower pulls harder. */
  murmurLure: [0.5, 0.4, 0.3, 0.2],
  haspSlow: [0.35, 0.42, 0.5, 0.6],
  vesperRange: [1, 1.15, 1.3, 1.45],
};

export const ABILITY = {
  sealSeconds: 4,
  sealReach: 45,
  lanceDamage: 95,
  lanceLength: 340,
  lanceHalfWidth: 15,
  echoSeconds: 6,
  echoReach: 50,
  unlockShield: 90,
  unlockReach: 50,
  sweepRadius: 70,
  sweepSeconds: 6,
};
export const HASP_SHIELD = { perSecond: 4, max: 60 };
export const MARK = { bonus: 0.3, shotSeconds: 2 };

interface EnemyNumbers {
  hp: number;
  speed: number;
  /** Damage to an agent: once in passing, or every second while held. */
  damage: number;
  core: number;
  reward: number;
}
export const ENEMIES: Record<EnemyKind, EnemyNumbers> = {
  worm: { hp: 42, speed: 26, damage: 7, core: 2, reward: 5 },
  drone: { hp: 15, speed: 34, damage: 3, core: 1, reward: 2 },
  controller: { hp: 150, speed: 18, damage: 10, core: 3, reward: 14 },
  trojan: { hp: 120, speed: 24, damage: 22, core: 4, reward: 12 },
  ransomware: { hp: 130, speed: 22, damage: 8, core: 3, reward: 12 },
  traffic: { hp: 1, speed: 25, damage: 0, core: 0, reward: 0 },
};
export const WORM = { copyAfter: 8, copyHp: 0.7 };
export const BOTNET_CUT = 0.5;
