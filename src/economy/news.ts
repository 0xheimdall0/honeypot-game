import { edit } from './agents';
import { INTERCEPT, OPENS } from '../content/balance';
import { isCleared } from './map';
import type { Save } from './types';

/** What opens after the first steps, in this order. Only one is ever new at a time. */
export const SYSTEMS = ['replay', 'track', 'threat', 'away', 'intercept', 'endless'] as const;
export type SystemId = (typeof SYSTEMS)[number];

const READY: Record<SystemId, (save: Save) => boolean> = {
  replay: (s) => Object.values(s.zones).some((z) => z.stars.every(Boolean)),
  track: (s) => isCleared(s, OPENS.track),
  threat: (s) => isCleared(s, OPENS.threat),
  away: (s) => isCleared(s, OPENS.away),
  intercept: (s) => isCleared(s, OPENS.intercept) && s.signals >= INTERCEPT.cost,
  endless: (s) => isCleared(s, OPENS.endless),
};
const known = (save: Save, system: SystemId): boolean => save.seen.includes(`open.${system}`);
/** The system to tell the player about now, or null. */
export const news = (save: Save): SystemId | null => SYSTEMS.find((x) => !known(save, x) && READY[x](save)) ?? null;
export const isOpen = (save: Save, system: SystemId): boolean => known(save, system) || news(save) === system;
/** The player has read about it. */
export const told = (save: Save, system: SystemId): Save => {
  const r = edit(save, (s) => void (known(s, system) || s.seen.push(`open.${system}`)));
  return r.ok ? r.save : save;
};
