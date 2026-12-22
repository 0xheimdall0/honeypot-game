import type { AgentId, EnemyKind } from '../sim/types';

export const VOID = '#03070b';
export const MINE = '#d3e9f7';
export const QUIET = '#8ba3b3';
export const THREAT = '#ff4f5e';
export const FAMILY: Record<AgentId, string> = { lintel: '#ffb454', tine: '#dbe96a', murmur: '#b9a2ff', hasp: '#58d6bd', vesper: '#6fa8ff' };

/** Agent silhouettes in a 40 x 40 box around 0,0. Used for both the field and the buttons. */
export function agentShape(id: AgentId): string {
  const c = FAMILY[id];
  const fill = `fill="${c}"`;
  const line = (w: number): string => `fill="none" stroke="${c}" stroke-width="${w}"`;
  return {
    lintel: `<path d="M-19 -18H19V-9H15V18H7V-9H-7V18H-15V-9H-19Z" ${fill}/><path d="M0 -3L4 4L0 11L-4 4Z" ${fill}/>`,
    tine: `<path d="M0 -20L4 -6L3 20H-3L-4 -6Z" ${fill}/><path d="M-14 -8L-10 2L-3 9V14L-13 6Z" ${fill}/><path d="M14 -8L10 2L3 9V14L13 6Z" ${fill}/>`,
    murmur: `<circle cx="0" cy="-8" r="9.5" ${fill}/><circle cx="-10" cy="9" r="8" ${line(3)}/><circle cx="10" cy="9" r="8" ${line(3)}/>`,
    hasp: `<path d="M6 -17H-17V6H-9V-9H6Z" ${fill}/><path d="M-6 17H17V-6H9V9H-6Z" ${fill}/><rect x="-3.5" y="-3.5" width="7" height="7" ${fill}/>`,
    vesper: `<path d="M4 -19A19 19 0 1 0 4 19A23 23 0 0 1 4 -19Z" ${fill}/><path d="M2 -7H12" ${line(3)}/><path d="M2 0H18" ${line(3)}/><path d="M2 7H12" ${line(3)}/>`,
  }[id];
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
    traffic: `<circle cx="0" cy="0" r="5.5" fill="${VOID}" stroke="${QUIET}" stroke-width="2"/>`,
  }[kind];
}
export const svg = (inner: string, box = 40): string => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-box / 2} ${-box / 2} ${box} ${box}">${inner}</svg>`;
