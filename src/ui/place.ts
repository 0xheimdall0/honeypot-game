import { sfx } from '../app/sound';
import { SIGNALS } from '../content/puzzles';
import { MENU as G, number } from '../content/growth-text';
import { afterOf, LAST, lineOf, MAP_TEXT as M, PLACE_TEXT as T, PLACES } from '../content/story';
import { AGENT_TEXT } from '../content/text';
import { clear, isCleared, nodeOf, uncover } from '../economy/map';
import { practiced } from '../economy/next';
import { FIGURES } from '../render/pictures';
import { el, setText } from './dom';
import { lastPage } from './ending';
import { homePage } from './map';
import { action, glyph, page, topBar, type Menu, type Screen } from './menu';
import { circuitBoard } from './nodes/circuit';
import { imageBoard } from './nodes/image';
import { signalBoard } from './nodes/signal';

/** The part to play with. `say` changes the line above it, `done` ends it. */
export type Board = (id: string, say: (text: string) => void, done: () => void, extra: { found: (id: string) => void }) => HTMLElement;
const BOARDS: Partial<Record<string, Board>> = { image: imageBoard, signal: signalBoard, circuit: circuitBoard };

/** Some places are worth a second visit. */
export const canReturn = (id: string): boolean => !!SIGNALS[id]?.secret;

/** A place without a battle: something to repair, or something to decide. */
export const placePage = (menu: Menu, id: string): Screen => () => {
  const place = PLACES[id]!;
  const node = nodeOf(id)!;
  const { store } = menu;
  const again = isCleared(store.save, id);
  const line = el('p', { class: 'line', textContent: place.ask ?? lineOf(id, store.save.map.choices) });
  const help = el('p', { class: 'quiet', role: 'status' });
  const foot = el('div', { class: 'foot' });
  const bar = (): HTMLElement => topBar(menu, [G.network, homePage(menu, id)]);
  const view = page('place', bar(), el('div', { class: 'about' }, el('h1', { textContent: place.name }), line), foot);
  let secret: string | null = null;

  /** Saves at once, so nothing is lost if the app is closed here. The page stays, to show what came of it. */
  let finished = false;
  const finish = (choice?: string): void => {
    if (finished) return;
    finished = true;
    if (!again && !store.act((s) => clear(s, id, choice)).ok) return menu.go(homePage(menu));
    sfx('solved');
    view.classList.add('done');
    view.querySelector('.bar')!.replaceWith(bar());
    line.textContent = afterOf(id, choice ?? store.save.map.choices[id]);
    const agent = again ? undefined : node.agent;
    const reward = !again && node.reward;
    setText(help, '');
    foot.replaceChildren(
      ...(reward ? [el('p', { class: 'reward', textContent: T.reward(number(reward.cycles), number(reward.scrap)) })] : []),
      ...(agent ? [el('div', { class: 'joined' }, glyph(agent, store.save.agents[agent].rank, 72), el('p', { textContent: M.meet(AGENT_TEXT[agent].name) }))] : []),
      agent && !practiced(store.save, agent) ? action(T.practice(AGENT_TEXT[agent].name), () => menu.practice(agent)) : action(M.go, () => menu.go(id === LAST ? lastPage(menu) : homePage(menu, secret ?? id))),
    );
  };
  const found = (hidden: string): void => {
    if (!store.act((s) => uncover(s, hidden)).ok) return;
    sfx('secret');
    secret = hidden;
    menu.say(T.voice);
    if (again) foot.replaceChildren(help, action(M.go, () => menu.go(homePage(menu, hidden))));
  };
  const board = BOARDS[node.kind];
  if (board) {
    foot.before(el('div', { class: 'board' }, board(id, (text) => setText(help, text), () => finish(), { found })));
    foot.append(help);
  } else {
    const figure = el('div', { class: 'figure' });
    figure.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 260">${FIGURES[id]}</svg>`;
    foot.before(el('div', { class: 'board' }, figure));
    foot.append(...Object.entries(place.answers ?? {}).map(([key, label]) => action(label, () => finish(key), true)));
  }
  return view;
};
