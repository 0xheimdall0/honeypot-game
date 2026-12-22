import { enemyShape, svg } from '../render/shapes';
import type { EnemyKind } from '../sim/types';
import { el } from './dom';

export const enemyIcon = (kind: EnemyKind): HTMLElement => {
  const icon = el('span', { class: 'enemy' });
  icon.innerHTML = svg(enemyShape(kind), 34);
  return icon;
};
