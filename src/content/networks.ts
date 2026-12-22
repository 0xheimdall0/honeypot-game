import type { NetworkDef } from '../sim/types';

/** Field units: about 360 wide and 450 tall. The Core is at the bottom. Sockets stay at least 60 apart, for the finger. */
export const NETWORKS = {
  oldMailRelay: {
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
  /** One way in, which opens into a ring. */
  deadLetters: {
    id: 'deadLetters',
    nodes: [
      { id: 'in', x: 180, y: 2, kind: 'entry' },
      { id: 'a', x: 92, y: 74, kind: 'socket' },
      { id: 'b', x: 268, y: 74, kind: 'socket' },
      { id: 'r', x: 180, y: 128, kind: 'relay' },
      { id: 'c', x: 48, y: 204, kind: 'socket' },
      { id: 'd', x: 180, y: 222, kind: 'socket' },
      { id: 'e', x: 312, y: 204, kind: 'socket' },
      { id: 'f', x: 98, y: 326, kind: 'socket' },
      { id: 'g', x: 262, y: 326, kind: 'socket' },
      { id: 'core', x: 180, y: 436, kind: 'core' },
    ],
    cables: [['in', 'a'], ['in', 'b'], ['a', 'r'], ['b', 'r'], ['a', 'c'], ['b', 'e'], ['r', 'd'], ['c', 'f'], ['d', 'f'], ['d', 'g'], ['e', 'g'], ['f', 'core'], ['g', 'core']],
  },
  /** Two doors on the sides. Everything crosses in the middle. */
  bounceLoop: {
    id: 'bounceLoop',
    nodes: [
      { id: 'west', x: 6, y: 56, kind: 'entry' },
      { id: 'east', x: 354, y: 56, kind: 'entry' },
      { id: 'a', x: 98, y: 48, kind: 'socket' },
      { id: 'b', x: 262, y: 48, kind: 'socket' },
      { id: 'r', x: 180, y: 116, kind: 'relay' },
      { id: 'd', x: 52, y: 178, kind: 'socket' },
      { id: 'e', x: 308, y: 178, kind: 'socket' },
      { id: 'f', x: 180, y: 218, kind: 'socket' },
      { id: 'g', x: 88, y: 320, kind: 'socket' },
      { id: 'h', x: 272, y: 320, kind: 'socket' },
      { id: 'core', x: 180, y: 436, kind: 'core' },
    ],
    cables: [['west', 'a'], ['west', 'd'], ['east', 'b'], ['east', 'e'], ['a', 'r'], ['b', 'r'], ['r', 'f'], ['d', 'f'], ['e', 'f'], ['d', 'g'], ['e', 'h'], ['f', 'g'], ['f', 'h'], ['g', 'core'], ['h', 'core']],
  },
  /** One door in the corner, long aisles, and a short cut on the left. */
  loadingDock: {
    id: 'loadingDock',
    nodes: [
      { id: 'in', x: 36, y: 4, kind: 'entry' },
      { id: 'a', x: 156, y: 36, kind: 'socket' },
      { id: 'b', x: 304, y: 48, kind: 'socket' },
      { id: 'c', x: 322, y: 164, kind: 'socket' },
      { id: 'd', x: 196, y: 140, kind: 'socket' },
      { id: 'e', x: 52, y: 142, kind: 'socket' },
      { id: 'f', x: 60, y: 276, kind: 'socket' },
      { id: 'g', x: 188, y: 270, kind: 'socket' },
      { id: 'h', x: 312, y: 298, kind: 'socket' },
      { id: 'core', x: 180, y: 436, kind: 'core' },
    ],
    cables: [['in', 'a'], ['in', 'e'], ['a', 'b'], ['a', 'd'], ['b', 'c'], ['e', 'd'], ['e', 'f'], ['d', 'g'], ['c', 'h'], ['f', 'g'], ['g', 'h'], ['g', 'core'], ['h', 'core']],
  },
  /** The same twice, and a narrow passage between the halves. */
  mirrorHall: {
    id: 'mirrorHall',
    nodes: [
      { id: 'west', x: 68, y: 0, kind: 'entry' },
      { id: 'east', x: 292, y: 0, kind: 'entry' },
      { id: 'a', x: 68, y: 96, kind: 'socket' },
      { id: 'b', x: 292, y: 96, kind: 'socket' },
      { id: 'm', x: 180, y: 118, kind: 'relay' },
      { id: 'c', x: 60, y: 218, kind: 'socket' },
      { id: 'd', x: 300, y: 218, kind: 'socket' },
      { id: 'n', x: 180, y: 232, kind: 'socket' },
      { id: 'e', x: 104, y: 328, kind: 'socket' },
      { id: 'f', x: 256, y: 328, kind: 'socket' },
      { id: 'core', x: 180, y: 436, kind: 'core' },
    ],
    cables: [['west', 'a'], ['east', 'b'], ['a', 'm'], ['b', 'm'], ['a', 'c'], ['b', 'd'], ['m', 'n'], ['c', 'e'], ['d', 'f'], ['n', 'e'], ['n', 'f'], ['e', 'core'], ['f', 'core']],
  },
  /** Three doors around one hall. */
  collection: {
    id: 'collection',
    nodes: [
      { id: 'top', x: 180, y: -2, kind: 'entry' },
      { id: 'west', x: 2, y: 104, kind: 'entry' },
      { id: 'east', x: 358, y: 104, kind: 'entry' },
      { id: 'a', x: 180, y: 86, kind: 'socket' },
      { id: 'b', x: 88, y: 146, kind: 'socket' },
      { id: 'c', x: 272, y: 146, kind: 'socket' },
      { id: 'd', x: 180, y: 206, kind: 'socket' },
      { id: 'e', x: 60, y: 276, kind: 'socket' },
      { id: 'f', x: 300, y: 276, kind: 'socket' },
      { id: 'g', x: 180, y: 318, kind: 'socket' },
      { id: 'core', x: 180, y: 436, kind: 'core' },
    ],
    cables: [['top', 'a'], ['west', 'b'], ['east', 'c'], ['a', 'b'], ['a', 'c'], ['a', 'd'], ['b', 'd'], ['c', 'd'], ['b', 'e'], ['c', 'f'], ['d', 'g'], ['e', 'g'], ['f', 'g'], ['e', 'core'], ['f', 'core'], ['g', 'core']],
  },
} satisfies Record<string, NetworkDef>;
export type NetworkId = keyof typeof NETWORKS;
