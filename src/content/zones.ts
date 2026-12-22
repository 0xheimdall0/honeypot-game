import type { Family, SetId } from '../economy/types';
import type { EnemyKind, NetworkDef, WaveGroup } from '../sim/types';
import { THREAT } from './balance';
import { NETWORKS } from './networks';

export type Challenge = 'noCopies' | 'noLocks' | 'noneDown' | 'noBlast';
/** A battle on the map. Its name is in `story.ts`, its place in `map.ts`. Adding one needs only another entry in each. */
export interface Zone {
  id: string;
  /** Recommended squad power. */
  power: number;
  /** Times the integrity and damage of every enemy. */
  tough: number;
  network: NetworkDef;
  waves: WaveGroup[][];
  challenge: Challenge;
  drops: {
    cycles: number;
    scrap: number;
    fragments: Partial<Record<Family, number>>;
    sets: SetId[];
    /** Chance of each rarity in percent. Together 100. */
    odds: [number, number, number, number];
  };
}

/** Seconds into the wave, who, how many, seconds between them, and where they come in. */
const w = (at: number, kind: EnemyKind, count: number, gap: number, entry: string): WaveGroup => ({ at, kind, count, gap, entry });

/** Every kind of enemy arrives alone first: worms, the botnet, Trojans, ransomware, spyware, logic bombs, Rootkits, then Spoofers. */
export const ZONES: readonly Zone[] = [
  {
    id: 'relay1', power: 100, tough: 0.75, challenge: 'noCopies', network: NETWORKS.oldMailRelay,
    waves: [
      [w(5, 'worm', 3, 4, 'west')],
      [w(0, 'worm', 3, 3.5, 'east')],
      [w(0, 'drone', 8, 0.7, 'west')],
      [w(0, 'worm', 4, 3, 'west'), w(8, 'drone', 6, 0.7, 'east')],
      [w(0, 'drone', 12, 0.6, 'east'), w(6, 'worm', 4, 3, 'west')],
    ],
    drops: { cycles: 500, scrap: 20, fragments: { hunter: 6 }, sets: ['fork', 'overflow'], odds: [75, 22, 3, 0] },
  },
  {
    id: 'relay2', power: 114, tough: 0.85, challenge: 'noneDown', network: NETWORKS.oldMailRelay,
    waves: [
      [w(5, 'drone', 12, 0.6, 'west')],
      [w(0, 'drone', 14, 0.5, 'east'), w(2, 'controller', 1, 1, 'east')],
      [w(0, 'worm', 5, 2, 'west'), w(4, 'drone', 8, 0.5, 'west')],
      [w(0, 'drone', 16, 0.45, 'west'), w(2, 'controller', 1, 1, 'west'), w(5, 'drone', 10, 0.5, 'east')],
      [w(0, 'worm', 6, 1.8, 'east'), w(4, 'drone', 12, 0.5, 'west')],
      [w(0, 'drone', 20, 0.4, 'east'), w(1, 'controller', 2, 5, 'east'), w(6, 'worm', 4, 2, 'west')],
    ],
    drops: { cycles: 800, scrap: 25, fragments: { firewall: 6 }, sets: ['overflow', 'packetLoss'], odds: [70, 25, 5, 0] },
  },
  {
    id: 'relay3', power: 131, tough: 1.5, challenge: 'noCopies', network: NETWORKS.deadLetters,
    waves: [
      [w(5, 'worm', 4, 2.5, 'in')],
      [w(0, 'traffic', 6, 2, 'in'), w(3, 'trojan', 2, 5, 'in')],
      [w(0, 'worm', 6, 2, 'in'), w(4, 'drone', 8, 0.5, 'in')],
      [w(0, 'traffic', 6, 2, 'in'), w(1, 'trojan', 3, 4, 'in'), w(8, 'worm', 3, 2, 'in')],
      [w(0, 'drone', 18, 0.45, 'in'), w(2, 'controller', 1, 1, 'in'), w(6, 'trojan', 2, 4, 'in')],
      [w(0, 'traffic', 7, 1.8, 'in'), w(1, 'trojan', 4, 3, 'in'), w(5, 'worm', 5, 1.8, 'in')],
      [w(0, 'worm', 7, 1.6, 'in'), w(2, 'trojan', 4, 3, 'in'), w(3, 'traffic', 6, 2, 'in'), w(8, 'drone', 14, 0.45, 'in')],
    ],
    drops: { cycles: 1200, scrap: 30, fragments: { ghost: 6 }, sets: ['zeroTrust', 'fork'], odds: [64, 28, 8, 0] },
  },
  {
    id: 'relay4', power: 150, tough: 1.2, challenge: 'noLocks', network: NETWORKS.deadLetters,
    waves: [
      [w(5, 'ransomware', 1, 1, 'in'), w(8, 'drone', 8, 0.6, 'in')],
      [w(0, 'worm', 5, 2, 'in'), w(5, 'ransomware', 1, 1, 'in')],
      [w(0, 'ransomware', 2, 6, 'in'), w(3, 'drone', 12, 0.5, 'in')],
      [w(0, 'traffic', 5, 2, 'in'), w(1, 'trojan', 3, 4, 'in'), w(6, 'ransomware', 1, 1, 'in')],
      [w(0, 'drone', 18, 0.45, 'in'), w(2, 'controller', 1, 1, 'in'), w(5, 'ransomware', 2, 5, 'in')],
      [w(0, 'worm', 6, 1.6, 'in'), w(3, 'ransomware', 2, 5, 'in'), w(8, 'trojan', 2, 3, 'in')],
      [w(0, 'ransomware', 3, 4, 'in'), w(3, 'worm', 6, 1.8, 'in'), w(6, 'drone', 14, 0.5, 'in'), w(8, 'controller', 1, 1, 'in')],
    ],
    drops: { cycles: 1650, scrap: 36, fragments: { crypto: 6 }, sets: ['handshake', 'coldStart'], odds: [57, 31, 11, 1] },
  },
  {
    id: 'relay5', power: 167, tough: 1.7, challenge: 'noneDown', network: NETWORKS.bounceLoop,
    waves: [
      [w(5, 'worm', 3, 2, 'west'), w(6, 'worm', 3, 2, 'east')],
      [w(0, 'drone', 16, 0.45, 'west'), w(2, 'controller', 1, 1, 'west')],
      [w(0, 'traffic', 6, 2, 'west'), w(1, 'trojan', 3, 4, 'west'), w(3, 'worm', 4, 2, 'east')],
      [w(0, 'drone', 18, 0.45, 'east'), w(2, 'controller', 1, 1, 'east'), w(4, 'ransomware', 1, 4, 'west')],
      [w(0, 'worm', 7, 1.5, 'east'), w(4, 'trojan', 3, 3, 'west'), w(4, 'traffic', 4, 2, 'west')],
      [w(0, 'ransomware', 2, 4, 'east'), w(4, 'drone', 18, 0.4, 'west'), w(6, 'controller', 1, 4, 'west')],
      [w(0, 'worm', 6, 1.6, 'west'), w(1, 'worm', 5, 1.8, 'east'), w(5, 'drone', 16, 0.4, 'east'), w(7, 'controller', 1, 4, 'east'), w(9, 'ransomware', 1, 4, 'west')],
    ],
    drops: { cycles: 2200, scrap: 43, fragments: { decoy: 6 }, sets: ['packetLoss', 'zeroTrust'], odds: [50, 34, 14, 2] },
  },
  {
    id: 'relay6', power: 178, tough: 1.5, challenge: 'noLocks', network: NETWORKS.bounceLoop,
    waves: [
      [w(5, 'drone', 12, 0.5, 'east'), w(6, 'controller', 1, 1, 'east')],
      [w(0, 'worm', 6, 1.8, 'west'), w(3, 'ransomware', 1, 1, 'east')],
      [w(0, 'traffic', 6, 2, 'east'), w(1, 'trojan', 4, 3, 'east'), w(3, 'drone', 10, 0.5, 'west')],
      [w(0, 'ransomware', 2, 4, 'west'), w(1, 'worm', 5, 1.8, 'east')],
      [w(0, 'drone', 20, 0.4, 'west'), w(1, 'controller', 2, 4, 'west'), w(4, 'trojan', 3, 3, 'east'), w(4, 'traffic', 4, 2, 'east')],
      [w(0, 'worm', 7, 1.4, 'east'), w(4, 'ransomware', 2, 4, 'west'), w(7, 'drone', 10, 0.5, 'west')],
      [w(0, 'ransomware', 2, 4, 'east'), w(1, 'worm', 7, 1.5, 'west'), w(4, 'drone', 20, 0.4, 'west'), w(5, 'controller', 2, 5, 'west'), w(7, 'trojan', 3, 3, 'east')],
    ],
    drops: { cycles: 2650, scrap: 50, fragments: { hunter: 3, firewall: 3, crypto: 3 }, sets: ['handshake', 'coldStart', 'fork'], odds: [42, 37, 17, 4] },
  },
  {
    id: 'relay7', power: 192, tough: 1.4, challenge: 'noneDown', network: NETWORKS.bounceLoop,
    waves: [
      [w(5, 'worm', 5, 1.8, 'west'), w(6, 'worm', 5, 1.8, 'east')],
      [w(0, 'trojan', 3, 3, 'west'), w(0, 'traffic', 5, 2, 'west'), w(3, 'drone', 14, 0.45, 'east')],
      [w(0, 'ransomware', 2, 4, 'west'), w(2, 'ransomware', 1, 4, 'east')],
      [w(0, 'drone', 20, 0.4, 'west'), w(2, 'controller', 1, 1, 'west'), w(1, 'drone', 14, 0.45, 'east'), w(4, 'controller', 1, 1, 'east')],
      [w(0, 'worm', 8, 1.4, 'west'), w(3, 'trojan', 4, 3, 'east'), w(3, 'traffic', 5, 2, 'east')],
      [w(0, 'ransomware', 2, 4, 'east'), w(2, 'worm', 6, 1.6, 'east'), w(5, 'trojan', 3, 3, 'west')],
      [w(0, 'drone', 24, 0.35, 'east'), w(2, 'controller', 2, 4, 'east'), w(3, 'ransomware', 2, 4, 'west'), w(6, 'worm', 6, 1.6, 'west')],
      [w(0, 'worm', 8, 1.4, 'east'), w(2, 'trojan', 4, 3, 'west'), w(2, 'traffic', 5, 2, 'west'), w(5, 'ransomware', 2, 4, 'east'), w(7, 'drone', 22, 0.4, 'west'), w(9, 'controller', 2, 4, 'west')],
    ],
    drops: { cycles: 2750, scrap: 52, fragments: { hunter: 3, decoy: 3, ghost: 3 }, sets: ['fork', 'zeroTrust', 'overflow'], odds: [41, 37, 18, 4] },
  },
  {
    id: 'cold1', power: 206, tough: 2.6, challenge: 'noCopies', network: NETWORKS.loadingDock,
    waves: [
      [w(5, 'spyware', 2, 4, 'in')],
      [w(0, 'drone', 16, 0.45, 'in'), w(4, 'spyware', 2, 4, 'in')],
      [w(0, 'worm', 7, 1.6, 'in'), w(5, 'spyware', 2, 4, 'in')],
      [w(0, 'traffic', 6, 2, 'in'), w(1, 'trojan', 4, 3, 'in'), w(6, 'spyware', 2, 3, 'in')],
      [w(0, 'drone', 22, 0.4, 'in'), w(2, 'controller', 2, 4, 'in'), w(5, 'spyware', 3, 3, 'in')],
      [w(0, 'ransomware', 2, 4, 'in'), w(3, 'spyware', 4, 2.5, 'in'), w(6, 'worm', 5, 1.6, 'in')],
      [w(0, 'spyware', 5, 2, 'in'), w(2, 'drone', 24, 0.4, 'in'), w(5, 'controller', 2, 4, 'in'), w(8, 'trojan', 3, 3, 'in')],
    ],
    drops: { cycles: 2850, scrap: 54, fragments: { firewall: 6 }, sets: ['coldStart', 'packetLoss'], odds: [40, 37, 18, 5] },
  },
  {
    id: 'cold2', power: 217, tough: 2.25, challenge: 'noLocks', network: NETWORKS.loadingDock,
    waves: [
      [w(5, 'drone', 14, 0.45, 'in'), w(7, 'spyware', 2, 3, 'in')],
      [w(0, 'ransomware', 2, 4, 'in'), w(3, 'worm', 5, 1.6, 'in')],
      [w(0, 'spyware', 4, 2.5, 'in'), w(2, 'traffic', 6, 2, 'in'), w(3, 'trojan', 3, 3, 'in')],
      [w(0, 'drone', 24, 0.4, 'in'), w(2, 'controller', 2, 4, 'in'), w(6, 'ransomware', 1, 1, 'in')],
      [w(0, 'worm', 9, 1.4, 'in'), w(4, 'spyware', 4, 2.5, 'in')],
      [w(0, 'ransomware', 3, 4, 'in'), w(3, 'trojan', 4, 3, 'in'), w(3, 'traffic', 5, 2, 'in'), w(8, 'spyware', 2, 3, 'in')],
      [w(0, 'spyware', 5, 2, 'in'), w(2, 'worm', 8, 1.5, 'in'), w(5, 'drone', 24, 0.4, 'in'), w(8, 'controller', 2, 4, 'in'), w(10, 'ransomware', 2, 4, 'in')],
    ],
    drops: { cycles: 2950, scrap: 55, fragments: { crypto: 6 }, sets: ['handshake', 'fork'], odds: [38, 37, 20, 5] },
  },
  {
    id: 'cold3', power: 229, tough: 2.85, challenge: 'noBlast', network: NETWORKS.loadingDock,
    waves: [
      [w(5, 'bomb', 1, 1, 'in'), w(6, 'drone', 10, 0.45, 'in')],
      [w(0, 'bomb', 2, 6, 'in'), w(2, 'worm', 6, 1.8, 'in')],
      [w(0, 'drone', 22, 0.4, 'in'), w(3, 'bomb', 2, 5, 'in'), w(5, 'controller', 1, 1, 'in')],
      [w(0, 'traffic', 6, 2, 'in'), w(1, 'trojan', 4, 3, 'in'), w(4, 'bomb', 2, 5, 'in')],
      [w(0, 'worm', 9, 1.4, 'in'), w(3, 'bomb', 2, 5, 'in'), w(6, 'spyware', 3, 3, 'in')],
      [w(0, 'ransomware', 2, 4, 'in'), w(2, 'bomb', 3, 4, 'in'), w(5, 'drone', 16, 0.45, 'in')],
      [w(0, 'bomb', 4, 4, 'in'), w(2, 'worm', 9, 1.4, 'in'), w(6, 'drone', 26, 0.4, 'in'), w(9, 'controller', 2, 4, 'in'), w(12, 'trojan', 3, 3, 'in')],
    ],
    drops: { cycles: 3050, scrap: 57, fragments: { hunter: 6 }, sets: ['overflow', 'zeroTrust'], odds: [37, 37, 21, 5] },
  },
  {
    id: 'cold4', power: 240, tough: 2.85, challenge: 'noneDown', network: NETWORKS.mirrorHall,
    waves: [
      [w(5, 'worm', 5, 1.8, 'west'), w(5, 'worm', 5, 1.8, 'east')],
      [w(0, 'drone', 16, 0.45, 'west'), w(0, 'drone', 16, 0.45, 'east'), w(3, 'controller', 1, 1, 'west'), w(3, 'controller', 1, 1, 'east')],
      [w(0, 'spyware', 3, 3, 'west'), w(1, 'spyware', 3, 3, 'east')],
      [w(0, 'trojan', 3, 3, 'west'), w(0, 'traffic', 4, 2, 'west'), w(1, 'trojan', 3, 3, 'east'), w(1, 'traffic', 4, 2, 'east')],
      [w(0, 'bomb', 2, 5, 'west'), w(2, 'bomb', 2, 5, 'east'), w(3, 'drone', 14, 0.45, 'west')],
      [w(0, 'ransomware', 2, 4, 'west'), w(1, 'ransomware', 2, 4, 'east'), w(4, 'worm', 6, 1.6, 'west')],
      [w(0, 'worm', 8, 1.4, 'west'), w(0, 'worm', 8, 1.4, 'east'), w(5, 'bomb', 2, 5, 'west'), w(5, 'spyware', 3, 3, 'east')],
      [w(0, 'drone', 24, 0.4, 'west'), w(0, 'drone', 24, 0.4, 'east'), w(3, 'controller', 2, 4, 'west'), w(3, 'controller', 2, 4, 'east'), w(6, 'trojan', 3, 3, 'west'), w(8, 'bomb', 2, 4, 'east')],
    ],
    drops: { cycles: 3150, scrap: 59, fragments: { decoy: 6 }, sets: ['fork', 'coldStart'], odds: [36, 37, 22, 5] },
  },
  {
    id: 'cold5', power: 251, tough: 2.7, challenge: 'noCopies', network: NETWORKS.mirrorHall,
    waves: [
      [w(5, 'trojan', 3, 3, 'west'), w(5, 'traffic', 5, 2, 'west')],
      [w(0, 'worm', 8, 1.5, 'east'), w(3, 'spyware', 3, 3, 'west')],
      [w(0, 'drone', 24, 0.4, 'west'), w(2, 'controller', 2, 4, 'west'), w(4, 'bomb', 2, 5, 'east')],
      [w(0, 'ransomware', 3, 4, 'east'), w(2, 'worm', 7, 1.5, 'west')],
      [w(0, 'trojan', 4, 3, 'east'), w(0, 'traffic', 5, 2, 'east'), w(3, 'spyware', 4, 2.5, 'west'), w(6, 'bomb', 1, 1, 'west')],
      [w(0, 'worm', 10, 1.2, 'west'), w(3, 'drone', 20, 0.4, 'east'), w(6, 'controller', 2, 4, 'east')],
      [w(0, 'ransomware', 3, 4, 'west'), w(2, 'bomb', 3, 4, 'east'), w(5, 'trojan', 3, 3, 'west')],
      [w(0, 'worm', 10, 1.2, 'east'), w(1, 'spyware', 5, 2, 'west'), w(4, 'drone', 26, 0.4, 'west'), w(7, 'controller', 2, 4, 'west'), w(8, 'ransomware', 2, 4, 'east'), w(10, 'trojan', 3, 3, 'east')],
    ],
    drops: { cycles: 3250, scrap: 61, fragments: { ghost: 6 }, sets: ['packetLoss', 'handshake'], odds: [35, 36, 23, 6] },
  },
  {
    id: 'cold6', power: 259, tough: 3.5, challenge: 'noBlast', network: NETWORKS.mirrorHall,
    waves: [
      [w(5, 'bomb', 2, 4, 'west'), w(6, 'drone', 14, 0.45, 'east')],
      [w(0, 'spyware', 4, 2.5, 'east'), w(2, 'worm', 7, 1.5, 'west')],
      [w(0, 'ransomware', 3, 4, 'west'), w(3, 'bomb', 2, 5, 'east'), w(5, 'trojan', 3, 3, 'east')],
      [w(0, 'drone', 26, 0.35, 'west'), w(1, 'drone', 22, 0.4, 'east'), w(3, 'controller', 2, 4, 'west'), w(4, 'controller', 1, 1, 'east')],
      [w(0, 'bomb', 4, 3, 'west'), w(2, 'spyware', 4, 2.5, 'east'), w(4, 'worm', 7, 1.5, 'east')],
      [w(0, 'trojan', 5, 2.5, 'west'), w(0, 'traffic', 6, 2, 'west'), w(3, 'ransomware', 3, 4, 'east')],
      [w(0, 'worm', 10, 1.2, 'west'), w(3, 'bomb', 3, 4, 'west'), w(4, 'drone', 24, 0.4, 'east'), w(7, 'controller', 2, 4, 'east')],
      [w(0, 'ransomware', 3, 4, 'east'), w(1, 'spyware', 5, 2, 'west'), w(4, 'bomb', 4, 3, 'east'), w(5, 'worm', 10, 1.2, 'west'), w(8, 'trojan', 4, 3, 'east')],
    ],
    drops: { cycles: 3350, scrap: 64, fragments: { firewall: 6 }, sets: ['zeroTrust', 'overflow'], odds: [34, 36, 24, 6] },
  },
  {
    id: 'cold7', power: 278, tough: 3.35, challenge: 'noLocks', network: NETWORKS.collection,
    waves: [
      [w(5, 'worm', 5, 1.6, 'top'), w(6, 'drone', 14, 0.45, 'west')],
      [w(0, 'ransomware', 2, 4, 'west'), w(1, 'ransomware', 2, 4, 'east')],
      [w(0, 'spyware', 4, 2.5, 'top'), w(2, 'trojan', 3, 3, 'west'), w(2, 'traffic', 4, 2, 'west')],
      [w(0, 'drone', 22, 0.4, 'west'), w(1, 'drone', 22, 0.4, 'east'), w(3, 'controller', 2, 4, 'west'), w(4, 'controller', 1, 1, 'east')],
      [w(0, 'bomb', 3, 4, 'top'), w(2, 'worm', 7, 1.5, 'west'), w(3, 'worm', 5, 1.6, 'east')],
      [w(0, 'ransomware', 3, 4, 'top'), w(2, 'spyware', 4, 2.5, 'west'), w(4, 'trojan', 4, 3, 'east'), w(4, 'traffic', 4, 2, 'east')],
      [w(0, 'drone', 26, 0.35, 'top'), w(2, 'controller', 2, 4, 'top'), w(3, 'bomb', 3, 4, 'west'), w(5, 'ransomware', 2, 4, 'east')],
      [w(0, 'worm', 10, 1.2, 'top'), w(2, 'trojan', 4, 3, 'west'), w(4, 'ransomware', 3, 4, 'east'), w(5, 'spyware', 5, 2, 'west'), w(7, 'bomb', 3, 4, 'top')],
    ],
    drops: { cycles: 3450, scrap: 66, fragments: { hunter: 6 }, sets: ['coldStart', 'fork'], odds: [33, 36, 25, 6] },
  },
  {
    id: 'cold8', power: 290, tough: 2.75, challenge: 'noneDown', network: NETWORKS.collection,
    waves: [
      [w(5, 'spyware', 3, 3, 'west'), w(6, 'spyware', 3, 3, 'east')],
      [w(0, 'worm', 7, 1.5, 'top'), w(3, 'bomb', 2, 4, 'east')],
      [w(0, 'trojan', 4, 3, 'west'), w(0, 'traffic', 5, 2, 'west'), w(1, 'trojan', 3, 3, 'east'), w(4, 'ransomware', 2, 4, 'top')],
      [w(0, 'drone', 28, 0.35, 'west'), w(2, 'controller', 2, 4, 'west'), w(3, 'spyware', 4, 2.5, 'east')],
      [w(0, 'bomb', 4, 3, 'top'), w(2, 'ransomware', 3, 4, 'west'), w(4, 'worm', 7, 1.5, 'east')],
      [w(0, 'worm', 10, 1.2, 'west'), w(2, 'trojan', 5, 2.5, 'top'), w(2, 'traffic', 5, 2, 'top'), w(4, 'drone', 20, 0.4, 'east'), w(6, 'controller', 1, 1, 'east')],
      [w(0, 'ransomware', 4, 3, 'east'), w(2, 'bomb', 3, 4, 'west'), w(4, 'spyware', 5, 2, 'top')],
      [w(0, 'drone', 28, 0.35, 'top'), w(2, 'controller', 2, 4, 'top'), w(2, 'worm', 10, 1.2, 'east'), w(4, 'bomb', 4, 3, 'west'), w(6, 'ransomware', 3, 4, 'east'), w(8, 'trojan', 4, 3, 'west')],
    ],
    drops: { cycles: 3550, scrap: 68, fragments: { decoy: 3, crypto: 6 }, sets: ['handshake', 'packetLoss'], odds: [32, 36, 26, 6] },
  },
  {
    id: 'cold9', power: 305, tough: 2.95, challenge: 'noneDown', network: NETWORKS.collection,
    waves: [
      [w(5, 'drone', 20, 0.4, 'west'), w(5, 'drone', 20, 0.4, 'east'), w(8, 'controller', 1, 1, 'west')],
      [w(0, 'worm', 8, 1.4, 'top'), w(3, 'spyware', 4, 2.5, 'west')],
      [w(0, 'ransomware', 3, 4, 'east'), w(2, 'trojan', 4, 3, 'west'), w(2, 'traffic', 5, 2, 'west')],
      [w(0, 'bomb', 4, 3, 'top'), w(2, 'worm', 8, 1.4, 'east'), w(4, 'drone', 18, 0.4, 'west')],
      [w(0, 'spyware', 5, 2, 'east'), w(2, 'ransomware', 3, 4, 'west'), w(4, 'trojan', 4, 3, 'top'), w(4, 'traffic', 4, 2, 'top')],
      [w(0, 'collector', 1, 1, 'top'), w(6, 'worm', 8, 2.5, 'west'), w(8, 'drone', 20, 0.8, 'east'), w(14, 'bomb', 3, 7, 'west'), w(18, 'spyware', 3, 4, 'east')],
    ],
    drops: { cycles: 3650, scrap: 71, fragments: { hunter: 3, firewall: 3, ghost: 3 }, sets: ['fork', 'coldStart', 'zeroTrust'], odds: [28, 36, 28, 8] },
  },
  {
    id: 'glass1', power: 316, tough: 4.6, challenge: 'noCopies', network: NETWORKS.frontRoom,
    waves: [
      [w(5, 'worm', 6, 1.6, 'west'), w(6, 'drone', 14, 0.45, 'east')],
      [w(0, 'spyware', 4, 2.5, 'east'), w(3, 'trojan', 4, 3, 'west')],
      [w(0, 'drone', 26, 0.35, 'west'), w(2, 'controller', 2, 4, 'west'), w(4, 'ransomware', 2, 4, 'east')],
      [w(0, 'bomb', 3, 4, 'east'), w(2, 'worm', 8, 1.4, 'west')],
      [w(0, 'ransomware', 3, 4, 'west'), w(2, 'spyware', 4, 2.5, 'east'), w(5, 'drone', 18, 0.4, 'east')],
      [w(0, 'trojan', 5, 2.5, 'east'), w(0, 'traffic', 5, 2, 'east'), w(3, 'worm', 10, 1.2, 'west')],
      [w(0, 'worm', 10, 1.2, 'east'), w(2, 'drone', 28, 0.35, 'west'), w(4, 'controller', 2, 4, 'west'), w(5, 'bomb', 3, 4, 'east'), w(8, 'ransomware', 3, 4, 'west')],
    ],
    drops: { cycles: 4250, scrap: 77, fragments: { ghost: 7 }, sets: ['packetLoss', 'overflow'], odds: [31, 36, 26, 7] },
  },
  {
    id: 'glass2', power: 326, tough: 4.9, challenge: 'noneDown', network: NETWORKS.frontRoom,
    waves: [
      [w(5, 'rootkit', 2, 6, 'west')],
      [w(0, 'drone', 24, 0.4, 'east'), w(4, 'rootkit', 2, 5, 'west')],
      [w(0, 'worm', 9, 1.3, 'west'), w(3, 'bomb', 3, 4, 'east')],
      [w(0, 'rootkit', 3, 4, 'east'), w(2, 'ransomware', 3, 4, 'west')],
      [w(0, 'spyware', 5, 2, 'east'), w(2, 'worm', 8, 1.4, 'west'), w(5, 'trojan', 3, 3, 'east')],
      [w(0, 'drone', 28, 0.35, 'west'), w(2, 'controller', 2, 4, 'west'), w(4, 'rootkit', 3, 4, 'east')],
      [w(0, 'rootkit', 4, 3, 'west'), w(2, 'worm', 10, 1.2, 'east'), w(5, 'drone', 24, 0.35, 'west'), w(7, 'ransomware', 3, 4, 'east')],
    ],
    drops: { cycles: 4750, scrap: 82, fragments: { hunter: 7 }, sets: ['fork', 'handshake'], odds: [30, 36, 27, 7] },
  },
  {
    id: 'glass3', power: 337, tough: 4.9, challenge: 'noLocks', network: NETWORKS.frontRoom,
    waves: [
      [w(5, 'drone', 20, 0.4, 'west'), w(5, 'drone', 20, 0.4, 'east')],
      [w(0, 'worm', 10, 1.2, 'east'), w(4, 'spyware', 3, 2.5, 'west')],
      [w(0, 'rootkit', 3, 4, 'west'), w(2, 'trojan', 4, 3, 'east'), w(2, 'traffic', 5, 2, 'east')],
      [w(0, 'ransomware', 3, 4, 'east'), w(1, 'ransomware', 2, 4, 'west'), w(4, 'drone', 20, 0.4, 'west')],
      [w(0, 'worm', 10, 1.2, 'west'), w(2, 'worm', 7, 1.4, 'east'), w(5, 'bomb', 3, 4, 'west')],
      [w(0, 'drone', 30, 0.33, 'east'), w(2, 'controller', 2, 4, 'east'), w(3, 'rootkit', 3, 4, 'west'), w(6, 'spyware', 4, 2, 'west')],
      [w(0, 'worm', 12, 1.1, 'west'), w(2, 'ransomware', 3, 4, 'east'), w(4, 'drone', 28, 0.35, 'west'), w(6, 'controller', 2, 4, 'west'), w(7, 'rootkit', 3, 4, 'east')],
    ],
    drops: { cycles: 5450, scrap: 89, fragments: { firewall: 7 }, sets: ['coldStart', 'zeroTrust'], odds: [29, 36, 28, 7] },
  },
  {
    id: 'glass4', power: 347, tough: 5.0, challenge: 'noneDown', network: NETWORKS.longTable,
    waves: [
      [w(5, 'worm', 6, 1.5, 'west'), w(5, 'worm', 6, 1.5, 'east')],
      [w(0, 'drone', 28, 0.35, 'west'), w(2, 'controller', 2, 4, 'west'), w(3, 'spyware', 4, 2.5, 'east')],
      [w(0, 'rootkit', 3, 4, 'east'), w(2, 'bomb', 3, 4, 'west')],
      [w(0, 'trojan', 5, 2.5, 'west'), w(0, 'traffic', 6, 2, 'west'), w(3, 'worm', 9, 1.3, 'east')],
      [w(0, 'ransomware', 4, 3, 'east'), w(2, 'drone', 26, 0.35, 'west'), w(4, 'controller', 1, 1, 'west')],
      [w(0, 'spyware', 6, 1.8, 'west'), w(2, 'rootkit', 3, 4, 'east'), w(4, 'worm', 9, 1.3, 'east')],
      [w(0, 'bomb', 4, 3, 'east'), w(2, 'ransomware', 3, 4, 'west'), w(4, 'trojan', 4, 3, 'east')],
      [w(0, 'drone', 30, 0.33, 'west'), w(1, 'drone', 26, 0.35, 'east'), w(3, 'controller', 2, 4, 'west'), w(4, 'worm', 10, 1.2, 'east'), w(6, 'rootkit', 4, 3, 'west')],
    ],
    drops: { cycles: 6250, scrap: 96, fragments: { decoy: 7 }, sets: ['overflow', 'fork'], odds: [28, 36, 28, 8] },
  },
  {
    id: 'glass5', power: 358, tough: 5.0, challenge: 'noCopies', network: NETWORKS.longTable,
    waves: [
      [w(5, 'trojan', 4, 3, 'west'), w(5, 'traffic', 6, 2, 'west'), w(7, 'rootkit', 2, 5, 'east')],
      [w(0, 'worm', 10, 1.2, 'east'), w(3, 'drone', 22, 0.4, 'west')],
      [w(0, 'ransomware', 4, 3, 'west'), w(2, 'spyware', 4, 2.5, 'east')],
      [w(0, 'rootkit', 4, 3, 'west'), w(2, 'rootkit', 3, 4, 'east'), w(5, 'traffic', 5, 2, 'west')],
      [w(0, 'bomb', 4, 3, 'west'), w(2, 'worm', 10, 1.2, 'east'), w(5, 'trojan', 4, 3, 'west')],
      [w(0, 'drone', 32, 0.32, 'east'), w(2, 'controller', 3, 3, 'east'), w(4, 'ransomware', 3, 4, 'west')],
      [w(0, 'trojan', 5, 2.5, 'east'), w(0, 'traffic', 5, 2, 'east'), w(2, 'spyware', 6, 1.8, 'west'), w(5, 'rootkit', 3, 4, 'east')],
      [w(0, 'worm', 12, 1.1, 'west'), w(2, 'rootkit', 5, 3, 'east'), w(4, 'trojan', 5, 2.5, 'west'), w(6, 'drone', 28, 0.35, 'east'), w(8, 'ransomware', 3, 4, 'west')],
    ],
    drops: { cycles: 6900, scrap: 101, fragments: { ghost: 7 }, sets: ['zeroTrust', 'packetLoss'], odds: [27, 36, 29, 8] },
  },
  {
    id: 'glass6', power: 368, tough: 5.9, challenge: 'noBlast', network: NETWORKS.winterGarden,
    waves: [
      [w(5, 'drone', 24, 0.35, 'far'), w(8, 'worm', 4, 2, 'side')],
      [w(0, 'bomb', 4, 4, 'far'), w(3, 'spyware', 3, 3, 'side')],
      [w(0, 'worm', 11, 1.2, 'far'), w(3, 'rootkit', 2, 4, 'side')],
      [w(0, 'ransomware', 4, 3, 'far'), w(3, 'trojan', 3, 3, 'side'), w(3, 'traffic', 3, 2, 'side')],
      [w(0, 'drone', 32, 0.32, 'far'), w(2, 'controller', 2, 4, 'far'), w(4, 'bomb', 3, 4, 'side')],
      [w(0, 'rootkit', 5, 3, 'far'), w(3, 'worm', 7, 1.5, 'side')],
      [w(0, 'spyware', 6, 1.8, 'far'), w(2, 'ransomware', 2, 4, 'side'), w(5, 'bomb', 3, 4, 'far')],
      [w(0, 'worm', 12, 1.1, 'far'), w(3, 'bomb', 4, 3, 'far'), w(4, 'drone', 24, 0.4, 'side'), w(6, 'controller', 1, 1, 'side'), w(8, 'rootkit', 4, 3, 'far')],
    ],
    drops: { cycles: 7350, scrap: 105, fragments: { crypto: 7 }, sets: ['handshake', 'coldStart'], odds: [26, 36, 30, 8] },
  },
  {
    id: 'glass7', power: 379, tough: 5.4, challenge: 'noCopies', network: NETWORKS.winterGarden,
    waves: [
      [w(5, 'worm', 9, 1.3, 'far'), w(8, 'bomb', 1, 1, 'side')],
      [w(0, 'drone', 30, 0.33, 'far'), w(3, 'spyware', 3, 3, 'side')],
      [w(0, 'worm', 10, 1.2, 'far'), w(2, 'worm', 6, 1.6, 'side')],
      [w(0, 'bomb', 5, 3, 'far'), w(3, 'rootkit', 3, 4, 'side')],
      [w(0, 'ransomware', 4, 3, 'far'), w(2, 'drone', 20, 0.4, 'side'), w(4, 'controller', 1, 1, 'side')],
      [w(0, 'trojan', 6, 2.3, 'far'), w(0, 'traffic', 6, 2, 'far'), w(3, 'worm', 8, 1.4, 'side')],
      [w(0, 'rootkit', 5, 3, 'far'), w(2, 'spyware', 5, 2, 'far'), w(4, 'bomb', 3, 4, 'side')],
      [w(0, 'worm', 14, 1, 'far'), w(2, 'drone', 32, 0.32, 'far'), w(4, 'controller', 2, 4, 'far'), w(5, 'worm', 7, 1.5, 'side'), w(8, 'bomb', 4, 3, 'far')],
    ],
    drops: { cycles: 7800, scrap: 108, fragments: { hunter: 7 }, sets: ['fork', 'overflow'], odds: [26, 36, 30, 8] },
  },
  {
    id: 'glass8', power: 389, tough: 3.9, challenge: 'noneDown', network: NETWORKS.winterGarden,
    waves: [
      [w(5, 'rootkit', 3, 4, 'far'), w(6, 'drone', 16, 0.45, 'side')],
      [w(0, 'worm', 12, 1.1, 'far'), w(3, 'ransomware', 2, 4, 'side')],
      [w(0, 'drone', 32, 0.32, 'far'), w(2, 'controller', 3, 3, 'far'), w(4, 'spyware', 4, 2.5, 'side')],
      [w(0, 'trojan', 6, 2.3, 'far'), w(0, 'traffic', 6, 2, 'far'), w(3, 'bomb', 3, 4, 'side')],
      [w(0, 'ransomware', 5, 3, 'far'), w(2, 'rootkit', 3, 4, 'side'), w(5, 'worm', 8, 1.4, 'far')],
      [w(0, 'spyware', 7, 1.6, 'far'), w(2, 'bomb', 4, 3, 'far'), w(4, 'drone', 24, 0.4, 'side')],
      [w(0, 'rootkit', 6, 2.6, 'far'), w(2, 'worm', 9, 1.3, 'side'), w(5, 'ransomware', 3, 4, 'far')],
      [w(0, 'drone', 34, 0.3, 'far'), w(2, 'controller', 2, 4, 'far'), w(3, 'trojan', 4, 3, 'side'), w(4, 'worm', 12, 1.1, 'far'), w(6, 'rootkit', 5, 3, 'far'), w(9, 'ransomware', 3, 4, 'side')],
    ],
    drops: { cycles: 8250, scrap: 112, fragments: { firewall: 3, crypto: 3, decoy: 3 }, sets: ['zeroTrust', 'handshake', 'packetLoss'], odds: [23, 35, 32, 10] },
  },
  {
    id: 'drain1', power: 399, tough: 7.7, challenge: 'noCopies', network: NETWORKS.lowDoor,
    waves: [
      [w(5, 'spoofer', 5, 3, 'high')],
      [w(0, 'worm', 15, 1.1, 'high'), w(3, 'spoofer', 4, 3, 'right')],
      [w(0, 'ransomware', 5, 3, 'high'), w(3, 'drone', 30, 0.4, 'right')],
      [w(0, 'spoofer', 8, 2.4, 'high'), w(2, 'bomb', 4, 4, 'right')],
      [w(0, 'trojan', 8, 2.3, 'high'), w(0, 'traffic', 6, 2, 'high'), w(4, 'spyware', 5, 2.5, 'right')],
      [w(0, 'drone', 40, 0.32, 'high'), w(2, 'controller', 3, 3, 'high'), w(4, 'spoofer', 5, 3, 'right')],
      [w(0, 'worm', 16, 1.1, 'high'), w(2, 'ransomware', 4, 4, 'right'), w(5, 'spoofer', 6, 2.5, 'high')],
    ],
    drops: { cycles: 9900, scrap: 122, fragments: { decoy: 9 }, sets: ['fork', 'zeroTrust'], odds: [23, 35, 32, 10] },
  },
  {
    id: 'drain2', power: 409, tough: 6.5, challenge: 'noLocks', network: NETWORKS.lowDoor,
    waves: [
      [w(5, 'ransomware', 3, 4, 'high'), w(8, 'spoofer', 2, 4, 'right')],
      [w(0, 'drone', 30, 0.33, 'high'), w(3, 'worm', 6, 1.6, 'right')],
      [w(0, 'ransomware', 5, 3, 'high'), w(3, 'rootkit', 3, 4, 'right')],
      [w(0, 'bomb', 5, 3, 'high'), w(2, 'spoofer', 4, 3, 'right')],
      [w(0, 'worm', 13, 1.1, 'high'), w(4, 'ransomware', 2, 4, 'right')],
      [w(0, 'spyware', 6, 1.8, 'high'), w(3, 'trojan', 4, 3, 'right'), w(3, 'traffic', 4, 2, 'right')],
      [w(0, 'ransomware', 6, 2.6, 'high'), w(3, 'spoofer', 6, 2.4, 'high'), w(5, 'drone', 24, 0.4, 'right'), w(7, 'controller', 1, 1, 'right')],
    ],
    drops: { cycles: 10500, scrap: 127, fragments: { crypto: 9 }, sets: ['coldStart', 'handshake'], odds: [22, 35, 32, 11] },
  },
  {
    id: 'drain3', power: 419, tough: 5.6, challenge: 'noneDown', network: NETWORKS.lowDoor,
    waves: [
      [w(5, 'trojan', 5, 2.5, 'high'), w(5, 'traffic', 6, 2, 'high'), w(8, 'spoofer', 3, 3, 'right')],
      [w(0, 'worm', 14, 1, 'high'), w(3, 'spyware', 4, 2.5, 'right')],
      [w(0, 'rootkit', 5, 3, 'high'), w(2, 'spoofer', 5, 2.5, 'right')],
      [w(0, 'drone', 34, 0.3, 'high'), w(2, 'controller', 3, 3, 'high'), w(5, 'bomb', 3, 4, 'right')],
      [w(0, 'ransomware', 5, 3, 'high'), w(3, 'trojan', 4, 3, 'right'), w(3, 'traffic', 4, 2, 'right')],
      [w(0, 'spoofer', 8, 2, 'high'), w(3, 'worm', 8, 1.4, 'right')],
      [w(0, 'bomb', 5, 3, 'high'), w(3, 'rootkit', 4, 3, 'right')],
      [w(0, 'worm', 14, 1, 'high'), w(2, 'ransomware', 4, 3, 'right'), w(4, 'drone', 28, 0.35, 'high'), w(5, 'spoofer', 5, 2.5, 'right')],
    ],
    drops: { cycles: 11100, scrap: 132, fragments: { ghost: 9 }, sets: ['overflow', 'packetLoss'], odds: [22, 35, 32, 11] },
  },
  {
    id: 'drain4', power: 429, tough: 8.5, challenge: 'noCopies', network: NETWORKS.theBend,
    waves: [
      [w(5, 'worm', 12, 1.2, 'in'), w(8, 'worm', 7, 2, 'side')],
      [w(0, 'drone', 41, 0.3, 'in'), w(4, 'spoofer', 7, 3, 'side')],
      [w(0, 'worm', 16, 1.1, 'in'), w(3, 'worm', 14, 1.4, 'side')],
      [w(0, 'rootkit', 5, 3, 'in'), w(3, 'ransomware', 5, 4, 'side')],
      [w(0, 'spoofer', 8, 2.2, 'in'), w(2, 'drone', 42, 0.4, 'side'), w(4, 'controller', 3, 4, 'side')],
      [w(0, 'trojan', 7, 2.3, 'in'), w(0, 'traffic', 6, 2, 'in'), w(3, 'bomb', 7, 3, 'side')],
      [w(0, 'worm', 19, 0.9, 'in'), w(3, 'spyware', 8, 2, 'side'), w(5, 'worm', 14, 1.4, 'side'), w(8, 'spoofer', 5, 3, 'in')],
    ],
    drops: { cycles: 11800, scrap: 137, fragments: { firewall: 9 }, sets: ['fork', 'coldStart'], odds: [21, 35, 33, 11] },
  },
  {
    id: 'drain5', power: 439, tough: 7.9, challenge: 'noBlast', network: NETWORKS.theBend,
    waves: [
      [w(5, 'bomb', 4, 3, 'in'), w(8, 'drone', 20, 0.5, 'side')],
      [w(0, 'drone', 34, 0.3, 'in'), w(2, 'controller', 3, 3, 'in'), w(4, 'bomb', 3, 5, 'side')],
      [w(0, 'worm', 13, 1.1, 'in'), w(3, 'spoofer', 7, 2.5, 'side')],
      [w(0, 'bomb', 6, 2.6, 'in'), w(3, 'trojan', 6, 3, 'side'), w(3, 'traffic', 6, 2, 'side')],
      [w(0, 'ransomware', 5, 3, 'in'), w(3, 'drone', 38, 0.35, 'side'), w(5, 'controller', 3, 4, 'side')],
      [w(0, 'rootkit', 6, 2.6, 'in'), w(3, 'spyware', 7, 2, 'side')],
      [w(0, 'spoofer', 7, 2.2, 'in'), w(2, 'bomb', 6, 3, 'side')],
      [w(0, 'drone', 36, 0.3, 'in'), w(2, 'controller', 3, 3, 'in'), w(4, 'bomb', 5, 3, 'in'), w(5, 'worm', 13, 1.3, 'side'), w(8, 'ransomware', 4, 4, 'side')],
    ],
    drops: { cycles: 12500, scrap: 142, fragments: { hunter: 9 }, sets: ['zeroTrust', 'overflow'], odds: [21, 34, 33, 12] },
  },
  {
    id: 'drain6', power: 449, tough: 7.0, challenge: 'noLocks', network: NETWORKS.theBend,
    waves: [
      [w(5, 'spyware', 6, 1.8, 'in'), w(8, 'rootkit', 3, 4, 'side')],
      [w(0, 'ransomware', 5, 3, 'in'), w(3, 'worm', 12, 1.4, 'side')],
      [w(0, 'spoofer', 7, 2.2, 'in'), w(3, 'spoofer', 6, 3, 'side')],
      [w(0, 'drone', 34, 0.3, 'in'), w(2, 'controller', 3, 3, 'in'), w(4, 'trojan', 6, 3, 'side')],
      [w(0, 'rootkit', 6, 2.6, 'in'), w(3, 'bomb', 6, 3, 'side')],
      [w(0, 'worm', 15, 1, 'in'), w(4, 'ransomware', 4, 4, 'side')],
      [w(0, 'trojan', 6, 2.3, 'in'), w(0, 'traffic', 6, 2, 'in'), w(3, 'spyware', 7, 2, 'side'), w(6, 'spoofer', 4, 3, 'in')],
      [w(0, 'ransomware', 6, 2.6, 'in'), w(2, 'drone', 44, 0.33, 'side'), w(4, 'controller', 3, 4, 'side'), w(5, 'rootkit', 4, 3, 'in'), w(7, 'spoofer', 5, 2.5, 'in')],
    ],
    drops: { cycles: 13200, scrap: 147, fragments: { decoy: 5, ghost: 5 }, sets: ['packetLoss', 'handshake'], odds: [20, 34, 34, 12] },
  },
  {
    id: 'drain7', power: 459, tough: 4.8, challenge: 'noneDown', network: NETWORKS.stairs,
    waves: [
      [w(5, 'ransomware', 3, 4, 'left'), w(5, 'trojan', 3, 4, 'right')],
      [w(0, 'worm', 12, 1.1, 'left'), w(3, 'spoofer', 5, 2.5, 'right')],
      [w(0, 'drone', 34, 0.3, 'right'), w(2, 'controller', 3, 3, 'right'), w(4, 'bomb', 3, 4, 'left')],
      [w(0, 'rootkit', 5, 3, 'left'), w(2, 'rootkit', 3, 4, 'right')],
      [w(0, 'ransomware', 5, 3, 'right'), w(2, 'trojan', 5, 2.5, 'left'), w(2, 'traffic', 6, 2, 'left')],
      [w(0, 'worm', 14, 1, 'left'), w(3, 'bomb', 5, 3, 'right')],
      [w(0, 'spoofer', 8, 2, 'right'), w(2, 'spyware', 6, 1.8, 'left')],
      [w(0, 'ransomware', 6, 2.6, 'left'), w(2, 'trojan', 5, 2.5, 'right'), w(3, 'drone', 34, 0.3, 'left'), w(4, 'controller', 2, 4, 'left'), w(6, 'spoofer', 6, 2.4, 'right')],
    ],
    drops: { cycles: 13900, scrap: 152, fragments: { crypto: 5, firewall: 5 }, sets: ['coldStart', 'fork'], odds: [20, 34, 34, 12] },
  },
  {
    id: 'drain8', power: 469, tough: 3.85, challenge: 'noLocks', network: NETWORKS.stairs,
    waves: [
      [w(5, 'spoofer', 5, 2.5, 'left'), w(7, 'worm', 7, 1.5, 'right')],
      [w(0, 'drone', 34, 0.3, 'left'), w(2, 'controller', 3, 3, 'left'), w(4, 'ransomware', 3, 4, 'right')],
      [w(0, 'trojan', 6, 2.3, 'right'), w(0, 'traffic', 6, 2, 'right'), w(3, 'rootkit', 4, 3, 'left')],
      [w(0, 'worm', 14, 1, 'left'), w(3, 'bomb', 4, 3, 'right')],
      [w(0, 'spoofer', 8, 2, 'right'), w(3, 'spyware', 6, 1.8, 'left')],
      [w(0, 'ransomware', 6, 2.6, 'left'), w(3, 'drone', 30, 0.33, 'right'), w(5, 'controller', 2, 4, 'right')],
      [w(0, 'likeness', 1, 1, 'left'), w(4, 'worm', 10, 1.3, 'right'), w(10, 'spoofer', 5, 3, 'left'), w(16, 'drone', 24, 0.4, 'right'), w(24, 'ransomware', 3, 4, 'left')],
    ],
    drops: { cycles: 14700, scrap: 158, fragments: { hunter: 4, ghost: 4, firewall: 4 }, sets: ['zeroTrust', 'overflow', 'handshake'], odds: [18, 33, 35, 14] },
  },
  {
    id: 'keep1', power: 486, tough: 8.2, challenge: 'noCopies', network: NETWORKS.darkHall,
    waves: [
      [w(5, 'trojan', 4, 3, 'left'), w(6, 'worm', 6, 1.6, 'right')],
      [w(0, 'spoofer', 5, 2.5, 'right'), w(3, 'spyware', 4, 2.5, 'left')],
      [w(0, 'drone', 32, 0.33, 'left'), w(2, 'controller', 3, 3, 'left'), w(5, 'ransomware', 3, 4, 'right')],
      [w(0, 'rootkit', 4, 3, 'left'), w(3, 'rootkit', 3, 3, 'right')],
      [w(0, 'worm', 14, 1, 'right'), w(4, 'bomb', 4, 3, 'left')],
      [w(0, 'trojan', 6, 2.3, 'left'), w(0, 'traffic', 5, 2, 'left'), w(3, 'spoofer', 5, 2.5, 'right')],
      [w(0, 'ransomware', 5, 3, 'right'), w(3, 'spyware', 6, 2, 'left')],
      [w(0, 'drone', 40, 0.3, 'right'), w(2, 'controller', 3, 3, 'right'), w(4, 'ransomware', 4, 3, 'left'), w(6, 'rootkit', 4, 3, 'left')],
    ],
    drops: { cycles: 16100, scrap: 221, fragments: { hunter: 7, ghost: 7 }, sets: ['fork', 'packetLoss'], odds: [18, 33, 35, 14] },
  },
  {
    id: 'keep2', power: 501, tough: 8.4, challenge: 'noLocks', network: NETWORKS.darkHall,
    waves: [
      [w(5, 'ransomware', 3, 4, 'left'), w(7, 'ransomware', 3, 4, 'right')],
      [w(0, 'worm', 12, 1.1, 'left'), w(3, 'bomb', 4, 3, 'right')],
      [w(0, 'spoofer', 7, 2.2, 'right'), w(4, 'trojan', 4, 3, 'left')],
      [w(0, 'drone', 40, 0.3, 'left'), w(2, 'controller', 3, 3, 'left')],
      [w(0, 'rootkit', 5, 2.8, 'right'), w(3, 'spyware', 6, 2, 'left')],
      [w(0, 'ransomware', 6, 2.6, 'right'), w(3, 'spoofer', 5, 2.5, 'left')],
      [w(0, 'worm', 16, 0.9, 'right'), w(3, 'bomb', 5, 2.8, 'left')],
      [w(0, 'trojan', 6, 2.3, 'left'), w(0, 'traffic', 6, 2, 'left'), w(3, 'ransomware', 6, 2.6, 'right'), w(5, 'drone', 30, 0.33, 'left'), w(7, 'controller', 2, 4, 'left')],
    ],
    drops: { cycles: 17700, scrap: 230, fragments: { crypto: 7, decoy: 7 }, sets: ['zeroTrust', 'handshake'], odds: [18, 33, 35, 14] },
  },
  {
    id: 'keep3', power: 516, tough: 8.6, challenge: 'noBlast', network: NETWORKS.sixDrawers,
    waves: [
      [w(5, 'worm', 6, 1.6, 'west'), w(6, 'worm', 6, 1.6, 'east')],
      [w(0, 'trojan', 5, 2.5, 'top'), w(2, 'drone', 24, 0.4, 'west')],
      [w(0, 'spoofer', 5, 2.6, 'east'), w(2, 'ransomware', 4, 3, 'west')],
      [w(0, 'rootkit', 4, 3, 'top'), w(3, 'bomb', 4, 3, 'east')],
      [w(0, 'drone', 36, 0.32, 'west'), w(2, 'controller', 3, 3, 'west'), w(4, 'spyware', 5, 2.2, 'east')],
      [w(0, 'ransomware', 5, 3, 'top'), w(3, 'worm', 10, 1.3, 'east')],
      [w(0, 'spoofer', 7, 2.2, 'west'), w(3, 'trojan', 5, 2.5, 'east')],
      [w(0, 'worm', 12, 1.1, 'west'), w(2, 'rootkit', 4, 3, 'east'), w(4, 'ransomware', 5, 3, 'top'), w(7, 'bomb', 3, 4, 'west')],
    ],
    drops: { cycles: 19500, scrap: 238, fragments: { firewall: 7, hunter: 7 }, sets: ['overflow', 'coldStart'], odds: [18, 33, 35, 14] },
  },
  {
    id: 'keep4', power: 530, tough: 7.6, challenge: 'noneDown', network: NETWORKS.sixDrawers,
    waves: [
      [w(5, 'bomb', 3, 4, 'west'), w(6, 'spoofer', 4, 3, 'east')],
      [w(0, 'ransomware', 4, 3, 'west'), w(3, 'ransomware', 3, 4, 'east')],
      [w(0, 'drone', 40, 0.3, 'top'), w(2, 'controller', 3, 3, 'top'), w(5, 'trojan', 4, 3, 'west')],
      [w(0, 'rootkit', 5, 2.8, 'east'), w(2, 'spyware', 5, 2.2, 'west')],
      [w(0, 'worm', 14, 1, 'top'), w(3, 'bomb', 4, 3, 'east')],
      [w(0, 'spoofer', 8, 2, 'west'), w(3, 'ransomware', 4, 3, 'top')],
      [w(0, 'trojan', 7, 2, 'east'), w(0, 'traffic', 6, 2, 'east'), w(3, 'rootkit', 4, 3, 'west')],
      [w(0, 'ransomware', 6, 2.6, 'top'), w(2, 'drone', 36, 0.3, 'east'), w(4, 'controller', 3, 3, 'east'), w(6, 'bomb', 4, 3, 'west')],
    ],
    drops: { cycles: 21300, scrap: 246, fragments: { ghost: 7, crypto: 7 }, sets: ['handshake', 'packetLoss'], odds: [18, 33, 35, 14] },
  },
  {
    id: 'keep5', power: 543, tough: 7.2, challenge: 'noBlast', network: NETWORKS.sixDrawers,
    waves: [
      [w(5, 'spyware', 4, 3, 'top'), w(6, 'trojan', 4, 3, 'west')],
      [w(0, 'worm', 12, 1.1, 'east'), w(3, 'spoofer', 5, 2.5, 'west')],
      [w(0, 'ransomware', 5, 3, 'top'), w(3, 'rootkit', 3, 3.5, 'east')],
      [w(0, 'drone', 40, 0.3, 'west'), w(1, 'drone', 20, 0.5, 'east'), w(3, 'controller', 4, 2.5, 'west')],
      [w(0, 'bomb', 6, 2.4, 'top'), w(3, 'worm', 10, 1.3, 'west')],
      [w(0, 'spoofer', 8, 2, 'east'), w(3, 'spyware', 6, 2, 'top')],
      [w(0, 'trojan', 7, 2, 'west'), w(0, 'traffic', 6, 2, 'west'), w(3, 'ransomware', 5, 3, 'east')],
      [w(0, 'rootkit', 6, 2.4, 'top'), w(2, 'spoofer', 6, 2.4, 'west'), w(4, 'ransomware', 5, 3, 'east'), w(7, 'drone', 30, 0.33, 'top')],
    ],
    drops: { cycles: 23400, scrap: 255, fragments: { decoy: 7, firewall: 7 }, sets: ['coldStart', 'fork'], odds: [18, 33, 35, 14] },
  },
  {
    id: 'keep6', power: 555, tough: 7.8, challenge: 'noLocks', network: NETWORKS.openHouse,
    waves: [
      [w(5, 'worm', 5, 1.8, 'west'), w(5, 'worm', 5, 1.8, 'east')],
      [w(0, 'trojan', 4, 3, 'left'), w(2, 'spoofer', 4, 3, 'right')],
      [w(0, 'drone', 30, 0.36, 'west'), w(2, 'controller', 2, 3, 'west'), w(4, 'ransomware', 4, 3, 'east')],
      [w(0, 'rootkit', 4, 3, 'left'), w(3, 'spyware', 5, 2.2, 'right')],
      [w(0, 'bomb', 3, 4, 'west'), w(1, 'bomb', 3, 4, 'east'), w(3, 'worm', 10, 1.3, 'left')],
      [w(0, 'spoofer', 7, 2.2, 'right'), w(3, 'trojan', 5, 2.5, 'west')],
      [w(0, 'ransomware', 5, 3, 'left'), w(3, 'drone', 30, 0.33, 'east'), w(5, 'controller', 2, 3, 'east')],
      [w(0, 'worm', 10, 1.3, 'right'), w(2, 'rootkit', 4, 3, 'west'), w(4, 'ransomware', 5, 3, 'east'), w(6, 'spoofer', 5, 2.5, 'left')],
    ],
    drops: { cycles: 25600, scrap: 265, fragments: { hunter: 7, crypto: 7 }, sets: ['zeroTrust', 'overflow'], odds: [18, 33, 35, 14] },
  },
  {
    id: 'keep7', power: 566, tough: 6.8, challenge: 'noneDown', network: NETWORKS.openHouse,
    waves: [
      [w(5, 'ransomware', 3, 4, 'west'), w(6, 'ransomware', 3, 4, 'east')],
      [w(0, 'worm', 12, 1.1, 'left'), w(3, 'bomb', 4, 3, 'east')],
      [w(0, 'spoofer', 6, 2.4, 'right'), w(2, 'rootkit', 4, 3, 'west')],
      [w(0, 'drone', 36, 0.32, 'left'), w(2, 'controller', 3, 3, 'left'), w(4, 'trojan', 5, 2.5, 'east')],
      [w(0, 'spyware', 6, 2, 'west'), w(2, 'ransomware', 4, 3, 'right')],
      [w(0, 'worm', 14, 1, 'east'), w(3, 'bomb', 4, 3, 'left')],
      [w(0, 'trojan', 6, 2.3, 'right'), w(0, 'traffic', 6, 2, 'right'), w(3, 'spoofer', 7, 2.2, 'west')],
      [w(0, 'ransomware', 4, 3, 'left'), w(1, 'rootkit', 4, 3, 'east'), w(3, 'drone', 36, 0.3, 'west'), w(5, 'controller', 3, 3, 'west'), w(7, 'spoofer', 6, 2.4, 'right')],
    ],
    drops: { cycles: 27900, scrap: 274, fragments: { ghost: 7, decoy: 7 }, sets: ['fork', 'handshake'], odds: [18, 33, 35, 14] },
  },
  {
    id: 'keep8', power: 576, tough: 5.2, challenge: 'noneDown', network: NETWORKS.openHouse,
    waves: [
      [w(5, 'worm', 6, 1.6, 'left'), w(6, 'drone', 18, 0.5, 'east')],
      [w(0, 'trojan', 4, 3, 'west'), w(1, 'spoofer', 4, 3, 'right')],
      [w(0, 'ransomware', 4, 3, 'east'), w(2, 'bomb', 3, 4, 'left')],
      [w(0, 'drone', 34, 0.32, 'right'), w(2, 'controller', 3, 3, 'right'), w(4, 'rootkit', 4, 3, 'west')],
      [w(0, 'spyware', 5, 2.2, 'left'), w(2, 'worm', 10, 1.3, 'east')],
      [w(0, 'spoofer', 7, 2.2, 'west'), w(3, 'ransomware', 4, 3, 'right')],
      [w(0, 'host', 1, 1, 'left'), w(6, 'drone', 20, 0.5, 'right'), w(16, 'spoofer', 4, 3, 'east'), w(30, 'spyware', 4, 3, 'west')],
    ],
    drops: { cycles: 30500, scrap: 286, fragments: { hunter: 4, ghost: 4, firewall: 4, crypto: 4, decoy: 4 }, sets: ['overflow', 'zeroTrust', 'coldStart'], odds: [18, 33, 35, 14] },
  },
];
/** Threat level. Levels 2 and 3 of a zone are zones of their own, called `relay1#2` and `relay1#3`. */
export type Level = 1 | 2 | 3;
export const LEVELS: readonly Level[] = [1, 2, 3];
export const levelId = (id: string, level: Level): string => (level === 1 ? baseOf(id) : `${baseOf(id)}#${level}`);
/** The place on the map, whatever the level. */
export const baseOf = (id: string): string => id.split('#')[0]!;
export const levelOf = (id: string): Level => (Number(id.split('#')[1] ?? 1) as Level);

function harder(zone: Zone, level: 2 | 3): Zone {
  const t = THREAT[level - 2]!;
  const { drops } = zone;
  const moved = Math.round(drops.odds[0] * t.rarer);
  const [rare, epic] = [Math.round(moved * t.into[0]), Math.round(moved * t.into[1])];
  return {
    ...zone, id: levelId(zone.id, level), power: Math.round(zone.power * t.power), tough: zone.tough * t.tough,
    drops: {
      ...drops, cycles: Math.round(drops.cycles * t.loot), scrap: Math.round(drops.scrap * t.loot),
      fragments: Object.fromEntries(Object.entries(drops.fragments).map(([f, n]) => [f, Math.ceil(n * t.fragments)])),
      odds: [drops.odds[0] - moved, drops.odds[1] + rare, drops.odds[2] + epic, drops.odds[3] + moved - rare - epic],
    },
  };
}
const byId = new Map(ZONES.flatMap((z) => [z, harder(z, 2), harder(z, 3)]).map((z) => [z.id, z]));
export const hasZone = (id: string): boolean => byId.has(id);
export const zoneOf = (id: string): Zone => byId.get(id) ?? ZONES[0]!;
/** Who comes, in the order they appear. A controller is part of the botnet. */
export const enemiesOf = (zone: Zone): EnemyKind[] => [...new Set(zone.waves.flat().map((g) => g.kind))].filter((k) => k !== 'controller');
