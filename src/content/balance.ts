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
  hpPerWave: 0.095,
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
  cinder: { cost: 70, hp: 220, damage: 12, every: 0.5, range: 75, recharge: 18 },
  sleet: { cost: 60, hp: 100, damage: 6, every: 0.4, range: 105, recharge: 18 },
  rime: { cost: 60, hp: 110, damage: 8, every: 0.6, range: 105, recharge: 18 },
  moth: { cost: 60, hp: 100, damage: 5, every: 0.5, range: 110, recharge: 18 },
  foil: { cost: 60, hp: 240, damage: 11, every: 0.6, range: 95, recharge: 20 },
  eddy: { cost: 60, hp: 200, damage: 11, every: 0.6, range: 90, recharge: 20 },
  splice: { cost: 60, hp: 130, damage: 9, every: 0.6, range: 100, recharge: 20 },
  bollard: { cost: 70, hp: 460, damage: 38, every: 0.8, range: 50, recharge: 20 },
  plumb: { cost: 80, hp: 90, damage: 100, every: 3.2, range: 600, recharge: 16 },
  wick: { cost: 60, hp: 110, damage: 6, every: 0.5, range: 110, recharge: 20 },
};

/** One value per overclock level, 0 to 3. */
export const POWER = {
  lintelHold: [3, 4, 5, 6],
  /** Cables next to Murmur count as this much of their length. Lower pulls harder. */
  murmurLure: [0.5, 0.4, 0.3, 0.2],
  haspSlow: [0.35, 0.42, 0.5, 0.6],
  vesperRange: [1, 1.15, 1.3, 1.45],
  /** How much slower each hit of Rime makes an enemy. */
  rimeChill: [0.1, 0.13, 0.16, 0.2],
  /** Integrity per second. */
  spliceRepair: [5, 6.5, 8, 10],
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
  flareSeconds: 5,
  /** Per second, like all that lasts. */
  flareHurt: 26,
  hailRadius: 60,
  hailSeconds: 3,
  hailHurt: 40,
  freezeRadius: 65,
  freezeSeconds: 3.2,
  swarmReach: 50,
  swarmSeconds: 6,
  swarmHurt: 34,
  swarmJump: 90,
  doubleSeconds: 8,
  turnRadius: 62,
  turnSeconds: 3,
  anchorRadius: 90,
  anchorSeconds: 3,
  /** Whoever has less than this share left is destroyed at once. */
  deadlineShare: 0.5,
  deadlineHurt: 110,
  deadlineReach: 50,
  lampRadius: 65,
  lampSeconds: 10,
};
/** How far Wick finds what is hidden. */
export const FIND = { reach: 220 };
export const LAMP = { bonus: 0.4 };
export const HASP_SHIELD = { perSecond: 4, max: 60 };
/** `max` from Rime alone, `most` together with Hasp. A boss stands still for `boss` of the time. */
export const CHILL = { max: 0.5, most: 0.7, seconds: 2.5, boss: 1 / 3 };
export const TRACE = { seconds: 4, perSecond: 9 };
export const SLEET_TARGETS = 3;
/** Foil takes this many hits of the ransomware it fools. */
export const FOIL = { takes: 4 };
/** An agent that Splice has restarted. */
export const BOOST = { damage: 1.5, seconds: 5 };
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
  spyware: { hp: 75, speed: 27, damage: 4, core: 2, reward: 8 },
  bomb: { hp: 90, speed: 22, damage: 5, core: 4, reward: 10 },
  rootkit: { hp: 95, speed: 23, damage: 14, core: 3, reward: 12 },
  collector: { hp: 1500, speed: 9, damage: 30, core: 20, reward: 60 },
  spoofer: { hp: 135, speed: 25, damage: 15, core: 4, reward: 12 },
  likeness: { hp: 1900, speed: 9, damage: 26, core: 20, reward: 60 },
  host: { hp: 2600, speed: 8, damage: 30, core: 20, reward: 80 },
  traffic: { hp: 1, speed: 25, damage: 0, core: 0, reward: 0 },
};
export const WORM = { copyAfter: 8, copyHp: 0.7 };
/** Whom a Spoofer can look like. */
export const MASKS: readonly EnemyKind[] = ['worm', 'spyware', 'ransomware', 'controller', 'bomb'];
/** Seconds: how long the second boss wears a look, and how long it has none before the next. */
export const LIKENESS = { wears: 8, bare: 3 };
/** The last boss shuts itself for `seconds` as often as it has doors. Each time `each` of one kind come in at every entrance. */
export const HOST = { doors: 3, seconds: 5, guests: ['worm', 'trojan', 'ransomware'] as EnemyKind[], each: [4, 3, 2] };
export const BOTNET_CUT = 0.5;
export const SPYWARE = { perSecond: 3 };
/** Seconds until it explodes by itself, and its damage to my agents and to other enemies around it. */
export const BOMB = { counter: 14, reach: 72, agents: 60, enemies: 100 };
/** Whatever is destroyed this near heals it this much. */
export const COLLECTOR = { reach: 95, heal: 45 };

// ---- Growth between battles ----

export const GROWTH = {
  maxLevel: 40,
  /** Added per level and per rank, as a share of the base damage and integrity. */
  perLevel: 0.06,
  perRank: 0.12,
  /** Cycles from one level to the next: base + level * step + level² * curve + level³ * steep. */
  levelCost: { base: 30, step: 12, curve: 1, steep: 0.24 },
  rankCost: [10, 20, 40, 70],
  chipLevel: 15,
  /** An agent that is found later starts this many levels below the squad's average. */
  joinBehind: 3,
  maxBuilds: 5,
};

/** One value per rarity: common, rare, epic, legendary. */
export const MODULE = {
  maxPlus: 10,
  /** Each + adds this share of the main stat. */
  perPlus: 0.1,
  main: {
    damage: [6, 9, 13, 18],
    hp: [6, 9, 13, 18],
    recharge: [4, 6, 8, 11],
    range: [4, 6, 8, 11],
    shield: [10, 15, 22, 30],
    refund: [0, 0, 0, 0],
  },
  /** The highest extra stat. A roll gives 60 to 100% of it. */
  extra: { damage: 5, hp: 5, recharge: 3, range: 3, shield: 8, refund: 8 },
  worstRoll: 0.6,
  extras: [0, 1, 2, 3],
  /** Scrap for the next +, times the + it leads to. */
  upgradeCost: [3, 5, 8, 12],
  rerollCost: [0, 20, 35, 60],
  /** Scrap for recycling, on top of everything spent. */
  scrap: [5, 12, 30, 80],
};
/** Which place on the map opens what. */
export const OPENS = { track: 'relay5', threat: 'relay7', away: 'cold1', intercept: 'cold2', endless: 'cold9' };
/** Instant full loot from a zone with 3 stars. */
export const REPLAY = { perWin: 2, most: 30 };
export const SIGNALS = { win: 1, star: 1, level: 3, record: 5 };
/** While the app is closed: a full day gives this many wins' worth of Cycles and Scrap. Breaks under `minutes` don't count. */
export const AWAY = { hours: 24, wins: 6, minutes: 10 };
/** Battles without end. Enemies are bought from a budget that grows with each wave. Loot comes after every block of waves. */
export const ENDLESS = {
  block: 5, next: 10, tough: 2.7, budget: 17, more: 3.4, most: 60,
  cycles: 1800, cyclesMore: 300, scrap: 36, scrapMore: 7, fragments: 5,
  odds: [40, 38, 18, 4], oddsMore: [-6, 1, 3, 2], oddsMost: 5,
};
/** The draw for variants, in percent. A variant is certain on draw number `sure`. */
export const INTERCEPT = { cost: 10, sure: 10, fragments: 8, odds: { variant: 20, module: 40, fragments: 40 }, rarity: [0, 60, 32, 8] as [number, number, number, number] };
/** What each variant does instead. Multipliers are of the main ability. */
export const VARIANT = {
  rake: { damage: 1, length: 170, spread: 0.75 },
  spire: { damage: 3 },
  sluice: { slow: 0.6, seconds: 8 },
  recoil: { hurt: 3 },
  vigil: { bonus: 0.5, seconds: 5, more: 3 },
  needle: { bonus: 3, seconds: 10, reach: 45 },
  chorus: { seconds: 3.5 },
  static: { seconds: 3.5, reach: 70, perSecond: 22 },
  skeleton: { hp: 0.5 },
  bulwark: { share: 0.4, better: 0.7 },
  kiln: { heat: 4, seconds: 5 / 3 },
  smoke: { slow: 0.4, seconds: 6, more: 3, heat: 0.4 },
  squall: { speed: 45 },
  icicle: { wait: 1.5, reach: 38, damage: 230, hold: 1 },
  glaze: { seconds: 8, hold: 1.5 },
  shatter: { least: 35, most: 145 },
  beacon: { reach: 75, seconds: 6, more: 4 },
  siphon: { perSecond: 5 },
  troupe: { rate: 1.5, seconds: 3.5, more: 1.5 },
  dummy: { seconds: 6, more: 3 },
  gyre: { reach: 80, hold: 1, more: 1.5 },
  backwash: { reach: 50, hurt: 120 },
  patch: { share: 0.4, better: 0.6 },
  capstan: { reach: 55, hurt: 120 },
  mooring: { reach: 55 },
  pendulum: { targets: 3, better: 5, damage: 62 },
  level: { damage: 58, half: 13, hold: 1 },
  flash: { reach: 100, seconds: 1.5, more: 1 },
  candle: { seconds: 10, more: 4, range: 1.3, damage: 1.3 },
};
/** What threat levels 2 and 3 change, next to level 1. `rarer`: this share of the common modules becomes something better. */
export const THREAT = [
  { power: 1.5, tough: 1.6, loot: 1.6, fragments: 1.5, rarer: 0.5, into: [0.45, 0.45, 0.1] },
  { power: 2.1, tough: 2.4, loot: 2.4, fragments: 2, rarer: 0.8, into: [0.3, 0.5, 0.2] },
] as const;
export const LUCK = { winsWithoutRare: 6 };
export const LOSS_SHARE = 0.5;

/** Two pieces of a set. Percent, like the stats. */
export const SET_BONUS = {
  overflow: { stat: 'hp', value: 15 },
  packetLoss: { stat: 'range', value: 10 },
  zeroTrust: { stat: 'recharge', value: 10 },
  fork: { stat: 'damage', value: 12 },
  handshake: { stat: 'shield', value: 20 },
  coldStart: { stat: 'hp', value: 15 },
} as const;
/** Agents of one family in the same squad, in percent, for each of them. By how many there are. */
export const FAMILY_BONUS: Record<number, { damage: number; hp: number; recharge: number }> = {
  2: { damage: 6, hp: 6, recharge: 0 },
  3: { damage: 15, hp: 15, recharge: 10 },
};
/** How much each part counts in the power number. */
export const POWER_WEIGHTS = { damage: 0.5, hp: 0.35, range: 0.3, recharge: 0.25, shield: 0.08, refund: 0.001, extra: 0.04 };

export const CHIP = {
  keystone: { hold: 2 },
  threshold: { hold: 1, hurt: 3 },
  longShot: { range: 1.5, damage: 1.7, every: 1.6 },
  volley: { targets: 3, damage: 0.45 },
  siren: { lure: 0.5, taken: 1.3 },
  mirage: { seconds: 3 },
  deepFreeze: { slow: 0.15 },
  /** Fills this much faster, up to this much more. */
  guardian: { shield: 2, max: 2, slow: 0.5 },
  spotlight: { bonus: 0.8 },
  lantern: { bonus: 0.5, damage: 0.5 },
  embers: { seconds: 3, share: 0.6 },
  hearth: { hold: 1, burn: 0.5 },
  downpour: { targets: 6, damage: 0.6 },
  focus: { damage: 2.6 },
  blackIce: { reach: 45, share: 0.5 },
  thaw: { perSecond: 6 },
  gnaw: { most: 3 },
  glow: { reach: 1.5, trace: 0.5 },
  scapegoat: { share: 0.5 },
  understudy: { recharge: 0.6 },
  whirlpool: { times: 2, damage: 0.5 },
  riptide: { hurt: 45 },
  solder: { times: 3 },
  liveWire: { more: 0.15 },
  chain: { hold: 2, damage: 0.5 },
  ballast: { damage: 2 },
  counterweight: { damage: 2.5, every: 1.4 },
  shortLine: { range: 0.25, every: 0.65 },
  longWick: { bonus: 0.25 },
  trimmed: { range: 0.5, damage: 4 },
};
/** Better abilities at rank 3, new passives at rank 5. */
export const RANK = {
  ability: 3,
  passive: 5,
  sealHurt: 25,
  lanceBack: 1,
  lanceBackMax: 6,
  burst: 60,
  burstReach: 60,
  unlockAround: 0.5,
  unlockReach: 110,
  sweepStays: 3,
  standUp: 0.3,
  firstShot: 2,
  droneHp: 0.5,
  lockSeconds: 4,
  markReward: 1,
  flareSpread: 0.5,
  hailMore: 2,
  hitMore: 0.05,
  hitMost: 10,
  frozenMore: 0.2,
  stopSeconds: 1,
  swarmJumps: 2,
  traceReach: 40,
  doubleMore: 3,
  fooledHp: 0.5,
  turnMore: 1.5,
  sentMark: 4,
  restartReady: 5,
  rebootShare: 0.5,
  anchorHurt: 30,
  heldHurts: 0.5,
  deadlineBack: 0.5,
  /** What a shot has left over reaches this far. */
  overReach: 80,
  lampMore: 5,
  foundMark: 5,
};
/** Three pieces of a set. */
export const SET3 = {
  overflow: { damage: 40, reach: 60 },
  packetLoss: { chance: 0.2, back: 25 },
  zeroTrust: { seconds: 4 },
  fork: { every: 4 },
  handshake: { seconds: 4 },
  coldStart: { offline: 0.5, damage: 2, seconds: 5 },
};
