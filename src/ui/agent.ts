import { heardAs, sfx } from '../app/sound';
import { AGENTS, GROWTH } from '../content/balance';
import { AGENT_TEXT } from '../content/text';
import { VARIANTS } from '../content/variants';
import { CHIP_TEXT, FAMILY_TEXT, INTERCEPT_TEXT, MENU as T, RANK_TEXT, SET_TEXT, setTwo, SLOT_TEXT } from '../content/growth-text';
import { FAMILY_OF, levelCost, levelUp, rankCost, rankUp, resetAgent, setChip } from '../economy/agents';
import { autoEquip } from '../economy/auto';
import { dropBuild, moduleOf, saveBuild, wearBuild } from '../economy/modules';
import { isOpen } from '../economy/news';
import { systems } from '../economy/next';
import { loadout, powerOf } from '../economy/power';
import type { Save, Slot } from '../economy/types';
import { agentShape, FAMILY, MINE, VOID } from '../render/shapes';
import type { AgentId } from '../sim/types';
import { el } from './dom';
import { homePage } from './map';
import { action, confirm, glyph, holdButton, page, plain, plug, topBar, trackLink, type Menu, type Screen } from './menu';
import { moduleList, modulePage } from './modules';
import { lessonPage } from './practice';
import { others } from './roster';

/** The agent inside its level ring: 40 ticks, with a long one where the core chip opens. */
function portrait(save: Save, id: AgentId, burst: boolean): HTMLElement {
  const { level, rank } = save.agents[id];
  const color = FAMILY[id];
  const at = (r: number, degrees: number): string => `${(r * Math.cos((degrees * Math.PI) / 180)).toFixed(1)} ${(r * Math.sin((degrees * Math.PI) / 180)).toFixed(1)}`;
  let ticks = '';
  for (let i = 1; i <= GROWTH.maxLevel; i++) {
    const angle = 130 + (i - 1) * (280 / (GROWTH.maxLevel - 1));
    const long = i === GROWTH.chipLevel ? 20 : i % 10 === 0 ? 14 : 9;
    ticks += `<path d="M${at(150, angle)}L${at(150 + long, angle)}" stroke="${i <= level ? color : MINE}" stroke-width="${i <= level ? 3 : 1.5}" opacity="${i <= level ? 1 : 0.3}"/>`;
  }
  const rings = [184, 226, 268].map((r) => `<circle r="${r}" fill="none" stroke="${MINE}" opacity=".12"/>`).join('');
  const node = el('div', { class: `portrait ${burst ? 'grown' : ''}` });
  node.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-175 -172 350 330" fill="none">
    <defs><radialGradient id="glow"><stop offset="0" stop-color="${color}" stop-opacity=".2"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient></defs>
    <circle r="190" fill="url(#glow)"/>${rings}${ticks}<circle class="ping" r="60" stroke="${color}" stroke-width="3"/><g class="body"><g transform="scale(4.1)">${agentShape(id, rank, save.variants.worn[id])}</g></g></svg>`;
  return node;
}

/** Remembers what was opened by using it, so the next system can open. */
const seen = (save: Save, what: string): Save => (save.seen.includes(what) ? save : { ...save, seen: [...save.seen, what] });
let grown: AgentId | null = null;

export const agentPage = (menu: Menu, id: AgentId): Screen => {
  const self: Screen = () => {
    const { save } = menu.store;
    const own = save.agents[id];
    const words = AGENT_TEXT[id];
    const worn = save.variants.worn[id];
    const better = worn ? VARIANTS[worn].better : RANK_TEXT[id].better;
    const family = FAMILY_OF[id];
    const open = systems(save);
    const now = loadout(save, id);
    const cost = levelCost(own.level);
    const next = cost === null ? null : loadout({ ...save, agents: { ...save.agents, [id]: { ...own, level: own.level + 1 } } }, id);
    const stat = (name: string, value: number, after: number | undefined): HTMLElement =>
      el('li', {}, el('small', { textContent: name }), el('b', { textContent: String(Math.round(value)) }), after !== undefined && el('em', { textContent: `+${Math.max(0, Math.round((after - value) * 10) / 10)}` }));

    const need = rankCost(own.rank);
    const have = save.fragments[family];
    const burst = grown === id;
    grown = null;
    const ranks = (): HTMLElement => el('div', { class: 'ranks' },
      ...[1, 2, 3, 4, 5].map((r) => {
        const look = el('button', { type: 'button', class: r <= own.rank ? 'on' : '', onclick: () => menu.say(r === 1 ? words.job : `${T.rank(r)}: ${r === 3 ? better : r === 5 ? RANK_TEXT[id].passive : `${T.rankWhat(r)}.`}`) }, glyph(id, r, 30, worn));
        look.ariaLabel = T.rank(r);
        return look;
      }),
      need === null ? el('span', { class: 'quiet', textContent: T.rankMax })
        : have >= need ? el('button', { class: 'key', type: 'button', textContent: T.rankUp(need), onclick: () => {
          grown = id;
          if (menu.act((s) => rankUp(seen(s, 'system.ranks'), id))) sfx('rank'), menu.say(own.rank + 1 === 3 ? better : own.rank + 1 === 5 ? RANK_TEXT[id].passive : `${T.rankWhat(own.rank + 1)}.`);
        } })
          : isOpen(save, 'track') ? trackLink(menu, { kind: 'rank', agent: id }, T.progress(have, need))
            : el('span', { class: 'quiet', textContent: T.progress(have, need) }));

    const chips = (): HTMLElement => own.level < GROWTH.chipLevel ? el('p', { class: 'chip quiet', textContent: T.chipLater }) : el('div', { class: 'chip' },
      el('div', { class: 'pair' }, ...(['a', 'b'] as const).map((c) => {
        const b = el('button', { type: 'button', class: own.chip === c ? 'on' : '', textContent: CHIP_TEXT[id][c].name, onclick: () => own.chip !== c && menu.act((s) => setChip(s, id, c)) && menu.say(CHIP_TEXT[id][c].what) });
        b.ariaPressed = String(own.chip === c);
        return b;
      })),
      el('p', { class: 'quiet', textContent: own.chip ? CHIP_TEXT[id][own.chip].what : T.chipPick }));

    const cable = (): HTMLElement => el('div', { class: 'cable' }, ...([0, 1, 2] as Slot[]).map((slot) => {
      const m = moduleOf(save, own.modules[slot]);
      const b = el('button', { type: 'button', onclick: () => menu.go(m ? modulePage(menu, m.id, self, id) : moduleList(menu, { agent: id, slot, back: self })) }, plug(m), el('span', { textContent: SLOT_TEXT[slot] }), el('small', { textContent: m ? SET_TEXT[m.set].name : T.empty }));
      b.ariaLabel = `${SLOT_TEXT[slot]}: ${m ? SET_TEXT[m.set].name : T.empty}`;
      return b;
    }));
    const set = now.set && el('button', { class: 'set', type: 'button', onclick: () => menu.say(SET_TEXT[now.set!.id].three) }, `${SET_TEXT[now.set.id].name}, ${T.pieces(now.set.pieces)}: ${now.set.pieces === 3 ? SET_TEXT[now.set.id].three : setTwo(now.set.id)}`);

    const view = page('agent', topBar(menu, [T.network, homePage(menu)]),
      portrait(save, id, burst),
      el('div', { class: 'name' }, el('h1', { textContent: words.name }), el('span', { class: 'family', textContent: worn ? INTERCEPT_TEXT.as(FAMILY_TEXT[family], VARIANTS[worn].name) : FAMILY_TEXT[family] }), el('span', { class: 'level', textContent: T.level(own.level) })),
      el('p', { class: 'quote quiet', textContent: words.job }),
      el('ul', { class: 'stats' }, stat('Damage', AGENTS[id].damage * now.damage, next ? AGENTS[id].damage * next.damage : undefined), stat('Integrity', AGENTS[id].hp * now.hp, next ? AGENTS[id].hp * next.hp : undefined), stat('Power', powerOf(now), next ? powerOf(next) : undefined)),
      open.ranks && ranks(), open.levels && chips(), open.modules && cable(), set,
      el('div', { class: 'links' },
        open.modules && plain(T.auto, () => {
          const before = JSON.stringify(own.modules);
          if (menu.act((s) => autoEquip(seen(s, 'system.modules'), id))) sfx('plug'), menu.say(JSON.stringify(menu.store.save.agents[id].modules) === before ? T.autoSame : T.autoDone);
        }),
        open.modules && plain(T.builds, () => menu.go(buildsPage(menu, id))),
        plain(T.about, () => menu.go(lessonPage(menu, id, [words.name, self]))),
        plain(T.reset, () => (own.spentCycles + own.spentFragments === 0 ? menu.say(T.resetNothing)
          : menu.go(confirm(menu, T.resetTitle(words.name), T.resetText(own.spentCycles, own.spentFragments, own.joined.level), T.reset, self, () => { menu.act((s) => resetAgent(s, id)); menu.go(self); }))))),
      el('div', { class: 'foot' },
        cost === null ? el('p', { class: 'quiet full', textContent: T.levelMax }) : holdButton(T.levelUp(cost), () => menu.act((s) => levelUp(seen(s, 'system.levels'), id)) && heardAs('level')),
        others(menu, id, (a) => menu.go(agentPage(menu, a)), [words.name, self])));
    view.style.setProperty('--family', FAMILY[id]);
    view.style.setProperty('--on-family', VOID);
    return view;
  };
  return self;
};

export const buildsPage = (menu: Menu, id: AgentId): Screen => {
  const self: Screen = () => {
    const { save } = menu.store;
    const { builds } = save.agents[id];
    return page('builds', topBar(menu, [AGENT_TEXT[id].name, agentPage(menu, id)]),
      el('h1', { textContent: T.builds }),
      builds.length ? null : el('p', { class: 'quiet', textContent: T.noBuilds }),
      el('ul', { class: 'scroll' }, ...builds.map((b, i) => el('li', {},
        el('div', { class: 'head' }, el('b', { textContent: b.name }), el('span', { class: 'quiet', textContent: `${b.chip ? `${CHIP_TEXT[id][b.chip].name}, ` : ''}${T.power(powerOf({ ...loadout(save, id, b.modules.map((m) => moduleOf(save, m))), chip: b.chip }))}` })),
        el('div', { class: 'cable small' }, ...b.modules.map((m) => plug(moduleOf(save, m)))),
        el('div', { class: 'links' }, plain(T.wearBuild, () => menu.act((s) => wearBuild(s, id, i)) && menu.go(agentPage(menu, id))), plain(T.dropBuild, () => menu.act((s) => dropBuild(s, id, i))))))),
      el('div', { class: 'foot' }, action(T.saveBuild, () => menu.act((s) => {
        const names = new Set(s.agents[id].builds.map((b) => b.name));
        return saveBuild(s, id, T.build([1, 2, 3, 4, 5, 6].find((n) => !names.has(T.build(n)))!));
      }))));
  };
  return self;
};
