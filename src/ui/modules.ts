import { AGENT_TEXT } from '../content/text';
import { MENU as T, RARITY_TEXT, REASON_TEXT, SET_TEXT, setTwo, SLOT_TEXT, STAT_TEXT, statValue } from '../content/growth-text';
import { AGENT_IDS } from '../economy/agents';
import { equip, keepStat, mainValue, moduleOf, recycle, recycleValue, rerollCost, rerollStat, setLocked, upgradeCost, upgradeModule, wearer, whyKeep } from '../economy/modules';
import { isOpen } from '../economy/news';
import { missing } from '../economy/track';
import { agentPower, loadout, powerOf } from '../economy/power';
import type { Module, Rarity, Save, SetId, Slot } from '../economy/types';
import type { AgentId } from '../sim/types';
import { el } from './dom';
import { others } from './roster';
import { homePage } from './map';
import { action, confirm, holdButton, mainText, moduleName, page, plain, plug, topBar, trackLink, type Menu, type Screen } from './menu';

interface Filter {
  slot: Slot | null;
  rarity: Rarity | null;
  set: SetId | null;
}
/** What `agent` gains by wearing `m`. */
function gain(save: Save, agent: AgentId, m: Module): number {
  const with_ = save.agents[agent].modules.map((id, slot) => (slot === m.slot ? m : moduleOf(save, id)));
  return powerOf(loadout(save, agent, with_)) - agentPower(save, agent);
}
/** With fewer modules than this, there is nothing to look for. */
const FILTER_FROM = 7;
const choice = <V>(name: string, options: [string, V][], value: V, pick: (v: V) => void): HTMLElement => {
  const row = el('div', { class: 'choice' }, ...options.map(([label, v]) => {
    const b = el('button', { type: 'button', class: v === value ? 'on' : '', textContent: label, onclick: () => pick(v) });
    b.ariaPressed = String(v === value);
    return b;
  }));
  row.setAttribute('role', 'group');
  row.ariaLabel = name;
  return el('div', { class: 'group' }, el('h2', { textContent: name }), row);
};

export function moduleList(menu: Menu, from?: { agent: AgentId; slot: Slot; back: Screen }): Screen {
  const filter: Filter = { slot: from?.slot ?? null, rarity: null, set: null };
  const found = (save: Save): Module[] => save.modules.filter((m) => (filter.slot === null || m.slot === filter.slot) && (filter.rarity === null || m.rarity === filter.rarity) && (filter.set === null || m.set === filter.set));
  const set = (change: Partial<Filter>): void => (Object.assign(filter, change), menu.refresh());
  const clear = (): void => set({ slot: from?.slot ?? null, rarity: null, set: null });
  /** What is chosen now, in words. */
  const chosen = (): string => [from || filter.slot === null ? '' : SLOT_TEXT[filter.slot], filter.rarity === null ? '' : RARITY_TEXT[filter.rarity], filter.set === null ? '' : SET_TEXT[filter.set].name].filter(Boolean).join(', ');
  const filterPage: Screen = () => page('filter', topBar(menu, [T.back, self]), el('h1', { textContent: T.filter }),
    el('div', { class: 'scroll' },
      from ? null : choice(T.filterBy[0]!, [[T.all, null], ...SLOT_TEXT.map((t, i): [string, Slot | null] => [t, i as Slot])], filter.slot, (slot) => set({ slot })),
      choice(T.filterBy[1]!, [[T.all, null], ...RARITY_TEXT.map((t, i): [string, Rarity | null] => [t, i as Rarity])], filter.rarity, (rarity) => set({ rarity })),
      choice(T.filterBy[2]!, [[T.all, null], ...(Object.keys(SET_TEXT) as SetId[]).map((id): [string, SetId | null] => [SET_TEXT[id].name, id])], filter.set, (value) => set({ set: value }))),
    el('div', { class: 'foot' }, action(T.filterShow(found(menu.store.save).length), () => menu.go(self)), chosen() ? action(T.filterClear, clear, true) : null));
  const self: Screen = () => {
    const { save } = menu.store;
    const shown = found(save);
    const all = from ? save.modules.filter((m) => m.slot === from.slot) : save.modules;
    const worth = new Map(shown.map((m) => [m.id, from ? gain(save, from.agent, m) : m.rarity * 100 + m.plus * 10 + mainValue(m)]));
    shown.sort((a, b) => worth.get(b.id)! - worth.get(a.id)! || b.id - a.id);
    const free = shown.filter((m) => whyKeep(save, m.id) === null);
    const scrap = free.reduce((sum, m) => sum + recycleValue(m), 0);
    const what = RARITY_TEXT.map((t, i) => [free.filter((m) => m.rarity === i).length, t.toLowerCase()] as const).filter(([n]) => n).map(([n, t]) => `${n} ${t}`).join(', ');
    const row = (m: Module): HTMLElement => {
      const by = wearer(save, m.id);
      return el('li', {}, el('button', { type: 'button', class: 'module', onclick: () => menu.go(modulePage(menu, m.id, self, from?.agent ?? null)) },
        plug(m),
        el('span', { class: 'what' }, el('b', { textContent: SET_TEXT[m.set].name }), el('small', { textContent: `${SLOT_TEXT[m.slot]}, ${mainText(m)}` })),
        el('span', { class: 'side' }, el('small', { textContent: by ? T.wornBy(AGENT_TEXT[by].name) : m.locked ? 'Locked' : '' }), from && by !== from.agent ? el('small', { class: worth.get(m.id)! > 0 ? 'mine' : '', textContent: T.change(worth.get(m.id)!) }) : null)));
    };
    return page('modules', topBar(menu, from ? [AGENT_TEXT[from.agent].name, from.back] : [T.network, homePage(menu)]),
      el('div', { class: 'title' }, el('h1', { textContent: from ? SLOT_TEXT[from.slot] : T.modules }), el('span', { class: 'quiet', textContent: T.count(shown.length) })),
      chosen() || all.length >= FILTER_FROM ? el('div', { class: 'sift' }, plain(chosen() ? `${T.filter}: ${chosen()}` : T.filter, () => menu.go(filterPage)), chosen() ? plain(T.filterClear, clear) : null) : null,
      shown.length ? el('ul', { class: 'scroll' }, ...shown.map(row)) : el('p', { class: 'quiet empty', textContent: T.noModules }),
      from || !shown.length ? null : el('div', { class: 'foot' }, free.length
        ? action(T.recycleAll(free.length, scrap), () => menu.go(confirm(menu, T.recycleTitle(free.length), T.recycleText(scrap, shown.length - free.length, what), T.recycleAll(free.length, scrap), self, () => {
          menu.act((s) => recycle(s, free.map((m) => m.id)));
          menu.go(self);
        })), true)
        : el('p', { class: 'quiet full', textContent: T.recycleNone })));
  };
  return self;
}

/** One module next to what the agent wears now. */
export function modulePage(menu: Menu, id: number, back: Screen, agent: AgentId | null): Screen {
  let who: AgentId = agent ?? wearer(menu.store.save, id) ?? AGENT_IDS[0]!;
  let choosing = false;
  const self: Screen = () => {
    const { save } = menu.store;
    const m = moduleOf(save, id);
    if (!m) return back();
    const by = wearer(save, id);
    const worn = moduleOf(save, save.agents[who].modules[m.slot]);
    const waiting = save.reroll?.module === id ? save.reroll : null;
    const power = gain(save, who, m);

    const line = (stat: Module['main'], value: number, name = '', onclick = () => menu.say(STAT_TEXT[stat].what)): HTMLElement =>
      el('li', {}, el('button', { type: 'button', class: name, onclick }, el('span', { textContent: STAT_TEXT[stat].name }), el('b', { textContent: statValue(stat, value) })));
    const card = (title: string, x: Module | undefined, mine: boolean): HTMLElement => el('div', { class: 'card' },
      el('p', { class: 'quiet', textContent: title }),
      plug(x),
      el('b', { class: 'set', textContent: x ? moduleName(x) : T.nothing }),
      x ? el('ul', {}, line(x.main, mainValue(x), 'main'), ...x.extras.map((e, i) => line(e.stat, e.value, mine && choosing ? 'pick' : '', mine && choosing ? () => {
        choosing = false;
        const open = save.reroll?.module;
        if (menu.act((s) => rerollStat(s, id, i))) return;
        if (open === undefined) return menu.refresh();
        menu.go(modulePage(menu, open, self, null));
        menu.say(REASON_TEXT.waiting);
      } : undefined))) : null);
    const cost = upgradeCost(m);

    const foot = waiting
      ? el('div', { class: 'foot' }, el('h2', { textContent: T.rerollTitle }),
        el('div', { class: 'versus' }, ...([['old', m.extras[waiting.index]!, T.keepOld], ['new', waiting.offer, T.keepNew]] as const).map(([which, e, label]) =>
          el('div', {}, el('p', { textContent: `${STAT_TEXT[e.stat].name} ${statValue(e.stat, e.value)}` }), action(label, () => menu.act((s) => keepStat(s, which)), which === 'old')))))
      : el('div', { class: 'foot' },
        by === who ? action(T.takeOff, () => menu.act((s) => equip(s, who, null, m.slot)), true) : action(T.equip(AGENT_TEXT[who].name), () => menu.act((s) => equip(s.seen.includes('system.modules') ? s : { ...s, seen: [...s.seen, 'system.modules'] }, who, id, m.slot))),
        cost === null ? el('p', { class: 'quiet full', textContent: T.plusMax }) : (() => {
          const b = holdButton(T.plus(cost), () => menu.act((s) => upgradeModule(s, id)));
          b.classList.add('second');
          return b;
        })(),
        el('div', { class: 'links' },
          plain(m.locked ? T.unlock : T.lock, () => menu.act((s) => setLocked(s, id, !m.locked))),
          whyKeep(save, id) === null && plain(T.recycle(recycleValue(m)), () => menu.go(confirm(menu, T.recycleTitle(1), T.recycleText(recycleValue(m), 0), T.recycle(recycleValue(m)), self, () => {
            menu.act((s) => recycle(s, [id]));
            menu.go(back);
          })))),
        others(menu, who, (a) => { who = a; menu.go(self); }, [T.back, self]));

    return page('detail', topBar(menu, [T.back, back]),
      el('div', { class: 'scroll' },
        el('div', { class: 'pair' }, card(T.thisOne(SLOT_TEXT[m.slot]), m, true), by === who ? null : card(T.compare(AGENT_TEXT[who].name), worn, false)),
        by === who ? null : el('p', { class: `verdict ${power > 0 ? 'mine' : ''}`, textContent: T.change(power) }),
        el('div', { class: 'about' }, el('b', { textContent: SET_TEXT[m.set].name }), el('p', { textContent: `${T.pieces(2)}: ${setTwo(m.set)}` }), el('p', { textContent: `${T.pieces(3)}: ${SET_TEXT[m.set].three}` }), isOpen(save, 'track') && missing(save, { kind: 'set', agent: who, set: m.set }) !== null && trackLink(menu, { kind: 'set', agent: who, set: m.set }, T.trackSet(SET_TEXT[m.set].name, AGENT_TEXT[who].name))),
        m.extras.length && !waiting ? plain(choosing ? T.rerollPick : T.reroll(rerollCost(m)), () => { choosing = !choosing; menu.refresh(); }) : null),
      foot);
  };
  return self;
}
