import { levelId, ZONES, zoneOf, type Zone } from '../content/zones';
import { edit, FAMILY_OF, rankCost } from './agents';
import { isCleared } from './map';
import { squadPower } from './power';
import { openLevels } from './replay';
import type { Result, Save, Slot, Track } from './types';

const goodness = (z: Zone, t: Track): number => (t.kind === 'rank' ? (z.drops.fragments[FAMILY_OF[t.agent]] ?? 0) : z.drops.sets.includes(t.set) ? 1 / z.drops.sets.length + z.drops.odds[3] / 100 : 0);

/** How many fragments or pieces are missing for what is tracked. Null when it is reached, or makes no sense any more. */
export function missing(save: Save, t = save.track): number | null {
  if (!t) return null;
  if (t.kind === 'rank') {
    const cost = rankCost(save.agents[t.agent].rank);
    const left = (cost ?? 0) - save.fragments[FAMILY_OF[t.agent]];
    return left > 0 ? left : null;
  }
  return ([0, 1, 2] as Slot[]).filter((slot) => !save.modules.some((m) => m.set === t.set && m.slot === slot)).length || null;
}
const wanted = (save: Save, t: Track | null): boolean => (missing(save, t) ?? 0) > 0;

/** Battles that drop it and can be played now. Those the squad is strong enough for come first, then the best. */
export function sources(save: Save): string[] {
  const t = save.track;
  if (!t || missing(save) === null) return [];
  const own = squadPower(save);
  return ZONES
    .filter((z) => isCleared(save, z.id))
    .flatMap((z) => ([1, 2, 3] as const).filter((l) => l <= openLevels(save, z.id)).map((l) => levelId(z.id, l)))
    .map((id) => ({ id, good: goodness(zoneOf(id), t), power: zoneOf(id).power }))
    .filter(({ good }) => good > 0)
    .sort((a, b) => Number(own >= b.power) - Number(own >= a.power) || b.good - a.good || b.power - a.power).map(({ id }) => id);
}
/** Pins one upgrade, or none. */
export const track = (save: Save, t: Track | null): Result => (t && !wanted(save, t) ? { ok: false, reason: 'done' } : edit(save, (s) => void (s.track = t)));
/** Takes the pin away once it is reached. */
export const untrack = (draft: Save): void => {
  if (!wanted(draft, draft.track)) draft.track = null;
};
