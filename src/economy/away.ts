import { AWAY } from '../content/balance';
import { ZONES } from '../content/zones';
import { edit } from './agents';
import { zoneSave } from './loot';
import { isOpen } from './news';
import type { Save } from './types';

const HOUR = 3_600_000;

/** The app is closing: from now on it counts. */
export const leave = (save: Save, now: number): Save => (Number.isSafeInteger(now) && now >= 0 ? { ...save, away: { since: now } } : save);

/** What the agents gathered since the app was last open. Reading the time is up to the caller. A clock that was set back only starts the count again. */
export function collect(save: Save, now: number): { save: Save; cycles: number; scrap: number } {
  const nothing = { save, cycles: 0, scrap: 0 };
  if (!Number.isSafeInteger(now) || now < 0) return nothing;
  const { since } = save.away;
  const hours = Math.min(AWAY.hours, (now - since) / HOUR);
  const best = ZONES.filter((z) => zoneSave(save, z.id).wins).at(-1);
  const counts = since > 0 && hours >= 0 && best && isOpen(save, 'away');
  if (counts && hours * 60 < AWAY.minutes) return nothing;
  const share = counts ? (AWAY.wins * hours) / AWAY.hours : 0;
  const [cycles, scrap] = [Math.floor((best?.drops.cycles ?? 0) * share), Math.floor((best?.drops.scrap ?? 0) * share)];
  const next = edit(save, (s) => {
    s.away.since = now;
    s.cycles += cycles;
    s.scrap += scrap;
  });
  return next.ok ? { save: next.save, cycles, scrap } : nothing;
}
