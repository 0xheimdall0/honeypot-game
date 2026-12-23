import type { Store } from '../app/store';
import { AGENT_TEXT } from '../content/text';
import { MENU as T, number, RARITY_TEXT, REASON_TEXT, SET_TEXT, STAT_TEXT, statValue } from '../content/growth-text';
import { AGENT_IDS, FAMILY_OF } from '../economy/agents';
import { mainValue } from '../economy/modules';
import { agentPower } from '../economy/power';
import { track } from '../economy/track';
import type { Family, Module, Result, Save, Track } from '../economy/types';
import type { MapView } from '../render/map';
import { agentShape, FAMILY, MINE, svg, VOID } from '../render/shapes';
import type { AgentId, VariantId } from '../sim/types';
import { el } from './dom';

export type Screen = () => HTMLElement;
/** What every page can do. */
export interface Menu {
  /** Plays the run of an endless network, or asks how it goes on. */
  resumeRun(): void;
  /** What came in while the app was closed, told once on the map. */
  gathered: string | null;
  store: Store;
  map: MapView;
  go(screen: Screen): void;
  /** Draws the open page again, where it was scrolled. */
  refresh(): void;
  say(text: string): void;
  /** Changes the save and draws the page again. Says why when it's refused. */
  act(change: (save: Save) => Result): boolean;
  fight(zone: string): void;
  resume(): void;
  /** Opens the short lesson with one agent. */
  practice(agent: AgentId): void;
}

export const action = (label: string, onclick: () => void, quiet = false): HTMLButtonElement =>
  el('button', { class: quiet ? 'action second' : 'action', type: 'button', onclick }, el('span', { textContent: label }));
export const plain = (label: string, onclick: () => void): HTMLButtonElement => el('button', { class: 'plain', type: 'button', textContent: label, onclick });

let stopHold = (): void => undefined;
/** Ends a hold, for when another page opens or the app is left. */
export const endHold = (): void => stopHold();
/** A button that repeats while held, faster and faster. `press` returns false to stop. */
export function holdButton(label: string, press: () => boolean): HTMLButtonElement {
  const button = action(label, () => undefined);
  button.onpointerdown = (down) => {
    if (down.button) return;
    stopHold();
    let timer = 0;
    let wait = 420;
    let ended = false;
    const stop = (): void => {
      clearTimeout(timer);
      ended = true;
      for (const type of ['pointerup', 'pointercancel', 'blur']) removeEventListener(type, stop);
      document.removeEventListener('visibilitychange', stop);
    };
    stopHold = stop;
    const again = (): void => {
      if (!press()) return stop();
      if (ended) return;
      wait = Math.max(60, wait * 0.8);
      timer = window.setTimeout(again, wait);
    };
    for (const type of ['pointerup', 'pointercancel', 'blur']) addEventListener(type, stop);
    document.addEventListener('visibilitychange', stop);
    // Each press draws the page again and removes this button. Touch events still reach it, pointer events may not.
    button.ontouchend = button.ontouchcancel = stop;
    again();
  };
  // Keyboards and screen readers send a click without a pointer.
  button.onclick = (e) => void (e.detail === 0 && press());
  return button;
}

export const glyph = (id: AgentId, rank: number, size: number, variant?: VariantId): HTMLElement => {
  const node = el('span', { class: 'glyph' });
  node.style.width = node.style.height = `${size}px`;
  node.innerHTML = svg(agentShape(id, rank, variant), 52);
  return node;
};
export const agentOf = (family: Family): AgentId => AGENT_IDS.find((a) => FAMILY_OF[a] === family)!;
export const fragmentIcon = (family: Family): HTMLElement => {
  const node = el('i', { class: 'fragment' });
  node.style.background = FAMILY[agentOf(family)];
  return node;
};

/** Pins an upgrade, or takes the pin away. */
export function trackLink(menu: Menu, t: Track, label: string): HTMLButtonElement {
  const on = JSON.stringify(menu.store.save.track) === JSON.stringify(t);
  const b = plain(on ? `${T.tracked}: ${label}` : label, () => menu.act((s) => track(s, on ? null : t)) && menu.say(on ? T.trackOff : T.trackOn));
  b.classList.add('track');
  b.ariaPressed = String(on);
  if (!on) b.ariaLabel = `${T.track}: ${label}`;
  return b;
}

/** A module as it sits on the cable: a plug with one mark per rarity, and its +. */
export function plug(m: Module | undefined): HTMLElement {
  const node = el('span', { class: 'plug' });
  const shape = `<path d="M-22 -22H22L32 0L22 22H-22L-32 0Z" fill="${VOID}" stroke="${MINE}" stroke-width="${m ? 2 : 1.5}" ${m ? '' : 'stroke-dasharray="5 5"'}/>`;
  const marks = m ? Array.from({ length: m.rarity + 1 }, (_, i) => `<path class="mark" d="M${-m.rarity * 4.5 + i * 9} 13v6" stroke="${MINE}" stroke-width="3"/>`).join('') : `<path d="M-7 0H7M0 -7V7" stroke="${MINE}" stroke-width="2"/>`;
  node.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-34 -24 68 48">${shape}${marks}${m ? `<text y="6" text-anchor="middle">+${m.plus}</text>` : ''}</svg>`;
  node.setAttribute('role', 'img');
  node.ariaLabel = m ? `${RARITY_TEXT[m.rarity]}, +${m.plus}` : T.empty;
  return node;
}
export const mainText = (m: Module): string => `${STAT_TEXT[m.main].name} ${statValue(m.main, mainValue(m))}`;
export const moduleName = (m: Module): string => `${RARITY_TEXT[m.rarity]} ${SET_TEXT[m.set].name}`;

export function topBar(menu: Menu, back: [string, Screen] | null): HTMLElement {
  const { cycles, scrap } = menu.store.save;
  return el('header', { class: 'bar' },
    back ? el('button', { class: 'back', type: 'button', onclick: () => menu.go(back[1]) }, el('span', { textContent: back[0] })) : el('h1', { textContent: T.title }),
    el('p', { class: 'purse' }, el('b', { textContent: number(cycles) }), ' Cycles', el('b', { textContent: number(scrap) }), ' Scrap'));
}
/** My agents in thumb reach. With `team`, it shows who is in it. */
export function squad(menu: Menu, chosen: AgentId | null, pick: (agent: AgentId) => void, label = (a: AgentId): string => T.power(agentPower(menu.store.save, a)), team?: readonly AgentId[]): HTMLElement {
  return el('nav', { class: 'squad' }, ...AGENT_IDS.filter((id) => menu.store.save.found.includes(id)).map((id) => {
    const button = el('button', { type: 'button', class: id === chosen || team?.includes(id) ? 'on' : team ? 'out' : '', onclick: () => pick(id) }, glyph(id, menu.store.save.agents[id].rank, 44, menu.store.save.variants.worn[id]), el('span', { textContent: label(id) }));
    button.ariaLabel = AGENT_TEXT[id].name;
    button.ariaPressed = String(team ? team.includes(id) : id === chosen);
    return button;
  }));
}
/** A few options, one of them chosen. */
export const choice = <V>(name: string, options: [string, V][], value: V, pick: (v: V) => void): HTMLElement => {
  const row = el('div', { class: 'choice' }, ...options.map(([label, v]) => {
    const b = el('button', { type: 'button', class: v === value ? 'on' : '', textContent: label, onclick: () => pick(v) });
    b.ariaPressed = String(v === value);
    return b;
  }));
  row.setAttribute('role', 'group');
  row.ariaLabel = name;
  return el('div', { class: 'group' }, el('h2', { textContent: name }), row);
};
export const page = (name: string, ...parts: (Node | null | false)[]): HTMLElement => el('section', { class: `page ${name}` }, ...parts);

/** Asks before something that can't be undone. */
export const confirm = (menu: Menu, title: string, text: string, yes: string, back: Screen, onYes: () => void): Screen => () =>
  page('ask', el('div', { class: 'middle' }, el('h1', { textContent: title }), el('p', { textContent: text })), el('div', { class: 'foot' }, action(yes, onYes), action(T.cancel, () => menu.go(back), true)));
export const refusal = (r: Result): string => (r.ok ? '' : REASON_TEXT[r.reason]);
