import type { Family, SetId } from '../economy/types';
import type { BattleDef, EnemyKind, WaveGroup } from '../sim/types';
import { OLD_MAIL_RELAY } from './networks';

export type Challenge = 'noCopies' | 'noLocks' | 'noneDown' | 'fourAgents';
/** A place to fight. Adding one needs only another entry here. */
export interface Zone {
  id: string;
  name: string;
  /** Recommended squad power. */
  power: number;
  /** Times the integrity and damage of every enemy. */
  tough: number;
  battle: BattleDef;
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

const w = (at: number, kind: EnemyKind, count: number, gap: number, entry: 'west' | 'east'): WaveGroup => ({ at, kind, count, gap, entry });
const field = (waves: WaveGroup[][]): BattleDef => ({ ...OLD_MAIL_RELAY, waves });

/** Test zones, all on one network. The map replaces them in M3. */
export const ZONES: readonly Zone[] = [
  {
    id: 'relay1', name: 'Old Mail Relay', power: 100, tough: 1, battle: OLD_MAIL_RELAY, challenge: 'noCopies',
    drops: { cycles: 500, scrap: 20, fragments: { hunter: 6 }, sets: ['fork', 'overflow'], odds: [75, 22, 3, 0] },
  },
  {
    id: 'relay2', name: 'Spam Queue', power: 114, tough: 1.45, challenge: 'noneDown',
    battle: field([
      [w(5, 'drone', 12, 0.6, 'west')],
      [w(0, 'drone', 16, 0.5, 'east'), w(2, 'controller', 1, 1, 'east')],
      [w(0, 'worm', 6, 2, 'west'), w(4, 'drone', 10, 0.5, 'west')],
      [w(0, 'drone', 20, 0.4, 'west'), w(2, 'controller', 1, 1, 'west'), w(4, 'drone', 14, 0.5, 'east')],
      [w(0, 'traffic', 6, 2, 'east'), w(1, 'trojan', 3, 4, 'east'), w(4, 'drone', 14, 0.5, 'west')],
      [w(0, 'worm', 7, 1.8, 'east'), w(4, 'ransomware', 1, 1, 'west')],
      [w(0, 'drone', 26, 0.4, 'east'), w(1, 'controller', 2, 5, 'east'), w(6, 'worm', 4, 2, 'west')],
      [w(0, 'drone', 28, 0.4, 'west'), w(2, 'controller', 2, 6, 'west'), w(3, 'drone', 20, 0.5, 'east'), w(8, 'trojan', 3, 3, 'east')],
    ]),
    drops: { cycles: 800, scrap: 25, fragments: { firewall: 6 }, sets: ['overflow', 'packetLoss'], odds: [70, 25, 5, 0] },
  },
  {
    id: 'relay3', name: 'Dead Letters', power: 131, tough: 1.35, challenge: 'noCopies',
    battle: field([
      [w(5, 'worm', 5, 2.5, 'east')],
      [w(0, 'traffic', 6, 2, 'west'), w(3, 'trojan', 2, 5, 'west')],
      [w(0, 'worm', 6, 2, 'east'), w(3, 'worm', 4, 2.5, 'west')],
      [w(0, 'traffic', 6, 2, 'east'), w(1, 'trojan', 3, 4, 'east'), w(4, 'worm', 5, 2, 'west')],
      [w(0, 'ransomware', 2, 5, 'west'), w(3, 'traffic', 5, 2, 'east'), w(4, 'trojan', 2, 4, 'east')],
      [w(0, 'worm', 9, 1.5, 'west'), w(5, 'worm', 6, 1.8, 'east')],
      [w(0, 'traffic', 7, 1.8, 'west'), w(1, 'trojan', 4, 3, 'west'), w(3, 'drone', 18, 0.5, 'east')],
      [w(0, 'worm', 8, 1.6, 'east'), w(2, 'trojan', 4, 3, 'west'), w(3, 'traffic', 6, 2, 'west'), w(8, 'ransomware', 2, 4, 'east')],
    ]),
    drops: { cycles: 1150, scrap: 30, fragments: { ghost: 6 }, sets: ['zeroTrust', 'fork'], odds: [64, 28, 8, 0] },
  },
  {
    id: 'relay4', name: 'Held Attachments', power: 150, tough: 1.6, challenge: 'noLocks',
    battle: field([
      [w(5, 'ransomware', 1, 1, 'west'), w(7, 'drone', 8, 0.6, 'east')],
      [w(0, 'worm', 6, 2, 'east'), w(4, 'ransomware', 1, 1, 'east')],
      [w(0, 'ransomware', 2, 6, 'west'), w(2, 'drone', 16, 0.5, 'west')],
      [w(0, 'traffic', 5, 2, 'east'), w(1, 'trojan', 3, 4, 'east'), w(4, 'ransomware', 1, 1, 'west')],
      [w(0, 'drone', 22, 0.45, 'east'), w(2, 'controller', 1, 1, 'east'), w(4, 'ransomware', 2, 5, 'west')],
      [w(0, 'worm', 8, 1.6, 'west'), w(3, 'ransomware', 2, 5, 'east')],
      [w(0, 'ransomware', 3, 4, 'west'), w(3, 'drone', 20, 0.5, 'east'), w(5, 'controller', 1, 1, 'east')],
      [w(0, 'ransomware', 2, 5, 'east'), w(1, 'ransomware', 2, 5, 'west'), w(3, 'worm', 7, 1.8, 'west'), w(6, 'trojan', 3, 3, 'east')],
    ]),
    drops: { cycles: 1550, scrap: 36, fragments: { crypto: 6 }, sets: ['handshake', 'coldStart'], odds: [57, 31, 11, 1] },
  },
  {
    id: 'relay5', name: 'Bounce Loop', power: 171, tough: 1.8, challenge: 'fourAgents',
    battle: field([
      [w(5, 'worm', 4, 2, 'west'), w(6, 'worm', 4, 2, 'east')],
      [w(0, 'drone', 20, 0.45, 'west'), w(2, 'controller', 1, 1, 'west')],
      [w(0, 'traffic', 6, 2, 'west'), w(1, 'trojan', 3, 4, 'west'), w(3, 'worm', 5, 2, 'east')],
      [w(0, 'drone', 22, 0.45, 'east'), w(2, 'controller', 1, 1, 'east'), w(4, 'ransomware', 2, 4, 'west')],
      [w(0, 'worm', 9, 1.5, 'east'), w(4, 'trojan', 3, 3, 'west'), w(4, 'traffic', 4, 2, 'west')],
      [w(0, 'drone', 24, 0.4, 'west'), w(2, 'controller', 2, 4, 'west'), w(5, 'worm', 5, 2, 'east')],
      [w(0, 'ransomware', 2, 4, 'east'), w(2, 'trojan', 4, 3, 'east'), w(3, 'traffic', 5, 2, 'east'), w(4, 'drone', 16, 0.5, 'west')],
      [w(0, 'worm', 8, 1.6, 'west'), w(1, 'worm', 6, 1.8, 'east'), w(4, 'drone', 26, 0.4, 'east'), w(5, 'controller', 2, 4, 'east'), w(8, 'ransomware', 2, 4, 'west')],
    ]),
    drops: { cycles: 2000, scrap: 43, fragments: { decoy: 6 }, sets: ['packetLoss', 'zeroTrust'], odds: [50, 34, 14, 2] },
  },
  {
    id: 'relay6', name: 'Postmaster', power: 193, tough: 2.05, challenge: 'noneDown',
    battle: field([
      [w(5, 'drone', 14, 0.5, 'east'), w(6, 'controller', 1, 1, 'east')],
      [w(0, 'worm', 7, 1.8, 'west'), w(3, 'ransomware', 1, 1, 'east')],
      [w(0, 'traffic', 6, 2, 'east'), w(1, 'trojan', 4, 3, 'east'), w(3, 'drone', 14, 0.5, 'west')],
      [w(0, 'ransomware', 2, 4, 'west'), w(1, 'worm', 6, 1.8, 'east'), w(4, 'drone', 12, 0.5, 'east')],
      [w(0, 'drone', 26, 0.4, 'west'), w(1, 'controller', 2, 4, 'west'), w(4, 'trojan', 3, 3, 'east'), w(4, 'traffic', 4, 2, 'east')],
      [w(0, 'worm', 10, 1.4, 'east'), w(4, 'ransomware', 2, 4, 'west')],
      [w(0, 'trojan', 4, 3, 'west'), w(0, 'traffic', 6, 2, 'west'), w(3, 'drone', 24, 0.4, 'east'), w(4, 'controller', 2, 4, 'east')],
      [w(0, 'ransomware', 3, 4, 'east'), w(1, 'worm', 9, 1.5, 'west'), w(4, 'drone', 28, 0.4, 'west'), w(5, 'controller', 2, 5, 'west'), w(7, 'trojan', 4, 3, 'east')],
    ]),
    drops: { cycles: 2500, scrap: 50, fragments: { hunter: 3, firewall: 3, crypto: 3 }, sets: ['handshake', 'coldStart', 'fork'], odds: [42, 37, 17, 4] },
  },
];
export const zoneOf = (id: string): Zone => ZONES.find((z) => z.id === id) ?? ZONES[0]!;
