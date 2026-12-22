import { HELP_TEXT as T, REAL, TOPICS } from '../content/help';
import { MENU } from '../content/growth-text';
import { AGENT_TEXT, ENEMY_TEXT } from '../content/text';
import { sideOf } from '../content/variants';
import { FAMILIES, FAMILY_OF } from '../economy/agents';
import { isOpen, SYSTEMS, type SystemId } from '../economy/news';
import { metEnemies } from '../economy/met';
import { systems } from '../economy/next';
import type { Save } from '../economy/types';
import { FAMILY } from '../render/shapes';
import type { AgentId } from '../sim/types';
import { el } from './dom';
import { enemyIcon } from './enemy';
import { homePage } from './map';
import { action, glyph, page, topBar, type Menu, type Screen } from './menu';
import { facts } from './practice';

/** One line that opens. */
const entry = (icon: HTMLElement | null, name: string, line: string, ...more: HTMLElement[]): HTMLElement =>
  el('details', {}, el('summary', {}, icon, el('span', {}, el('b', { textContent: name }), line ? el('span', { class: 'quiet', textContent: line }) : null)), el('div', { class: 'more' }, ...more));

/** Everything the player knows by now. `practice` is missing during a battle, which must not be left for it. */
function content(save: Save, practice?: (agent: AgentId) => void): HTMLElement {
  const open = { ...systems(save), ...Object.fromEntries(SYSTEMS.map((x) => [x, isOpen(save, x)])) as Record<SystemId, boolean> };
  const met = metEnemies(save);
  return el('div', { class: 'scroll' },
    el('h2', { textContent: T.agents }),
    ...[...save.found].sort((a, b) => FAMILIES.indexOf(FAMILY_OF[a]) - FAMILIES.indexOf(FAMILY_OF[b])).map((id) => {
      const words = AGENT_TEXT[id];
      const item = entry(glyph(id, save.agents[id].rank, 40, save.variants.worn[id]), words.name, words.job, el('p', {}, el('b', { textContent: `${sideOf(id, save.variants.worn[id]).ability}: ` }), sideOf(id, save.variants.worn[id]).aim), facts(id), ...(practice ? [action(T.practice, () => practice(id), true)] : []));
      item.style.setProperty('--family', FAMILY[id]);
      return item;
    }),
    el('h2', { textContent: T.enemies }),
    ...(met.length ? met.map((kind) => entry(enemyIcon(kind), ENEMY_TEXT[kind].name, ENEMY_TEXT[kind].what, el('p', {}, el('b', { textContent: `${T.real} ` }), REAL[kind]))) : [el('p', { class: 'quiet', textContent: T.noEnemies })]),
    el('h2', { textContent: T.how }),
    ...TOPICS.filter((t) => !t.from || open[t.from]).map((t) => entry(null, t.title, '', el('p', { textContent: t.text }))));
}

export const helpPage = (menu: Menu): Screen => () =>
  page('help', topBar(menu, [MENU.network, homePage(menu)]), el('h1', { textContent: T.title }), content(menu.store.save, menu.practice));

/** The same over a paused battle. Closing it changes nothing below. */
export const helpSheet = (save: Save, close: () => void): HTMLElement =>
  page('help sheet', el('header', { class: 'bar' }, el('button', { class: 'back', type: 'button', onclick: close }, el('span', { textContent: T.back }))), el('h1', { textContent: T.title }), content(save));
