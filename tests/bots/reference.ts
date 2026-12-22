import { NETWORKS } from '../../src/content/networks';
import type { BattleDef } from '../../src/sim/types';

/** The battle of M1, with all five agents. Tests compare against it, so it never changes. */
export const OLD_MAIL_RELAY: BattleDef = {
  agents: ['lintel', 'tine', 'murmur', 'hasp', 'vesper'],
  network: NETWORKS.oldMailRelay,
  waves: [
    [{ at: 5, kind: 'worm', count: 4, gap: 3, entry: 'west' }],
    [
      { at: 0, kind: 'worm', count: 4, gap: 2.5, entry: 'east' },
      { at: 6, kind: 'worm', count: 3, gap: 2.5, entry: 'west' },
    ],
    [
      { at: 0, kind: 'drone', count: 22, gap: 0.45, entry: 'east' },
      { at: 3, kind: 'controller', count: 1, gap: 1, entry: 'east' },
    ],
    [
      { at: 0, kind: 'worm', count: 6, gap: 2, entry: 'west' },
      { at: 5, kind: 'drone', count: 18, gap: 0.45, entry: 'east' },
      { at: 8, kind: 'controller', count: 1, gap: 1, entry: 'east' },
    ],
    [
      { at: 0, kind: 'traffic', count: 7, gap: 2.4, entry: 'west' },
      { at: 1.2, kind: 'trojan', count: 3, gap: 4.8, entry: 'west' },
      { at: 2, kind: 'traffic', count: 5, gap: 2.4, entry: 'east' },
      { at: 5.6, kind: 'trojan', count: 2, gap: 4.8, entry: 'east' },
    ],
    [
      { at: 0, kind: 'ransomware', count: 2, gap: 6, entry: 'east' },
      { at: 2, kind: 'worm', count: 6, gap: 1.8, entry: 'west' },
      { at: 5, kind: 'ransomware', count: 1, gap: 1, entry: 'west' },
    ],
    [
      { at: 0, kind: 'drone', count: 26, gap: 0.4, entry: 'west' },
      { at: 2, kind: 'controller', count: 1, gap: 1, entry: 'west' },
      { at: 3, kind: 'traffic', count: 5, gap: 2.4, entry: 'east' },
      { at: 4.2, kind: 'trojan', count: 3, gap: 4.8, entry: 'east' },
    ],
    [
      { at: 0, kind: 'worm', count: 7, gap: 1.8, entry: 'west' },
      { at: 1, kind: 'ransomware', count: 2, gap: 5, entry: 'east' },
      { at: 4, kind: 'drone', count: 28, gap: 0.4, entry: 'east' },
      { at: 6, kind: 'controller', count: 2, gap: 5, entry: 'east' },
      { at: 5, kind: 'traffic', count: 4, gap: 3, entry: 'west' },
      { at: 6.5, kind: 'trojan', count: 3, gap: 4, entry: 'west' },
    ],
  ],
};
