import { AGENT_TEXT, ENEMY_TEXT, handlers } from '../content/text';
import { CHALLENGE_TEXT, FAMILY_TEXT, MENU as T, RARITY_TEXT, SET_TEXT } from '../content/growth-text';
import { ZONES, zoneOf, type Zone } from '../content/zones';
import { rewardFor, isOpen, winsToRare, zoneSave } from '../economy/loot';
import { AGENT_IDS } from '../economy/agents';
import type { EnemyKind } from '../sim/types';
import { nextStep, systems, type Step } from '../economy/next';
import { squadPower } from '../economy/power';
import type { Family } from '../economy/types';
import { enemyIcon } from './enemy';
import { agentPage } from './agent';
import { el } from './dom';
import { action, confirm, fragmentIcon, glyph, page, plain, squad, topBar, type Menu, type Screen } from './menu';
import { moduleList, modulePage } from './modules';
import { settingsPage } from './settings';

export function starRow(stars: readonly boolean[]): HTMLElement {
  const row = el('span', { class: 'marks' }, ...stars.map((s) => el('i', { class: s ? 'got' : '' })));
  row.setAttribute('role', 'img');
  row.ariaLabel = `${stars.filter(Boolean).length} of 3 stars`;
  return row;
}
const fragmentsOf = (zone: Zone): [Family, number][] => Object.entries(zone.drops.fragments) as [Family, number][];

/** Opens the page where a suggested step happens. */
export function follow(menu: Menu, step: Step): void {
  if (step.kind === 'practice') menu.practice(step.agent);
  else if (step.kind === 'fight') menu.go(zonePage(menu, step.zone));
  else if (step.kind === 'plus') menu.go(modulePage(menu, step.module, agentPage(menu, step.agent), step.agent));
  else menu.go(agentPage(menu, step.agent));
}
export const stepText = (step: Step): string => (step.kind === 'fight' ? T.fight(zoneOf(step.zone).name) : T.step[step.kind](AGENT_TEXT[step.agent].name));

export const homePage = (menu: Menu): Screen => () => {
  const { save } = menu.store;
  const step = nextStep(save);
  const open = systems(save);
  const row = (zone: Zone): HTMLElement => {
    const ready = isOpen(save, zone.id);
    const button = el('button', { class: `zone ${ready ? '' : 'shut'}`, type: 'button', onclick: () => (ready ? menu.go(zonePage(menu, zone.id)) : menu.say(T.locked)) },
      el('i', { class: 'node' }),
      el('span', { class: 'what' }, el('b', { textContent: zone.name }), el('small', {}, ...fragmentsOf(zone).map(([f]) => el('span', {}, fragmentIcon(f), FAMILY_TEXT[f])))),
      el('span', { class: 'side' }, el('small', { textContent: T.power(zone.power) }), starRow(zoneSave(save, zone.id).stars)));
    return el('li', { class: step.kind === 'fight' && step.zone === zone.id ? 'next' : '' }, button);
  };
  const news = (['modules', 'ranks', 'levels'] as const).find((k) => open[k] && !save.seen.includes(`system.${k}`));
  const back = homePage(menu);
  return page('home', topBar(menu, null),
    el('ol', { class: 'zones scroll' }, ...ZONES.map(row)),
    !!news && el('p', { class: 'news', textContent: T.news[news] }),
    el('div', { class: 'foot' },
      save.battle ? action(T.resume(save.battle.state.wave + 1), menu.resume) : action(stepText(step), () => follow(menu, step)),
      el('div', { class: 'links' },
        save.battle && plain(T.giveUp, () => menu.go(confirm(menu, T.giveUpTitle, T.giveUpText, T.giveUp, back, () => {
          const paid = rewardFor(menu.store.save, { won: false, stars: [false, false, false], wavesCleared: menu.store.save.battle?.state.wave ?? 0 });
          if (paid) menu.store.act(() => ({ ok: true, save: paid.save }));
          menu.go(back);
        }))),
        open.modules && plain(T.modules, () => menu.go(moduleList(menu))),
        plain(T.settings, () => menu.go(settingsPage(menu)))),
      open.levels && squad(menu, null, (a) => menu.go(agentPage(menu, a)))));
};

/** Who of my agents is good against this enemy. */
function helpers(menu: Menu, kind: EnemyKind): HTMLElement | null {
  const who = handlers(kind, AGENT_IDS).slice(0, 2);
  const row = el('span', { class: 'helpers' }, ...who.map((a) => glyph(a, menu.store.save.agents[a].rank, 30)));
  row.setAttribute('role', 'img');
  row.ariaLabel = T.handledBy(who.map((a) => AGENT_TEXT[a].name).join(', '));
  return who.length ? row : null;
}

/** Before a battle: who comes, how strong they are, and exactly what can drop. */
export const zonePage = (menu: Menu, id: string): Screen => () => {
  const { save } = menu.store;
  const zone = zoneOf(id);
  const kinds = zone.battle.waves.flat().map((g) => g.kind).filter((k, i, all) => all.indexOf(k) === i && k !== 'controller');
  const own = squadPower(save);
  const stars = zoneSave(save, id).stars;
  const { drops } = zone;
  return page('brief', topBar(menu, [T.network, homePage(menu)]),
    el('div', { class: 'scroll' },
      el('h1', { textContent: zone.name }),
      el('p', { class: 'quiet' }, T.recommended(zone.power), el('b', { class: own >= zone.power ? 'mine' : 'short', textContent: String(own) }), '.'),
      el('p', { class: 'quiet split' }, T.whoComes, el('span', { textContent: T.whoHelps })),
      el('ul', { class: 'enemies' }, ...kinds.map((k) => el('li', {}, enemyIcon(k), el('div', {}, el('b', { textContent: ENEMY_TEXT[k].name }), el('span', { textContent: ENEMY_TEXT[k].what })), helpers(menu, k)))),
      el('ul', { class: 'stars' }, ...['Win the battle', 'The Core takes no damage', CHALLENGE_TEXT[zone.challenge].star].map((t, i) => el('li', { class: stars[i] ? 'got' : '' }, el('i'), el('span', { textContent: t })))),
      el('h2', { textContent: T.perWin }),
      el('p', { class: 'drops' }, el('span', { textContent: T.cycles(drops.cycles) }), el('span', { textContent: T.scrap(drops.scrap) }), ...fragmentsOf(zone).map(([f, n]) => el('span', {}, fragmentIcon(f), T.fragments(n, f)))),
      el('h2', { textContent: T.canDrop }),
      el('ul', { class: 'odds' }, ...drops.odds.map((o, r) => {
        const bar = el('i');
        bar.style.height = `${Math.max(o * 0.44, o ? 2 : 0)}px`;
        return el('li', { class: o ? '' : 'none' }, bar, el('b', { textContent: `${o}%` }), el('span', { textContent: RARITY_TEXT[r]! }));
      })),
      el('p', { class: 'quiet', textContent: `${T.sets(drops.sets.map((x) => SET_TEXT[x].name).join(', ').replace(/, ([^,]+)$/, ' and $1'))}. ${T.luck(winsToRare(save, id))}` })),
    el('div', { class: 'foot' }, save.battle ? action(T.resume(save.battle.state.wave + 1), menu.resume) : action('Start', () => menu.fight(id))));
};
