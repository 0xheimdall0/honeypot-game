import { ENDLESS } from '../content/balance';
import { DEEP, MODIFIERS } from '../content/endless';
import { ENDLESS_TEXT as E, INTERCEPT_TEXT, MENU as T } from '../content/growth-text';
import { AGENT_TEXT } from '../content/text';
import { bestWave, choose, deepOf, endRun, isDeepOpen, startRun } from '../economy/endless';
import { FAMILY_OF } from '../economy/agents';
import { metEnemies } from '../economy/met';
import { slots } from '../economy/map';
import { isOpen } from '../economy/news';
import type { Loot, Save } from '../economy/types';
import type { NetworkDef } from '../sim/types';
import { MINE, VOID } from '../render/shapes';
import { el } from './dom';
import { heard, homePage } from './map';
import { action, confirm, glyph, page, plain, topBar, type Menu, type Screen } from './menu';
import { lootList } from './panels';
import { team } from './roster';

/** Which network the page is about. The deepest open one at first. */
let chosen: string | null = null;

/** The network as it will be on the field. */
function plan(network: NetworkDef): HTMLElement {
  const at = new Map(network.nodes.map((n) => [n.id, n]));
  const box = el('div', { class: 'plan', ariaHidden: 'true' });
  box.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-14 -20 388 484" fill="none" stroke="${MINE}">
    ${network.cables.map(([a, b]) => `<path d="M${at.get(a)!.x} ${at.get(a)!.y}L${at.get(b)!.x} ${at.get(b)!.y}" stroke-width="2.5" opacity=".45"/>`).join('')}
    ${network.nodes.map((n) => (n.kind === 'entry' ? `<circle class="way" cx="${n.x}" cy="${n.y}" r="9"/>` : n.kind === 'relay' ? '' : `<circle cx="${n.x}" cy="${n.y}" r="${n.kind === 'core' ? 22 : 13}" fill="${VOID}" stroke-width="${n.kind === 'core' ? 6 : 3}"/>`)).join('')}</svg>`;
  return box;
}
const holders = (save: Save, id: string): HTMLElement | null => {
  const record = save.records[id];
  if (!record) return null;
  const row = el('span', { class: 'helpers' }, ...record.squad.map((a) => glyph(a, save.agents[a].rank, 30)));
  row.setAttribute('role', 'img');
  row.ariaLabel = E.heldBy(record.squad.map((a) => AGENT_TEXT[a].name).join(', '));
  return row;
};

export const deepPage = (menu: Menu): Screen => () => {
  const { save } = menu.store;
  const { run } = save;
  const open = DEEP.filter((d) => isDeepOpen(save, d.id));
  const id = run?.network ?? (open.some((d) => d.id === chosen) ? chosen! : open.at(-1)?.id);
  const deep = id && deepOf(id);
  if (!deep) return homePage(menu)();
  const locked = DEEP[open.length];
  const best = bestWave(save, deep.id);
  return page('deep', topBar(menu, [T.network, homePage(menu)]),
    !run && open.length > 1 ? el('div', { class: 'choice' }, ...open.map((d) => {
      const b = el('button', { type: 'button', class: d === deep ? 'on' : '', textContent: d.name, onclick: () => {
        chosen = d.id;
        menu.refresh();
      } });
      b.ariaPressed = String(d === deep);
      return b;
    })) : null,
    el('div', { class: 'about' }, el('h1', { textContent: deep.name }), el('p', { textContent: run ? E.standing(run.state.wave + 1) : deep.line }),
      el('div', { class: 'record' }, el('span', { class: 'quiet', textContent: best ? E.best(best) : E.noBest }), holders(save, deep.id))),
    plan(deep.network),
    el('div', { class: 'foot' },
      !run && locked ? el('p', { class: 'quiet', textContent: E.locked(locked.name, ENDLESS.next, open.at(-1)!.name) }) : null,
      !run && el('p', { class: 'quiet', textContent: T.squad(save.squad.length, slots(save)) }),
      !run && metEnemies(save).includes('rootkit') && !save.squad.some((a) => FAMILY_OF[a] === 'ghost') ? el('p', { class: 'mine', textContent: E.noGhost }) : null,
      !run && team(menu, deepPage(menu)),
      run ? action(run.offer ? E.pick : T.resume(run.state.wave + 1), menu.resumeRun) : action(E.start, () => {
        heard(menu);
        if (menu.act((s) => startRun(s, deep.id))) menu.resumeRun();
      }),
      run && el('div', { class: 'links' }, plain(E.end, () => menu.go(confirm(menu, E.endTitle, E.endText, E.end, deepPage(menu), () => {
        menu.store.act((s) => ({ ok: true, save: endRun(s) }));
        menu.go(deepPage(menu));
      }))))));
};

/** Five waves are over: what they paid, and three ways to go on. `loot` is missing when the app was closed in between. */
export function offerPanel(menu: Menu, loot: Loot | null): HTMLElement {
  const { save } = menu.store;
  const run = save.run!;
  return el('section', { class: 'panel offer' },
    el('h1', { textContent: E.held(run.state.wave + 1) }),
    loot && lootList(loot, loot.signals ? [T.signals(loot.signals)] : []),
    el('p', { class: 'quiet', textContent: E.how }),
    el('div', { class: 'three' }, ...run.offer!.map((m) => {
      const { name, good, bad } = MODIFIERS[m];
      return el('button', { type: 'button', onclick: () => menu.store.act((s) => choose(s, m)).ok && menu.resumeRun() }, el('b', { textContent: name }), el('span', { textContent: good }), bad ? el('span', { class: 'bad', textContent: bad }) : null);
    })),
    el('div', { class: 'foot' }, el('div', { class: 'links' }, plain(E.later, () => menu.go(homePage(menu))))));
}

/** The end of a run. `before` is the best wave until then. */
export function overPanel(menu: Menu, id: string, wave: number, before: number, signals: number): HTMLElement {
  const { save } = menu.store;
  const next = DEEP[DEEP.findIndex((d) => d.id === id) + 1];
  const opened = next && before < ENDLESS.next && isDeepOpen(save, next.id) ? next : null;
  return el('section', { class: 'panel over' },
    el('h1', { textContent: E.held(wave) }),
    el('p', { class: 'tip', textContent: wave > before ? E.record(before) : E.best(before) }),
    signals && isOpen(save, 'intercept') ? el('p', { textContent: `${T.signals(signals)} ${INTERCEPT_TEXT.forIt}` }) : null,
    opened && el('p', { textContent: E.opened(opened.name) }),
    el('div', { class: 'foot' },
      action(E.again, () => {
        chosen = opened?.id ?? id;
        menu.go(deepPage(menu));
      }),
      el('div', { class: 'links' }, plain(T.network, () => menu.go(homePage(menu))))));
}
