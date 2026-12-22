import { AGENT_TEXT } from '../content/text';
import { FAMILY_TEXT, MENU as T } from '../content/growth-text';
import { enemiesOf, type Zone } from '../content/zones';
import { AGENT_IDS, FAMILIES, FAMILY_OF } from '../economy/agents';
import { setSquad, slots } from '../economy/map';
import { agentPower } from '../economy/power';
import { FAMILY } from '../render/shapes';
import type { AgentId } from '../sim/types';
import { el } from './dom';
import { enemyIcon } from './enemy';
import { action, glyph, page, squad, topBar, type Menu, type Screen } from './menu';

/** With up to this many agents, all of them fit in one row, and no screen needs more. */
const ONE_ROW = 5;
export const isMany = (menu: Menu): boolean => menu.store.save.found.length > ONE_ROW;

interface Choice {
  title: string;
  back: [string, Screen];
  on: AgentId | null;
  pick(agent: AgentId): void;
  /** Shows who is good against the enemies here. */
  zone?: Zone;
  foot?: HTMLElement | null;
}
/** Every agent that was found, one family in each row. */
export const rosterPage = (menu: Menu, { title, back, on, pick, zone, foot }: Choice): Screen => () => {
  const { save } = menu.store;
  const kinds = zone ? enemiesOf(zone).filter((k) => k !== 'traffic') : [];
  const one = (id: AgentId): HTMLElement => {
    const good = kinds.filter((k) => AGENT_TEXT[id].goodAgainst.includes(k)).slice(0, 3);
    const inside = save.squad.includes(id);
    const b = el('button', { type: 'button', class: id === on ? 'on' : inside ? 'in' : '', onclick: () => pick(id) },
      glyph(id, save.agents[id].rank, 48, save.variants.worn[id]), el('b', { textContent: AGENT_TEXT[id].name }), el('span', { textContent: T.power(agentPower(save, id)) }),
      zone ? el('span', { class: 'good' }, ...good.map(enemyIcon)) : null);
    b.dataset['agent'] = id;
    b.ariaLabel = `${AGENT_TEXT[id].name}, ${T.power(agentPower(save, id))}${inside ? `, ${T.inSquad}` : ''}`;
    return b;
  };
  return page('roster', topBar(menu, back), el('h1', { textContent: title }),
    el('div', { class: 'scroll' }, ...FAMILIES.map((f) => {
      const mine = AGENT_IDS.filter((a) => FAMILY_OF[a] === f && save.found.includes(a));
      if (!mine.length) return null;
      const row = el('section', { class: 'family' }, el('h2', { textContent: FAMILY_TEXT[f] }), el('div', {}, ...mine.map(one)));
      row.style.setProperty('--family', FAMILY[mine[0]!]);
      return row;
    }), el('p', { class: 'quiet', textContent: zone ? T.goodHere : T.familyBonus })),
    foot ? el('div', { class: 'foot' }, foot) : null);
};

/** Who goes: the whole row while there are few agents, and one place after another later. */
export function team(menu: Menu, here: Screen, zone?: Zone): HTMLElement {
  const { save } = menu.store;
  if (!isMany(menu)) {
    const toggle = (a: AgentId): void => void menu.act((s) => setSquad(s, s.squad.includes(a) ? s.squad.filter((x) => x !== a) : [...s.squad, a]));
    return squad(menu, null, toggle, (a) => `${AGENT_TEXT[a].name} ${agentPower(save, a)}`, save.squad);
  }
  const choose = (place: number): Screen => rosterPage(menu, {
    title: T.whoGoes, back: [T.back, here], on: save.squad[place] ?? null, ...(zone ? { zone } : {}),
    pick: (a) => {
      // Someone who already has another place trades places.
      const next = [...save.squad];
      const other = next.indexOf(a);
      const before = next[place];
      if (other >= 0 && before === undefined) return menu.go(here);
      if (before === undefined) next.push(a); // any free place is the next one
      else next[place] = a;
      if (other >= 0) next[other] = before!;
      if (menu.act((s) => setSquad(s, next))) menu.go(here);
    },
    foot: save.squad[place] && save.squad.length > 1 ? action(T.leaveEmpty, () => {
      if (menu.act((s) => setSquad(s, s.squad.filter((_, i) => i !== place)))) menu.go(here);
    }, true) : null,
  });
  return row(Array.from({ length: slots(save) }, (_, i) => {
    const a = save.squad[i];
    const b = el('button', { type: 'button', class: a ? 'on' : 'empty', onclick: () => menu.go(choose(i)) }, a ? glyph(a, save.agents[a].rank, 44, save.variants.worn[a]) : el('i', { textContent: '+' }), el('span', { textContent: a ? AGENT_TEXT[a].name : T.freePlace }));
    b.ariaLabel = a ? AGENT_TEXT[a].name : T.freePlace;
    return b;
  }));
}
function row(cells: HTMLElement[]): HTMLElement {
  const node = el('nav', { class: 'squad' }, ...cells);
  node.style.gridTemplateColumns = `repeat(${Math.max(ONE_ROW, cells.length)}, 1fr)`;
  return node;
}

/** The others in thumb reach. From the sixth agent on the squad, and a way to all of them. */
export function others(menu: Menu, chosen: AgentId, go: (agent: AgentId) => void, back: [string, Screen]): HTMLElement {
  const { save } = menu.store;
  if (!isMany(menu)) return squad(menu, chosen, go);
  const shown = save.squad.map((id) => {
    const b = el('button', { type: 'button', class: id === chosen ? 'on' : '', onclick: () => go(id) }, glyph(id, save.agents[id].rank, 38, save.variants.worn[id]), el('span', { textContent: String(agentPower(save, id)) }));
    b.ariaLabel = AGENT_TEXT[id].name;
    b.ariaPressed = String(id === chosen);
    return b;
  });
  const all = el('button', { type: 'button', class: 'all', onclick: () => menu.go(rosterPage(menu, { title: T.allAgents, back, on: chosen, pick: go })) }, el('i', { textContent: String(save.found.length) }), el('span', { textContent: T.all }));
  all.ariaLabel = T.allAgents;
  return row([...shown, all]);
}
