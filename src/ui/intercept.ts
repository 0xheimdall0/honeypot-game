import { sfx } from '../app/sound';
import { INTERCEPT as I } from '../content/balance';
import { FAMILY_TEXT, INTERCEPT_TEXT as X, MENU as T, RARITY_TEXT } from '../content/growth-text';
import { AGENT_TEXT } from '../content/text';
import { sideOf, VARIANT_IDS, VARIANTS } from '../content/variants';
import { drawsToSure, exchange, intercept, pool, wear, type Draw } from '../economy/intercept';
import type { Module } from '../economy/types';
import { agentShape, FAMILY, MINE, svg, VOID } from '../render/shapes';
import { agentPage } from './agent';
import { el } from './dom';
import { homePage } from './map';
import { action, agentOf, mainText, moduleName, page, plain, topBar, type Menu, type Screen } from './menu';

const SLICES = 14;
/** A picture that comes in torn into lines, until the signal locks. */
function torn(inner: string, color: string): HTMLElement {
  const box = el('div', { class: 'torn' });
  box.style.setProperty('--family', color);
  for (let i = 0; i < SLICES; i++) {
    const line = el('i');
    line.innerHTML = svg(inner, 60);
    line.style.setProperty('--i', String(i));
    line.style.setProperty('--n', String(SLICES));
    line.style.setProperty('--off', `${(Math.random() < 0.5 ? -1 : 1) * (30 + Math.random() * 90)}px`);
    line.style.animationDelay = `${(Math.random() * 0.9).toFixed(2)}s`;
    box.append(line);
  }
  return box;
}
const moduleShape = (m: Module): string => `<path d="M-15 -15H15L22 0L15 15H-15L-22 0Z" fill="${VOID}" stroke="${MINE}" stroke-width="2"/>${Array.from({ length: m.rarity + 1 }, (_, i) => `<path d="M${-m.rarity * 4 + i * 8} -5V5" stroke="${MINE}" stroke-width="3"/>`).join('')}`;

/** What came in. The save already has it, so leaving early loses nothing. */
const foundPage = (menu: Menu, got: Draw | { kind: 'module'; module: Module }): Screen => () => {
  const { save } = menu.store;
  const back = interceptPage(menu);
  const can = save.signals >= I.cost;
  let picture: HTMLElement;
  let words: [string, string, string];
  let first: HTMLElement | null = null;
  if (got.kind === 'variant') {
    const v = VARIANTS[got.id];
    picture = torn(agentShape(v.agent, 1, got.id), FAMILY[v.agent]);
    words = [v.name, X.sideOf(AGENT_TEXT[v.agent].name), `${v.ability}: ${v.aim}`];
    first = action(X.wear(v.name), () => menu.act((s) => wear(s, v.agent, got.id)) && menu.go(agentPage(menu, v.agent)));
  } else if (got.kind === 'module') {
    picture = torn(moduleShape(got.module), MINE);
    words = [moduleName(got.module), '', mainText(got.module)];
  } else {
    const color = FAMILY[agentOf(got.family)];
    picture = torn(`<path d="M0 -13L13 0L0 13L-13 0Z" fill="${color}"/>`, color);
    words = [T.fragments(got.amount, got.family), '', X.forWhom(FAMILY_TEXT[got.family])];
  }
  const view = page('found', topBar(menu, [T.back, back]),
    el('div', { class: 'middle' }, picture, el('div', { class: 'words' }, el('h1', { textContent: words[0] }), words[1] && el('p', { class: 'quiet', textContent: words[1] }), el('p', { textContent: words[2] }))),
    el('div', { class: 'foot' }, first, can ? action(X.again(save.signals), () => draw(menu), !!first) : action(T.network, () => menu.go(homePage(menu)), !!first)));
  // A tap anywhere but on a button ends the show.
  view.onclick = () => view.classList.add('shown');
  return view;
};
function draw(menu: Menu): void {
  const { save } = menu.store;
  const got = pool(save).length ? intercept(save) : exchange(save);
  if (!got) return menu.go(interceptPage(menu));
  menu.store.act(() => ({ ok: true, save: got.save }));
  // Tuning in, then what it was, as the picture locks.
  sfx('tuning');
  const what = 'got' in got ? got.got : { kind: 'module' as const, module: got.module };
  sfx(what.kind === 'module' ? `find${what.module.rarity}` : what.kind === 'variant' ? 'find3' : 'find0', { after: 1.5 });
  menu.go(foundPage(menu, what));
}

/** The draw for variants: its price, its real odds, and what was found so far. */
export const interceptPage = (menu: Menu): Screen => () => {
  const { save } = menu.store;
  const left = pool(save);
  const enough = save.signals >= I.cost;
  const odd = (share: number, text: string, more = ''): HTMLElement => el('li', {}, el('b', { textContent: `${share}%` }), el('div', {}, el('span', { textContent: text }), more && el('small', { class: 'quiet', textContent: more })));
  return page('intercept', topBar(menu, [T.network, homePage(menu)]),
    el('div', { class: 'title' }, el('h1', { textContent: X.title }), el('span', { class: 'quiet', textContent: T.signals(save.signals) })),
    el('div', { class: 'scroll' },
      el('p', { textContent: left.length ? X.what : X.empty }),
      el('ul', { class: `sides ${save.found.length > 5 ? 'many' : ''}` }, ...VARIANT_IDS.filter((v) => save.found.includes(VARIANTS[v].agent)).map((v) => {
        const has = save.variants.owned.includes(v);
        const { agent } = VARIANTS[v];
        const b = el('button', { type: 'button', class: has ? 'has' : '', onclick: () => (has ? menu.go(agentPage(menu, agent)) : menu.say(X.unknown(AGENT_TEXT[agent].name))) });
        b.innerHTML = svg(agentShape(agent, 1, v), 52);
        b.ariaLabel = has ? sideOf(agent, v).name : X.unknown(AGENT_TEXT[agent].name);
        return el('li', {}, b);
      })),
      left.length ? el('ul', { class: 'chances' },
        odd(I.odds.variant, X.variant, X.sure(drawsToSure(save))),
        odd(I.odds.module, X.module, I.rarity.map((o, r) => (o ? `${RARITY_TEXT[r]} ${o}%` : '')).filter(Boolean).join(', ')),
        odd(I.odds.fragments, X.fragments(I.fragments))) : null),
    el('div', { class: 'foot' }, enough ? action(left.length ? X.draw(I.cost) : X.exchange(I.cost), () => draw(menu)) : el('p', { class: 'quiet full', textContent: X.need(I.cost - save.signals) }), plain(X.from, () => menu.say(X.how))));
};
