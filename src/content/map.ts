import type { AgentId } from '../sim/types';

export type NodeKind = 'home' | 'battle' | 'image' | 'signal' | 'circuit' | 'choice';
export type RegionId = 1 | 2 | 3 | 4 | 5;
/** How a hidden place is found: its strange echo is touched, its neighbour is scanned twice, or another frequency is tuned in. */
export type Secret = 'echo' | 'rescan' | 'tune';
export interface MapNode {
  /** For a battle, also the id of its zone. */
  id: string;
  region: RegionId;
  x: number;
  y: number;
  kind: NodeKind;
  links: string[];
  hidden?: Secret;
  /** The agent that is found here. */
  agent?: AgentId;
  /** What can be decided here. */
  options?: [string, string];
  /** Paid once. Battles pay through their zone. */
  reward?: { cycles: number; scrap: number };
}

const battle = (id: string, region: RegionId, x: number, y: number, ...links: string[]): MapNode => ({ id, region, x, y, kind: 'battle', links });
const FIRST = { cycles: 500, scrap: 15 };
const SECOND = { cycles: 1800, scrap: 45 };
const THIRD = { cycles: 3000, scrap: 60 };
const FOURTH = { cycles: 4300, scrap: 75 };
const FIFTH = { cycles: 5800, scrap: 90 };
const SECRET = { cycles: 1200, scrap: 60 };

/** Links are written once, from the place nearer to my server. North is negative y. */
export const MAP: readonly MapNode[] = [
  { id: 'home', region: 1, x: 0, y: 0, kind: 'home', links: ['relay1'] },
  battle('relay1', 1, 62, -72, 'relay2', 'sorting'),
  { id: 'sorting', region: 1, x: -26, y: -128, kind: 'image', links: ['relay2'], reward: FIRST },
  battle('relay2', 1, 84, -164, 'lamp'),
  { id: 'lamp', region: 1, x: 178, y: -130, kind: 'signal', links: ['relay3'], agent: 'vesper', reward: FIRST },
  battle('relay3', 1, 214, -222, 'cage'),
  { id: 'cage', region: 1, x: 130, y: -278, kind: 'circuit', links: ['relay4'], agent: 'hasp', reward: FIRST },
  battle('relay4', 1, 36, -304, 'stray', 'masks'),
  { id: 'stray', region: 1, x: -62, y: -262, kind: 'choice', links: ['well'], options: ['free', 'keep'], reward: FIRST },
  { id: 'well', region: 1, x: -150, y: -330, kind: 'image', links: [], hidden: 'echo', reward: SECRET },
  { id: 'masks', region: 1, x: 40, y: -400, kind: 'choice', links: ['relay5'], agent: 'murmur', options: ['follow', 'wait'], reward: FIRST },
  battle('relay5', 1, 136, -430, 'relay6'),
  battle('relay6', 1, 232, -392, 'relay7'),
  battle('relay7', 1, 262, -492, 'cold1'),

  battle('cold1', 2, 236, -606, 'receiver', 'cold2'),
  { id: 'receiver', region: 2, x: 138, y: -624, kind: 'signal', links: ['six'], reward: SECOND },
  { id: 'six', region: 2, x: 50, y: -680, kind: 'choice', links: [], hidden: 'tune', options: ['answer', 'listen'], reward: SECRET },
  battle('cold2', 2, 320, -676, 'cold3'),
  battle('cold3', 2, 252, -758, 'folders', 'cold4'),
  { id: 'folders', region: 2, x: 156, y: -744, kind: 'image', links: [], reward: SECOND },
  battle('cold4', 2, 346, -790, 'breaker', 'cold5'),
  { id: 'breaker', region: 2, x: 430, y: -728, kind: 'circuit', links: [], reward: SECOND },
  battle('cold5', 2, 330, -886, 'cold6', 'sleeper'),
  { id: 'sleeper', region: 2, x: 428, y: -900, kind: 'choice', links: [], options: ['wake', 'leave'], reward: SECOND },
  battle('cold6', 2, 232, -872, 'noreply', 'cold7'),
  { id: 'noreply', region: 2, x: 134, y: -858, kind: 'circuit', links: ['chair'], reward: SECOND },
  { id: 'chair', region: 2, x: 48, y: -800, kind: 'image', links: [], hidden: 'rescan', reward: SECRET },
  battle('cold7', 2, 252, -970, 'cold8'),
  battle('cold8', 2, 344, -1020, 'cold9'),
  battle('cold9', 2, 268, -1100, 'glass1'),

  battle('glass1', 3, 200, -1210, 'station'),
  { id: 'station', region: 3, x: 92, y: -1190, kind: 'signal', links: ['glass2'], agent: 'sleet', reward: THIRD },
  battle('glass2', 3, 112, -1296, 'glass3'),
  battle('glass3', 3, 214, -1336, 'boiler'),
  { id: 'boiler', region: 3, x: 316, y: -1296, kind: 'circuit', links: ['glass4'], agent: 'cinder', reward: THIRD },
  battle('glass4', 3, 356, -1392, 'pane'),
  { id: 'pane', region: 3, x: 266, y: -1440, kind: 'image', links: ['glass5'], agent: 'moth', reward: THIRD },
  battle('glass5', 3, 170, -1482, 'glass6'),
  battle('glass6', 3, 74, -1436, 'frost', 'cutting'),
  { id: 'cutting', region: 3, x: 2, y: -1370, kind: 'image', links: [], hidden: 'echo', reward: { cycles: 4000, scrap: 90 } },
  { id: 'frost', region: 3, x: 54, y: -1540, kind: 'choice', links: ['glass7'], agent: 'rime', options: ['knock', 'wait'], reward: THIRD },
  battle('glass7', 3, 150, -1590, 'glass8'),
  battle('glass8', 3, 254, -1630, 'drain1'),

  battle('drain1', 4, 212, -1744, 'coats'),
  { id: 'coats', region: 4, x: 108, y: -1726, kind: 'image', links: ['drain2'], agent: 'foil', reward: FOURTH },
  battle('drain2', 4, 124, -1832, 'drain3'),
  battle('drain3', 4, 228, -1872, 'pump'),
  { id: 'pump', region: 4, x: 328, y: -1828, kind: 'signal', links: ['drain4', 'notebook'], agent: 'eddy', reward: FOURTH },
  { id: 'notebook', region: 4, x: 422, y: -1768, kind: 'image', links: [], hidden: 'tune', reward: { cycles: 5600, scrap: 120 } },
  battle('drain4', 4, 368, -1926, 'junction'),
  { id: 'junction', region: 4, x: 272, y: -1974, kind: 'circuit', links: ['drain5'], agent: 'splice', reward: FOURTH },
  battle('drain5', 4, 170, -2006, 'drain6'),
  battle('drain6', 4, 72, -1964, 'landing'),
  { id: 'landing', region: 4, x: 44, y: -2070, kind: 'choice', links: ['drain7'], agent: 'bollard', options: ['promise', 'unsure'], reward: FOURTH },
  battle('drain7', 4, 144, -2120, 'drain8'),
  battle('drain8', 4, 250, -2164, 'keep1'),

  battle('keep1', 5, 204, -2284, 'plans'),
  { id: 'plans', region: 5, x: 100, y: -2264, kind: 'image', links: ['keep2'], agent: 'plumb', reward: FIFTH },
  battle('keep2', 5, 112, -2370, 'keep3'),
  battle('keep3', 5, 214, -2410, 'lantern'),
  { id: 'lantern', region: 5, x: 316, y: -2364, kind: 'signal', links: ['keep4'], agent: 'wick', reward: FIFTH },
  battle('keep4', 5, 354, -2462, 'sign'),
  { id: 'sign', region: 5, x: 256, y: -2510, kind: 'circuit', links: ['keep5'], reward: FIFTH },
  battle('keep5', 5, 154, -2542, 'keep6'),
  battle('keep6', 5, 56, -2500, 'keep7', 'seventh'),
  { id: 'seventh', region: 5, x: -30, y: -2424, kind: 'image', links: [], hidden: 'rescan', reward: { cycles: 7600, scrap: 150 } },
  battle('keep7', 5, 62, -2608, 'keep8'),
  battle('keep8', 5, 162, -2660, 'light'),
  { id: 'light', region: 5, x: 268, y: -2696, kind: 'choice', links: [], options: ['close', 'leave'], reward: FIFTH },
];

/** The way through the story. Everything else is optional. */
export const LEADS: readonly string[] = [
  'relay1', 'relay2', 'lamp', 'relay3', 'cage', 'relay4', 'masks', 'relay5', 'relay6', 'relay7',
  'cold1', 'cold2', 'cold3', 'cold4', 'cold5', 'cold6', 'cold7', 'cold8', 'cold9',
  'glass1', 'station', 'glass2', 'glass3', 'boiler', 'glass4', 'pane', 'glass5', 'glass6', 'frost', 'glass7', 'glass8',
  'drain1', 'coats', 'drain2', 'drain3', 'pump', 'drain4', 'junction', 'drain5', 'drain6', 'landing', 'drain7', 'drain8',
  'keep1', 'plans', 'keep2', 'keep3', 'lantern', 'keep4', 'sign', 'keep5', 'keep6', 'keep7', 'keep8', 'light',
];
/** Clearing one of these opens another place in the squad. */
export const SLOT_NODES: readonly string[] = ['relay7', 'cold5', 'glass4'];
export const FIRST_SLOTS = 3;
