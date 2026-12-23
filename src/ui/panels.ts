import { sfx } from '../app/sound';
import { ENEMY_TEXT, UI_TEXT as T } from '../content/text';
import { CHALLENGE_TEXT, MENU, SLOT_TEXT } from '../content/growth-text';
import { zoneOf } from '../content/zones';
import { isOpen } from '../economy/news';
import { nextStep, type Step } from '../economy/next';
import type { BattleResult, Family, Loot, Save } from '../economy/types';
import type { BattleState, EnemyKind } from '../sim/types';
import { el } from './dom';
import { enemyIcon } from './enemy';
import { stepText } from './brief';
import { action, fragmentIcon, mainText, moduleName, plug } from './menu';

/** One concrete suggestion, about what hurt the most. */
export function suggestion(state: BattleState, zone: string, stars: BattleResult['stars']): string | null {
  const worst = (Object.entries(state.stats.coreDamage) as [EnemyKind, number][]).sort((a, b) => b[1] - a[1])[0];
  if (worst) return ENEMY_TEXT[worst[0]].tip;
  return stars[2] ? null : CHALLENGE_TEXT[zoneOf(zone).challenge].tip;
}

export function lootList(loot: Loot, extra: string[] = []): HTMLElement {
  const families = Object.entries(loot.fragments) as [Family, number][];
  const items = [
    ...(loot.cycles ? [el('span', { textContent: MENU.cycles(loot.cycles) }), el('span', { textContent: MENU.scrap(loot.scrap) })] : []),
    ...families.map(([f, n]) => el('span', {}, fragmentIcon(f), MENU.fragments(n, f))),
    ...extra.map((t) => el('span', { textContent: t })),
  ];
  const m = loot.module;
  if (m) sfx(`find${m.rarity}`, { after: 0.55 });
  const box = el('div', { class: 'loot' },
    items.length ? el('p', { class: 'quiet', textContent: loot.won ? MENU.loot : MENU.half }) : null,
    el('p', { class: 'drops' }, ...items),
    m && el('div', { class: `find r${m.rarity}` }, plug(m), el('div', {}, el('b', { textContent: moduleName(m) }), el('span', { textContent: `${SLOT_TEXT[m.slot]}, ${mainText(m)}` }), loot.lucky && el('small', { class: 'quiet', textContent: MENU.lucky }))));
  // A tap anywhere skips the reveal.
  box.onanimationstart = () => addEventListener('pointerdown', () => box.classList.add('shown'), { once: true, capture: true });
  return box;
}

export function result(state: BattleState, zone: string, stars: BattleResult['stars'], loot: Loot, save: Save, on: { again(): void; home(): void; follow(step: Step): void }): HTMLElement {
  const { won } = loot;
  const leaks = (Object.entries(state.stats.coreDamage) as [EnemyKind, number][]).sort((a, b) => b[1] - a[1]);
  const step = nextStep(save);
  const tip = suggestion(state, zone, stars);
  // After a loss the first button tries again, unless there is something to grow.
  const spend = step.kind === 'place' ? step.id !== zone || step.scan : step.kind !== 'fight' || (won && step.zone !== zone);
  const names = ['Win the battle', 'The Core takes no damage', CHALLENGE_TEXT[zoneOf(zone).challenge].star];
  return el('section', { class: `panel ${won ? 'won' : 'lost'}` },
    el('h1', { textContent: won ? T.won : T.lost }),
    won && el('ul', { class: 'stars' }, ...stars.map((got, i) => {
      const mark = el('i', { ariaLabel: got ? T.done : T.notDone });
      mark.setAttribute('role', 'img');
      return el('li', { class: got ? 'got' : '' }, mark, el('span', { textContent: names[i]! }));
    })),
    lootList(loot, [loot.replays && isOpen(save, 'replay') ? MENU.replays(loot.replays) : '', loot.signals && isOpen(save, 'intercept') ? MENU.signals(loot.signals) : ''].filter(Boolean)),
    leaks.length ? el('div', { class: 'leaks' }, el('p', { class: 'quiet', textContent: T.through }), el('ul', {}, ...leaks.map(([k, n]) => {
      const item = el('li', {}, enemyIcon(k), el('span', { textContent: T.damage(n) }));
      item.title = ENEMY_TEXT[k].name;
      item.ariaLabel = `${ENEMY_TEXT[k].name}, ${T.damage(n)}`;
      return item;
    }))) : null,
    tip && el('p', { class: 'tip', textContent: tip }),
    el('div', { class: 'foot' },
      spend ? action(stepText(step), () => on.follow(step)) : null,
      action(won ? T.again : T.retry, on.again, spend),
      el('div', { class: 'links' }, el('button', { class: 'plain', type: 'button', textContent: MENU.network, onclick: on.home }))));
}
