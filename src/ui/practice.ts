import { PRACTICE_TEXT as T, QUOTE } from '../content/growth-text';
import { AGENT_TEXT, ENEMY_TEXT } from '../content/text';
import { sideOf, VARIANTS } from '../content/variants';
import { wear } from '../economy/intercept';
import { practiced } from '../economy/next';
import { FAMILY } from '../render/shapes';
import type { AgentId, VariantId } from '../sim/types';
import { el } from './dom';
import { enemyIcon } from './enemy';
import { action, glyph, page, topBar, type Menu, type Screen } from './menu';

/** What an agent does, in a few lines. The same everywhere. */
export function facts(id: AgentId): HTMLElement {
  const words = AGENT_TEXT[id];
  return el('dl', { class: 'facts' },
    el('dt', { textContent: T.good }), el('dd', {}, ...words.goodAgainst.map((k) => el('span', { class: 'foe' }, enemyIcon(k), ENEMY_TEXT[k].name))),
    el('dt', { textContent: T.weak }), el('dd', { textContent: words.weak }),
    el('dt', { textContent: T.together(AGENT_TEXT[words.worksWith].name) }), el('dd', { textContent: words.together }));
}

/** The card about one agent. After a practice, `next` leads on. */
export const lessonPage = (menu: Menu, id: AgentId, back: [string, Screen], next?: [string, () => void]): Screen => () => {
  const words = AGENT_TEXT[id];
  const { save } = menu.store;
  const worn = save.variants.worn[id];
  const side = sideOf(id, worn);
  const owned = save.variants.owned.filter((v) => VARIANTS[v].agent === id);
  const pick = (v?: VariantId): HTMLElement => {
    const b = el('button', { type: 'button', class: v === worn ? 'on' : '', onclick: () => void menu.act((s) => wear(s, id, v ?? null)) }, glyph(id, 1, 44, v), el('span', { textContent: sideOf(id, v).name }));
    b.ariaPressed = String(v === worn);
    return b;
  };
  const view = page('lesson', topBar(menu, back),
    el('div', { class: 'scroll' },
      el('div', { class: 'who' }, glyph(id, save.agents[id].rank, 92, worn), el('div', {}, el('h1', { textContent: words.name }), el('span', { class: 'family', textContent: words.family }))),
      el('p', { class: 'job', textContent: words.job }),
      el('p', {}, el('b', { textContent: `${side.ability}:` }), ` ${side.aim}`),
      owned.length ? el('nav', { class: 'squad sides' }, pick(), ...owned.map((v) => pick(v))) : null,
      facts(id),
      el('p', { class: 'quote quiet', textContent: `“${QUOTE[id]}”` })),
    el('div', { class: 'foot' }, next ? action(next[0], next[1]) : null, action(practiced(menu.store.save, id) ? T.again : T.start, () => menu.practice(id), !!next)));
  view.style.setProperty('--family', FAMILY[id]);
  return view;
};
