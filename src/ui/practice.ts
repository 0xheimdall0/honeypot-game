import { PRACTICE_TEXT as T, QUOTE } from '../content/growth-text';
import { AGENT_TEXT, ENEMY_TEXT } from '../content/text';
import { practiced } from '../economy/next';
import { FAMILY } from '../render/shapes';
import type { AgentId } from '../sim/types';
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
  const view = page('lesson', topBar(menu, back),
    el('div', { class: 'scroll' },
      el('div', { class: 'who' }, glyph(id, menu.store.save.agents[id].rank, 92), el('div', {}, el('h1', { textContent: words.name }), el('span', { class: 'family', textContent: words.family }))),
      el('p', { class: 'job', textContent: words.job }),
      el('p', {}, el('b', { textContent: `${words.ability}:` }), ` ${words.aim}`),
      facts(id),
      el('p', { class: 'quote quiet', textContent: `“${QUOTE[id]}”` })),
    el('div', { class: 'foot' }, next ? action(next[0], next[1]) : null, action(practiced(menu.store.save, id) ? T.again : T.start, () => menu.practice(id), !!next)));
  view.style.setProperty('--family', FAMILY[id]);
  return view;
};
