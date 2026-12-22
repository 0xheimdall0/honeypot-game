import { OPENS } from '../content/balance';
import { levelId, type Level } from '../content/zones';
import { edit } from './agents';
import { emptyLoot, payWin, zoneSave } from './loot';
import { isCleared } from './map';
import type { Loot, Save } from './types';

/** How far up a zone can be played: level 2 after a win, level 3 after a win on level 2. */
export function openLevels(save: Save, zone: string): Level {
  if (!isCleared(save, OPENS.threat) || !zoneSave(save, zone).wins) return 1;
  return zoneSave(save, levelId(zone, 2)).wins ? 3 : 2;
}
export const canReplay = (save: Save, zone: string): boolean => !save.battle && save.replays > 0 && zoneSave(save, zone).stars.every(Boolean);

/** The full loot of a zone with 3 stars, at once. */
export function replay(save: Save, zone: string): { save: Save; loot: Loot } | null {
  if (!canReplay(save, zone)) return null;
  const loot = emptyLoot(true);
  const next = edit(save, (s) => {
    s.replays--;
    payWin(s, zone, loot);
  });
  return next.ok ? { save: next.save, loot } : null;
}
