import type { AgentId, EnemyKind, VariantId } from '../sim/types';

export const VOID = '#03070b';
export const MINE = '#d3e9f7';
export const QUIET = '#8ba3b3';
export const THREAT = '#ff4f5e';
export const FAMILY: Record<AgentId, string> = { lintel: '#ffb454', tine: '#dbe96a', murmur: '#b9a2ff', hasp: '#58d6bd', vesper: '#6fa8ff', cinder: '#ffb454', sleet: '#dbe96a', rime: '#58d6bd', moth: '#6fa8ff', foil: '#b9a2ff', eddy: '#b9a2ff', splice: '#58d6bd', bollard: '#ffb454', plumb: '#dbe96a', wick: '#6fa8ff' };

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
  // The fire grows: sparks, a stand, more flames, a ring of heat.
  cinder: (_, line) => [
    `<path d="M-18 -8V-13M18 -8V-13" ${line(2.2)}/>`,
    `<path d="M-10 22H10" ${line(2.5)}/>`,
    `<path d="M-18 -18V-21M18 -18V-21M0 -23V-26" ${line(2.4)}/>`,
    `<path d="M-23 4V14L-15 22M23 4V14L15 22" ${line(2.2)}/>`,
  ],
  // It rains harder.
  sleet: (_, line) => [
    `<path d="M22 -6L18 5" ${line(2.4)}/>`,
    `<path d="M-22 6L-18 -5" ${line(2.4)}/>`,
    `<path d="M-15 24H-5M3 24H13" ${line(2.2)}/>`,
    `<path d="M-20 -23H20" ${line(2.6)}/>`,
  ],
  // The crystal grows from its tips.
  rime: (_, line) => [
    `<circle cx="0" cy="0" r="8.5" ${line(1.8)}/>`,
    `<path d="M-5 -23L0 -26L5 -23M-5 23L0 26L5 23" ${line(2.2)}/>`,
    `<path d="M17 -16L23 -13V-7M-17 -16L-23 -13V-7M17 16L23 13V7M-17 16L-23 13V7" ${line(2.2)}/>`,
    `<path d="M-11 0H-19M11 0H19" ${line(2.6)}/>`,
  ],
  // Eyes on the wings, longer feelers, a tail, dust.
  moth: (fill, line) => [
    `<circle cx="-11" cy="-5" r="2.6" fill="${VOID}"/><circle cx="11" cy="-5" r="2.6" fill="${VOID}"/>`,
    `<path d="M-7 -21L-12 -24M7 -21L12 -24" ${line(2)}/>`,
    `<path d="M-4 19L-7 25M4 19L7 25" ${line(2.2)}/>`,
    `<path d="M-24 -14V-8M24 -14V-8" ${line(2.2)}/><circle cx="-18" cy="17" r="1.8" ${fill}/><circle cx="18" cy="17" r="1.8" ${fill}/>`,
  ],
  // More folds, and one more empty copy.
  foil: (_, line) => [
    `<path d="M-14 -4H8" stroke="${VOID}" stroke-width="2"/>`,
    `<path d="M10 -22L24 -4L14 14" ${line(2)}/>`,
    `<path d="M-20 -14L-14 -21M-20 9L-12 19" ${line(2.2)}/>`,
    `<path d="M-4 -26V-22M-4 21V26" ${line(3)}/><path d="M18 -20L23 -14" ${line(2.2)}/>`,
  ],
  // It draws in more from around it.
  eddy: (fill, line) => [
    `<path d="M20 6A20 20 0 0 1 8 20" ${line(2.2)}/>`,
    `<path d="M21 -5A22 22 0 0 0 10 -19" ${line(2.2)}/>`,
    `<circle cx="21" cy="-18" r="2.4" ${fill}/><circle cx="-19" cy="17" r="2.4" ${fill}/>`,
    `<path d="M-23 4A23 23 0 0 1 -14 -19M-10 23H6" ${line(2.2)}/>`,
  ],
  // The joint gets more windings, then loose ends that found their place.
  splice: (fill, line) => [
    `<path d="M-9 -17V-13M9 -17V-13M-9 17V13M9 17V13" ${line(2.4)}/>`,
    `<path d="M0 -19V-13M0 13V19" ${line(2.4)}/>`,
    `<circle cx="-22" cy="-9" r="2.6" ${fill}/><circle cx="22" cy="9" r="2.6" ${fill}/><circle cx="-22" cy="9" r="2.6" ${fill}/><circle cx="22" cy="-9" r="2.6" ${fill}/>`,
    `<path d="M-14 -23H14M-14 23H14" ${line(2.2)}/>`,
  ],
  // A second weight, marks on the string, a scale behind it.
  plumb: (fill, line) => [
    `<path d="M-6 -1H6" stroke="${VOID}" stroke-width="2.2"/>`,
    `<path d="M-14 -22V-17M14 -22V-17" ${line(2.4)}/>`,
    `<circle cx="-15" cy="-12" r="2.6" ${fill}/><circle cx="15" cy="-12" r="2.6" ${fill}/>`,
    `<path d="M-19 2V20M19 2V20M-19 11H-15M19 11H15M-19 20H-15M19 20H15" ${line(2)}/>`,
  ],
  // More light around the lantern.
  wick: (_, line) => [
    `<path d="M-16 4H-20M16 4H20" ${line(2.4)}/>`,
    `<path d="M-15 -6L-19 -9M15 -6L19 -9" ${line(2.4)}/>`,
    `<path d="M-15 13L-19 16M15 13L19 16" ${line(2.4)}/>`,
    `<path d="M-13 -17L-16 -21M13 -17L16 -21M0 -22V-26" ${line(2.4)}/>`,
  ],
  // More rope around the post, then a ring on either side.
  bollard: (_, line) => [
    `<path d="M-13 -5H13" ${line(2.4)}/>`,
    `<path d="M-13 1H13" ${line(2.4)}/>`,
    `<path d="M-13 -23H13" ${line(2.6)}/>`,
    `<path d="M-15 -4A5 5 0 1 0 -15 5M15 -4A5 5 0 1 1 15 5" ${line(2.4)}/><path d="M-22 23H22" ${line(2.2)}/>`,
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
  kiln: (fill, line) => `<path d="M-15 19V-4A15 15 0 0 1 15 -4V19Z" ${line(4)}/><path d="M-6 17Q-10 6 0 -6Q10 6 6 17Z" ${fill}/>`,
  smoke: (fill, line) => `<path d="M-15 19H15V13H-15Z" ${fill}/><path d="M-9 9Q-16 2 -9 -5T-9 -19M0 9Q-7 2 0 -5T0 -19M9 9Q2 2 9 -5T9 -19" ${line(3.4)}/>`,
  squall: (fill, line) => `<path d="M-19 -9H8A6 6 0 1 0 3 -16M-19 1H13A6 6 0 1 1 8 8" ${line(3.6)}/><path d="M-14 8L-10 8L-13 19L-17 19ZM-4 9L0 9L-3 20L-7 20Z" ${fill}/>`,
  icicle: (fill) => `<path d="M-17 -19H17V-12H10L0 21L-10 -12H-17Z" ${fill}/>`,
  glaze: (_, line) => `<path d="M-20 13L-8 -13H20L8 13Z" ${line(3.6)}/><path d="M-6 5L1 -6M4 5L11 -6" ${line(3)}/>`,
  shatter: (fill) => `<path d="M-2 -20L4 -4L-7 -1L-3 20L-18 6L-15 -11Z" ${fill}/><path d="M6 -18L18 -7L9 -3ZM10 2L18 0L13 16L1 19Z" ${fill}/>`,
  beacon: (fill, line) => `<path d="M-5 -6H5L9 20H-9Z" ${fill}/><circle cx="0" cy="-13" r="4.5" ${fill}/><path d="M-9 -13L-20 -18M-9 -10L-20 -6M9 -13L20 -18M9 -10L20 -6" ${line(3)}/>`,
  siphon: (fill, line) => `<path d="M-17 -19H17L4 -2V8H-4V-2Z" ${fill}/><circle cx="0" cy="16" r="3.5" ${line(2.6)}/>`,
  troupe: (fill) => `<path d="M0 -20L8 -6L0 8L-8 -6ZM-14 -4L-7 8L-14 20L-21 8ZM14 -4L21 8L14 20L7 8Z" ${fill}/>`,
  dummy: (fill) => `<circle cx="0" cy="-13" r="6.5" ${fill}/><path d="M-15 -4H15L8 8H2.5V15H10V20H-10V15H-2.5V8H-8Z" ${fill}/>`,
  gyre: (fill, line) => `<circle cx="0" cy="0" r="18" ${line(3)}/><path d="M0 -4L-5 -13H5ZM0 4L-5 13H5ZM-4 0L-13 -5V5ZM4 0L13 -5V5Z" ${fill}/>`,
  backwash: (fill, line) => `<path d="M-18 17H4A13 13 0 1 0 -7 -7" ${line(4.5)}/><path d="M-17 -8L-3 -16L-3 1Z" ${fill}/>`,
  patch: (fill, line) => `<path d="M-12 -12H12V12H-12Z" ${fill}/><path d="M-6 0H6M0 -6V6" stroke="${VOID}" stroke-width="3.5"/><path d="M-19 -8H-15M-19 0H-15M-19 8H-15M19 -8H15M19 0H15M19 8H15M-8 -19V-15M0 -19V-15M8 -19V-15M-8 19V15M0 19V15M8 19V15" ${line(2.6)}/>`,
  jumper: (fill, line) => `<path d="M-13 -6V4A13 13 0 0 0 13 4V-6" ${line(4)}/><path d="M-19 -5H-7V-13H-9V-20H-12V-13H-14V-20H-17V-13H-19ZM19 -5H7V-13H9V-20H12V-13H14V-20H17V-13H19Z" ${fill}/>`,
  pendulum: (fill, line) => `<path d="M-9 -20H9M0 -20L10 7" ${line(3.2)}/><circle cx="13" cy="13" r="7.5" ${fill}/><path d="M-18 6A24 24 0 0 0 0 17" ${line(2.6)}/>`,
  level: (fill, line) => `<path d="M-21 -8H21V8H-21Z" ${line(3.4)}/><circle cx="0" cy="0" r="4.6" ${fill}/><path d="M-10 -8V8M10 -8V8M-21 16H21" ${line(2.4)}/>`,
  flash: (fill) => `<path d="M0 -22L4 -8L15 -15L9 -4L22 0L9 4L15 15L4 8L0 22L-4 8L-15 15L-9 4L-22 0L-9 -4L-15 -15L-4 -8Z" ${fill}/>`,
  candle: (fill, line) => `<path d="M-6 -4H6V17H-6Z" ${fill}/><path d="M0 -22C5 -15 5 -10 0 -8C-5 -10 -5 -15 0 -22Z" ${fill}/><path d="M-14 19H14" ${line(3.4)}/>`,
  capstan: (fill, line) => `<circle cx="0" cy="0" r="13" ${line(4)}/><circle cx="0" cy="0" r="5" ${fill}/><path d="M0 -21V21M-18.2 -10.5L18.2 10.5M-18.2 10.5L18.2 -10.5" ${line(3)}/>`,
  mooring: (fill, line) => `<circle cx="0" cy="-14" r="5" ${line(3)}/><path d="M0 -9V17M-9 -4H9" ${line(4)}/><path d="M-16 5A16 15 0 0 0 16 5" ${line(4)}/><path d="M-21 8L-16 -2L-10 7ZM21 8L16 -2L10 7Z" ${fill}/>`,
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
    cinder: `<path d="M-19 5H19L12 19H-12Z" ${fill}/><path d="M-12 2Q-17 -5 -9 -13Q-8 -5 -4 -7Q-5 -14 1 -21Q3 -13 7 -10Q10 -12 10 -15Q17 -6 12 2Z" ${fill}/>`,
    sleet: `<path d="M-13 -19H-6L-13 2H-20ZM2 -11H9L-1 18H-8ZM14 -19H20L14 0H8ZM15 6H20L16 19H11Z" ${fill}/>`,
    rime: `<path d="M0 -20V20M-17.3 -10L17.3 10M-17.3 10L17.3 -10" ${line(4.5)}/><path d="M-6 -17L0 -11L6 -17M-6 17L0 11L6 17" ${line(2.8)}/>`,
    moth: `<path d="M-3 -9L-20 -17L-17 4L-10 5L-13 15L-3 9ZM3 -9L20 -17L17 4L10 5L13 15L3 9Z" ${fill}/><path d="M0 -12V16" ${line(3.4)}/><path d="M-1 -13L-7 -21M1 -13L7 -21" ${line(2)}/>`,
    foil: `<path d="M-4 -20L9 -4L-4 19L-17 -4Z" ${fill}/><path d="M5 -20L18 -4L5 19" ${line(3)}/>`,
    eddy: `<path d="M1 1A4 4 0 0 1 -6 3A9 9 0 0 1 6 -7A12 12 0 0 1 9 11A16 16 0 0 1 -17 1A17 17 0 0 1 -4 -18" ${line(4.2)}/>`,
    splice: `<path d="M-20 -9H-9L9 9H20M-20 9H-9L9 -9H20" ${line(4.6)}/><path d="M-4 -11H4V11H-4Z" ${fill}/>`,
    plumb: `<path d="M-11 -21H11M0 -21V-9" ${line(3.2)}/><path d="M-9 -10H9L7 5L0 22L-7 5Z" ${fill}/>`,
    wick: `<path d="M-9 -9H9V14H-9Z" ${line(3.2)}/><path d="M0 -6C5 1 5 8 0 10C-5 8 -5 1 0 -6Z" ${fill}/><path d="M-12 18H12M-6 -13A6 6 0 0 1 6 -13" ${line(3)}/>`,
    bollard: `<path d="M-14 -19H14V-9H9V11H18V19H-18V11H-9V-9H-14Z" ${fill}/>`,
  }[id];
  return base + GROWN[id](fill, line).slice(0, rank - 1).join('');
}

/** The look a Spoofer wears: right, except for one thin cut. */
export const maskShape = (kind: EnemyKind): string => `${enemyShape(kind)}<path d="M-7 13L6 -13" fill="none" stroke="${VOID}" stroke-width="2.6"/>`;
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
    rootkit: `<path d="M-11 -8H11M-11 0H11M-11 8H11" ${hollow} stroke-width="3.5"/><path d="M-5 -13V13" ${hollow} stroke-width="3.5"/><circle cx="6" cy="0" r="3.5" ${fill}/>`,
    spoofer: `<path d="M-12 -9Q0 -14 12 -9V0Q11 9 0 13Q-11 9 -12 0Z" ${fill}/><path d="M-8 -3L-2 -1M8 -5L2 -1" fill="none" stroke="${VOID}" stroke-width="3"/><path d="M3 13L-1 5L2 2" fill="none" stroke="${VOID}" stroke-width="2"/>`,
    likeness: `<path d="M0 -18L16 -9V9L0 18L-16 9V-9Z" ${hollow} stroke-width="3"/>`,
    host: `<path d="M-15 18V-8A15 12 0 0 1 15 -8V18Z" ${hollow} stroke-width="3"/><path d="M-15 18V-8L-1 -2V24Z" ${fill}/><circle cx="-5" cy="10" r="1.8" fill="${VOID}"/>`,
    traffic: `<circle cx="0" cy="0" r="5.5" fill="${VOID}" stroke="${QUIET}" stroke-width="2"/>`,
  }[kind];
}
export const svg = (inner: string, box = 40): string => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-box / 2} ${-box / 2} ${box} ${box}">${inner}</svg>`;
