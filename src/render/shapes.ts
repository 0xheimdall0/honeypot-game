import type { AgentId, EnemyKind, VariantId } from '../sim/types';

export const VOID = '#03070b';
export const MINE = '#d3e9f7';
export const QUIET = '#8ba3b3';
export const THREAT = '#ff4f5e';
export const FAMILY: Record<AgentId, string> = { lintel: '#ffb454', tine: '#dbe96a', murmur: '#b9a2ff', hasp: '#58d6bd', vesper: '#6fa8ff' };

/** What each rank adds to an agent. The first entry is rank 2. */
const GROWN: Record<AgentId, (fill: string, line: (w: number) => string) => [string, string, string, string]> = {
  // One more doorway inside the last, then the stopped code resting on the beam, then a floor.
  lintel: (fill, line) => [
    `<path d="M-4.5 18V-5H4.5V18" ${line(1.8)}/>`,
    `<path d="M-14 -21H-7M-3 -21H2M6 -21H14" ${line(1.8)}/>`,
    `<path d="M-22 21H22" ${line(2.5)}/>`,
    `<path d="M-22 -18V-24H-16M22 -18V-24H16" ${line(2.2)}/><path d="M0 -8L6.5 4L0 16L-6.5 4Z" ${fill}/>`,
  ],
  // More tines, then a barb at the foot, then a point that has come loose.
  tine: (fill, line) => [
    `<path d="M-20 -2L-17 8L-12 13" ${line(2.2)}/><path d="M20 -2L17 8L12 13" ${line(2.2)}/>`,
    `<path d="M-7 21L0 25L7 21" ${line(2.2)}/>`,
    `<path d="M-8 -17L-6 -9M8 -17L6 -9" ${line(2.2)}/>`,
    `<path d="M0 -29L3.5 -23L0 -20L-3.5 -23Z" ${fill}/><path d="M-20 -9V-14M20 -9V-14" ${line(2.2)}/>`,
  ],
  // The hollow copies fill up and multiply, until it is hard to say which one is real.
  murmur: (fill, line) => [
    `<circle cx="-10" cy="9" r="3" ${fill}/>`,
    `<circle cx="10" cy="9" r="3" ${fill}/>`,
    `<circle cx="0" cy="21" r="3.5" ${line(2)}/><circle cx="-18" cy="-6" r="3.5" ${line(2)}/><circle cx="18" cy="-6" r="3.5" ${line(2)}/>`,
    `<path d="M-14 -16A16 16 0 0 1 14 -16" ${line(2.2)}/>`,
  ],
  // The lock closes: teeth, then a ring, then bolts.
  hasp: (_, line) => [
    `<path d="M11 -17H17V-11M-11 17H-17V11" ${line(2.5)}/>`,
    `<rect x="-6.5" y="-6.5" width="13" height="13" ${line(1.6)}/>`,
    `<path d="M-22 -8V-22H-8M22 8V22H8" ${line(2)}/>`,
    `<path d="M0 -26V-20M0 20V26M-26 0H-20M20 0H26" ${line(3)}/>`,
  ],
  // More of the night: a longer reading, a star, a second moon.
  vesper: (fill, line) => [
    `<path d="M2 -13H8M2 13H8" ${line(2.2)}/>`,
    `<path d="M16 -14L18 -10L22 -8L18 -6L16 -2L14 -6L10 -8L14 -10Z" ${fill}/>`,
    `<path d="M-2 -24A24 24 0 0 0 -2 24" ${line(1.8)}/>`,
    `<path d="M18 0H24M12 7H20" ${line(2.2)}/><circle cx="16" cy="15" r="2" ${fill}/>`,
  ],
};

/** The other sides. Each has its own outline, in the color of its family. */
const SIDES: Record<VariantId, (fill: string, line: (w: number) => string) => string> = {
  rake: (fill) => `<path d="M-20 -12H-15V1H-10V-16H-5V1H5V-16H10V1H15V-12H20V7H3V20H-3V7H-20Z" ${fill}/>`,
  spire: (fill, line) => `<path d="M0 -21L6 12H-6Z" ${fill}/><path d="M-15 18H15" ${line(4)}/><path d="M-13 10L-9 0M13 10L9 0" ${line(2.5)}/>`,
  sluice: (fill, line) => `<path d="M-20 -18H-14V18H-20ZM14 -18H20V18H14Z" ${fill}/><path d="M-11 -10Q-5.5 -16 0 -10T11 -10M-11 1Q-5.5 -5 0 1T11 1M-11 12Q-5.5 6 0 12T11 12" ${line(3)}/>`,
  recoil: (fill, line) => `<path d="M-19 12H19V19H-19Z" ${fill}/><path d="M-13 6L0 -6L13 6M-13 -5L0 -17L13 -5" ${line(4.5)}/>`,
  vigil: (fill, line) => `<circle cx="0" cy="0" r="16" ${line(3)}/><path d="M4 -9A9 9 0 1 0 4 9A12 12 0 0 1 4 -9Z" ${fill}/><path d="M0 -21V-16M0 16V21M-21 0H-16M16 0H21" ${line(3)}/>`,
  needle: (fill, line) => `<path d="M-8 -16A16 16 0 1 0 -8 16A20 20 0 0 1 -8 -16Z" ${fill}/><path d="M-11 0H14" ${line(2.5)}/><path d="M21 0L13 -5V5Z" ${fill}/>`,
  chorus: (fill, line) => `<circle cx="-9" cy="-3" r="9" ${fill}/><circle cx="9" cy="-3" r="9" ${line(3)}/><path d="M-17 13Q0 23 17 13" ${line(3)}/>`,
  static: (fill, line) => `<path d="M-16 -8A18 18 0 0 1 8 -16M16 8A18 18 0 0 1 -8 16" ${line(3)}/><path d="M4 -13L-9 3H-1L-4 13L9 -3H1Z" ${fill}/>`,
  skeleton: (fill, line) => `<circle cx="0" cy="-10" r="8" ${line(4.5)}/><path d="M-2.5 -2H2.5V20H-2.5ZM2.5 8H10V12H2.5ZM2.5 15H8V19H2.5Z" ${fill}/>`,
  bulwark: (fill, line) => `<path d="M0 -19L17 -12V4L0 19L-17 4V-12Z" ${line(4)}/><path d="M-5 -6H5V3L0 8L-5 3Z" ${fill}/>`,
};
/** Ranks of a variant: a mark at each corner, so its outline stays its own. */
const CORNERS = ['M-23 -18V-23H-18', 'M23 -18V-23H18', 'M-23 18V23H-18', 'M23 18V23H18'];

/** Agent silhouettes in a 40 x 40 box around 0,0. Higher ranks add to it and reach a little outside. */
export function agentShape(id: AgentId, rank = 1, variant?: VariantId): string {
  const c = FAMILY[id];
  const fill = `fill="${c}"`;
  const line = (w: number): string => `fill="none" stroke="${c}" stroke-width="${w}"`;
  if (variant) return SIDES[variant](fill, line) + CORNERS.slice(0, rank - 1).map((d) => `<path d="${d}" ${line(2.2)}/>`).join('');
  const base = {
    lintel: `<path d="M-19 -18H19V-9H15V18H7V-9H-7V18H-15V-9H-19Z" ${fill}/><path d="M0 -3L4 4L0 11L-4 4Z" ${fill}/>`,
    tine: `<path d="M0 -20L4 -6L3 20H-3L-4 -6Z" ${fill}/><path d="M-14 -8L-10 2L-3 9V14L-13 6Z" ${fill}/><path d="M14 -8L10 2L3 9V14L13 6Z" ${fill}/>`,
    murmur: `<circle cx="0" cy="-8" r="9.5" ${fill}/><circle cx="-10" cy="9" r="8" ${line(3)}/><circle cx="10" cy="9" r="8" ${line(3)}/>`,
    hasp: `<path d="M6 -17H-17V6H-9V-9H6Z" ${fill}/><path d="M-6 17H17V-6H9V9H-6Z" ${fill}/><rect x="-3.5" y="-3.5" width="7" height="7" ${fill}/>`,
    vesper: `<path d="M4 -19A19 19 0 1 0 4 19A23 23 0 0 1 4 -19Z" ${fill}/><path d="M2 -7H12" ${line(3)}/><path d="M2 0H18" ${line(3)}/><path d="M2 7H12" ${line(3)}/>`,
  }[id];
  return base + GROWN[id](fill, line).slice(0, rank - 1).join('');
}

/** Enemy shapes around 0,0. A hidden Trojan is drawn as traffic. */
export function enemyShape(kind: EnemyKind): string {
  const fill = `fill="${THREAT}"`;
  const hollow = `fill="${VOID}" stroke="${THREAT}"`;
  return {
    worm: `<circle cx="8" cy="-1" r="5.5" ${fill}/><circle cx="0" cy="2" r="4.5" ${fill}/><circle cx="-7" cy="-1" r="3.5" ${fill}/><circle cx="-13" cy="2" r="2.5" ${fill}/>`,
    drone: `<path d="M0 -4.5L4.5 4H-4.5Z" ${fill}/>`,
    controller: `<path d="M0 -14L14 10H-14Z" ${hollow} stroke-width="2.5"/><circle cx="0" cy="2" r="3.5" ${fill}/>`,
    trojan: `<path d="M0 -11L10 -5.5V5.5L0 11L-10 5.5V-5.5Z" ${fill}/><circle cx="0" cy="0" r="4.5" fill="${VOID}"/>`,
    ransomware: `<rect x="-9" y="-9" width="18" height="18" ${hollow} stroke-width="3"/><path d="M-4 0H4" fill="none" stroke="${THREAT}" stroke-width="3"/>`,
    spyware: `<path d="M-13 0Q0 -13 13 0Q0 13 -13 0Z" ${hollow} stroke-width="2.5"/><circle cx="0" cy="0" r="4" ${fill}/>`,
    bomb: `<circle cx="0" cy="1" r="9" ${fill}/><path d="M0 -8V-13H5" fill="none" stroke="${THREAT}" stroke-width="2.5"/><path d="M-4 1H4M0 -3V5" fill="none" stroke="${VOID}" stroke-width="2.5"/>`,
    collector: `<path d="M-17 -10L-7 -17H7L17 -10V10L7 17H-7L-17 10Z" ${hollow} stroke-width="3"/><path d="M-9 -3H9L5 7H-5Z" ${fill}/>`,
    traffic: `<circle cx="0" cy="0" r="5.5" fill="${VOID}" stroke="${QUIET}" stroke-width="2"/>`,
  }[kind];
}
export const svg = (inner: string, box = 40): string => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-box / 2} ${-box / 2} ${box} ${box}">${inner}</svg>`;
