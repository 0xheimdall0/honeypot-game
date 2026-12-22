import type { REAL } from '../content/help';
import { enemiesOf, ZONES } from '../content/zones';
import type { Save } from './types';

export type Known = keyof typeof REAL;
/** Every kind of enemy the player has fought, won or lost, in the order of the story. Older saves only know what was won. */
export function metEnemies(save: Save): Known[] {
  const won = new Set(ZONES.filter((z) => save.zones[z.id]).flatMap(enemiesOf));
  return [...new Set(ZONES.flatMap(enemiesOf))].filter((k) => won.has(k) || save.seen.includes(`met.${k}`)) as Known[];
}
