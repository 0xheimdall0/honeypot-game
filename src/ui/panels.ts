import { BATTLE } from '../content/balance';
import { ENEMY_TEXT, NETWORK_TEXT, UI_TEXT as T } from '../content/text';
import { enemyShape, svg } from '../render/shapes';
import type { BattleDef, BattleState, EnemyKind } from '../sim/types';
import { el } from './dom';

const enemyIcon = (kind: EnemyKind): HTMLElement => {
  const icon = el('span', { class: 'enemy' });
  icon.innerHTML = svg(enemyShape(kind), 34);
  return icon;
};
const action = (label: string, onclick: () => void): HTMLElement => el('button', { class: 'action', type: 'button', onclick }, el('span', { textContent: label }));

export function briefing(def: BattleDef, start: () => void, speedTest: () => void, version: string): HTMLElement {
  const kinds = def.waves.flat().map((g) => g.kind).filter((k, i, all) => all.indexOf(k) === i && k !== 'controller');
  return el('section', { class: 'panel' },
    el('h1', { textContent: NETWORK_TEXT[def.network.id]! }),
    el('p', { class: 'quiet', textContent: T.expect }),
    el('ul', {}, ...kinds.map((k) => el('li', {}, enemyIcon(k), el('div', {}, el('b', { textContent: ENEMY_TEXT[k].name }), el('span', { textContent: ENEMY_TEXT[k].what }))))),
    el('div', { class: 'foot' }, action(T.start, start), el('div', { class: 'small' }, el('button', { class: 'plain', type: 'button', textContent: T.speedTest, onclick: speedTest }), el('span', { id: 'version', textContent: version }))));
}

/** One concrete suggestion, about what hurt the most. */
export function suggestion(state: BattleState): string {
  const worst = (Object.entries(state.stats.coreDamage) as [EnemyKind, number][]).sort((a, b) => b[1] - a[1])[0];
  if (worst) return ENEMY_TEXT[worst[0]].tip;
  return state.stats.wormCopies ? T.starTip : T.perfect;
}

export function result(state: BattleState, again: () => void): HTMLElement {
  const won = state.phase === 'won';
  const stars = [won, won && state.core === BATTLE.core, won && state.stats.wormCopies === 0];
  const leaks = (Object.entries(state.stats.coreDamage) as [EnemyKind, number][]).sort((a, b) => b[1] - a[1]);
  return el('section', { class: `panel ${won ? 'won' : 'lost'}` },
    el('h1', { textContent: won ? T.won : T.lost }),
    el('ul', { class: 'stars' }, ...stars.map((got, i) => {
      const mark = el('i', { ariaLabel: got ? T.done : T.notDone });
      mark.setAttribute('role', 'img');
      return el('li', { class: got ? 'got' : '' }, mark, el('span', { textContent: T.stars[i]! }));
    })),
    el('p', { class: 'quiet', textContent: leaks.length ? T.through : T.nothing }),
    el('ul', {}, ...leaks.map(([k, n]) => el('li', {}, enemyIcon(k), el('div', {}, el('b', { textContent: ENEMY_TEXT[k].name }), el('span', { textContent: T.damage(n) }))))),
    el('p', { class: 'tip', textContent: suggestion(state) }),
    el('div', { class: 'foot' }, action(won ? T.again : T.retry, again)));
}
