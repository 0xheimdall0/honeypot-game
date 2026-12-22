import { AGENT_TEXT, ENEMY_TEXT, handlers } from '../content/text';
import { CHALLENGE_TEXT, MENU as T, RARITY_TEXT, SET_TEXT } from '../content/growth-text';
import { baseOf, enemiesOf, levelId, levelOf, LEVELS, zoneOf, type Zone } from '../content/zones';
import { isOpen } from '../economy/news';
import { canReplay, openLevels, replay } from '../economy/replay';
import { lootList } from './panels';
import { winsToRare, zoneSave } from '../economy/loot';
import type { AgentId, EnemyKind } from '../sim/types';
import type { Step } from '../economy/next';
import { agentPower, squadPower } from '../economy/power';
import type { Family } from '../economy/types';
import { enemyIcon } from './enemy';
import { agentPage } from './agent';
import { el } from './dom';
import { action, fragmentIcon, glyph, page, plain, squad, topBar, type Menu, type Screen } from './menu';
import { modulePage } from './modules';
import { MAP_TEXT, nameOf } from '../content/story';
import { nodeOf, setSquad, slots } from '../economy/map';
import { suggestSquad } from '../economy/squad';
import { homePage } from './map';
import { placePage } from './place';

const fragmentsOf = (zone: Zone): [Family, number][] => Object.entries(zone.drops.fragments) as [Family, number][];

/** Opens the page where a suggested step happens. */
export function follow(menu: Menu, step: Step): void {
  if (step.kind === 'practice') menu.practice(step.agent);
  else if (step.kind === 'fight') menu.go(zonePage(menu, step.zone));
  else if (step.kind === 'place') menu.go(step.scan ? homePage(menu, step.id, 'scan') : nodeOf(step.id)!.kind === 'battle' ? zonePage(menu, step.id) : placePage(menu, step.id));
  else if (step.kind === 'plus') menu.go(modulePage(menu, step.module, agentPage(menu, step.agent), step.agent));
  else menu.go(agentPage(menu, step.agent));
}
export function stepText(step: Step): string {
  if (step.kind === 'fight') return T.fight(nameOf(step.zone));
  if (step.kind !== 'place') return T.step[step.kind](AGENT_TEXT[step.agent].name);
  if (step.scan) return MAP_TEXT.scan(nameOf(step.id));
  return nodeOf(step.id)!.kind === 'battle' ? T.fight(nameOf(step.id)) : MAP_TEXT.enter(nameOf(step.id));
}

/** Who of my agents is good against this enemy. */
function helpers(menu: Menu, kind: EnemyKind): HTMLElement | null {
  const who = handlers(kind, menu.store.save.found).slice(0, 2);
  const row = el('span', { class: 'helpers' }, ...who.map((a) => glyph(a, menu.store.save.agents[a].rank, 30)));
  row.setAttribute('role', 'img');
  row.ariaLabel = T.handledBy(who.map((a) => AGENT_TEXT[a].name).join(', '));
  return who.length ? row : null;
}

/** What a Replay gave, with one more in thumb reach. */
function replayPage(menu: Menu, id: string): void {
  const got = replay(menu.store.save, id);
  if (!got) return menu.go(zonePage(menu, id));
  menu.store.act(() => ({ ok: true, save: got.save }));
  menu.go(() => {
    const { save } = menu.store;
    return page('ask', topBar(menu, [T.back, zonePage(menu, id)]), el('div', { class: 'middle' }, el('h1', { textContent: T.replayed }), lootList(got.loot)),
      el('div', { class: 'foot' }, canReplay(save, id) && action(T.replayAgain(save.replays), () => replayPage(menu, id)), action(T.network, () => menu.go(homePage(menu)), true)));
  });
}
/** The threat levels of a place, once there is more than one. */
function levels(menu: Menu, id: string): HTMLElement | null {
  const most = openLevels(menu.store.save, baseOf(id));
  if (most === 1 || !isOpen(menu.store.save, 'threat')) return null;
  return el('div', { class: 'choice' }, ...LEVELS.filter((l) => l <= most).map((l) => {
    const b = el('button', { type: 'button', class: l === levelOf(id) ? 'on' : '', textContent: T.levelOfZone(l), onclick: () => menu.go(zonePage(menu, levelId(id, l))) });
    b.ariaPressed = String(l === levelOf(id));
    return b;
  }));
}

/** Before a battle: who comes, how strong they are, and exactly what can drop. */
export const zonePage = (menu: Menu, id: string): Screen => () => {
  const { save } = menu.store;
  const zone = zoneOf(id);
  const kinds = enemiesOf(zone);
  const best = suggestSquad(save, zone);
  const differs = !save.battle && [...best].sort().join() !== [...save.squad].sort().join();
  const toggle = (a: AgentId): void => void menu.act((s) => setSquad(s, s.squad.includes(a) ? s.squad.filter((x) => x !== a) : [...s.squad, a]));
  const own = squadPower(save);
  const stars = zoneSave(save, id).stars;
  const { drops } = zone;
  return page('brief', topBar(menu, [T.network, homePage(menu)]),
    el('div', { class: 'scroll' },
      el('h1', { textContent: nameOf(baseOf(id)) }),
      !save.battle && levels(menu, id),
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
    el('div', { class: 'foot' },
      !save.battle && el('div', { class: 'choose' }, el('p', { class: 'quiet', textContent: T.squad(save.squad.length, slots(save)) }), differs && plain(T.suggested, () => void menu.act((s) => setSquad(s, best)))),
      !save.battle && squad(menu, null, toggle, (a) => `${AGENT_TEXT[a].name} ${agentPower(save, a)}`, save.squad),
      save.battle ? action(T.resume(save.battle.state.wave + 1), menu.resume) : action('Start', () => menu.fight(id)),
      isOpen(save, 'replay') && canReplay(save, id) && el('div', { class: 'links' }, plain(T.replay(save.replays), () => replayPage(menu, id)))));
};
