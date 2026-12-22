import type { REAL } from '../content/help';
import { enemiesOf, ZONES } from '../content/zones';
import type { Save } from './types';

export type Known = keyof typeof REAL;
/** Every kind of enemy the player has fought, in the order of the story. */
export function metEnemies(save: Save): Known[] {
  const fought = ZONES.filter((z) => save.zones[z.id] || save.battle?.zone === z.id);
  return [...new Set(fought.flatMap(enemiesOf))] as Known[];
}
