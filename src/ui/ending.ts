import { ENDING, LAST, MAP_TEXT as M } from '../content/story';
import type { Save } from '../economy/types';
import { FIGURES } from '../render/pictures';
import { el } from './dom';
import { homePage } from './map';
import { action, page, type Menu, type Screen } from './menu';

/** Until it was read once, the map leads to it. */
export const isRead = (save: Save): boolean => save.seen.includes('last.page');
/** The last page. It comes line by line, and a tap shows all of it. */
export const lastPage = (menu: Menu): Screen => () => {
  if (!isRead(menu.store.save)) menu.store.act((s) => ({ ok: true, save: { ...s, seen: [...s.seen, 'last.page'] } }));
  const { lines, word } = ENDING[menu.store.save.map.choices[LAST] ?? ''] ?? Object.values(ENDING)[0]!;
  const figure = el('div', { class: 'figure' });
  figure.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 260" aria-hidden="true">${FIGURES[LAST]}</svg>`;
  const view = page('ending', figure, el('div', { class: 'told' }, ...lines.map((textContent) => el('p', { textContent })), el('p', { class: 'word', textContent: word })),
    el('div', { class: 'foot' }, action(M.close, () => menu.go(homePage(menu, null)))));
  view.addEventListener('pointerdown', () => view.classList.add('shown'), { once: true });
  return view;
};
