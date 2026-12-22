import type { BattleDef } from '../sim/types';

/** Field units: about 360 wide and 450 tall. The Core is at the bottom. */
export const OLD_MAIL_RELAY: BattleDef = {
  agents: ['lintel', 'tine', 'murmur', 'hasp', 'vesper'],
  network: {
    id: 'oldMailRelay',
    nodes: [
      { id: 'west', x: 50, y: 10, kind: 'entry' },
      { id: 'east', x: 304, y: 0, kind: 'entry' },
      { id: 'c', x: 76, y: 112, kind: 'socket' },
      { id: 'd', x: 192, y: 88, kind: 'relay' },
      { id: 'e', x: 306, y: 134, kind: 'socket' },
      { id: 'f', x: 110, y: 220, kind: 'socket' },
      { id: 'g', x: 238, y: 226, kind: 'socket' },
      { id: 'h', x: 36, y: 318, kind: 'socket' },
      { id: 'i', x: 180, y: 326, kind: 'socket' },
      { id: 'j', x: 322, y: 322, kind: 'socket' },
      { id: 'core', x: 180, y: 436, kind: 'core' },
    ],
    cables: [
      ['west', 'c'], ['east', 'd'], ['east', 'e'], ['c', 'd'], ['c', 'f'], ['d', 'g'], ['e', 'g'], ['e', 'j'],
      ['f', 'h'], ['f', 'i'], ['g', 'i'], ['g', 'j'], ['h', 'core'], ['i', 'core'], ['j', 'core'],
    ],
  },
  waves: [
    [{ at: 0, kind: 'worm', count: 4, gap: 3, entry: 'west' }],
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
