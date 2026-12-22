import { FIRST_SLOTS, LEADS, MAP, SLOT_NODES, type MapNode, type RegionId } from '../content/map';
import type { AgentId } from '../sim/types';
import { edit, joinAs, no } from './agents';
import type { Result, Save } from './types';

const byId = new Map(MAP.map((n) => [n.id, n]));
const around = new Map(MAP.map((n) => [n.id, MAP.filter((o) => n.links.includes(o.id) || o.links.includes(n.id))]));
export const nodeOf = (id: string): MapNode | undefined => byId.get(id);
export const neighbours = (id: string): readonly MapNode[] => around.get(id) ?? [];

export const isCleared = (save: Save, id: string): boolean => save.map.cleared.includes(id);
export const isScanned = (save: Save, id: string): boolean => save.map.scanned.includes(id);
export function isVisible(save: Save, id: string): boolean {
  const n = nodeOf(id);
  if (!n) return false;
  return n.kind === 'home' || isCleared(save, id) || save.map.uncovered.includes(id) || (!n.hidden && neighbours(id).some((o) => isScanned(save, o.id)));
}
/** Hidden places of a region that nobody has found yet. */
export const stillHidden = (save: Save, region: RegionId): number => MAP.filter((n) => n.region === region && n.hidden && !isVisible(save, n.id)).length;

/** Looks around from a cleared place. Some places have to be looked at twice. */
export const scan = (save: Save, id: string): Result => {
  if (!isVisible(save, id)) return no('dark');
  if (!isCleared(save, id)) return no('notCleared');
  if (!isScanned(save, id)) return edit(save, (s) => void s.map.scanned.push(id));
  const secret = neighbours(id).find((n) => n.hidden === 'rescan' && !isVisible(save, n.id));
  return secret ? uncover(save, secret.id) : no('done');
};
export const uncover = (save: Save, id: string): Result => {
  if (!nodeOf(id)?.hidden || !neighbours(id).some((n) => isVisible(save, n.id))) return no('dark');
  if (isVisible(save, id)) return no('done');
  return edit(save, (s) => void s.map.uncovered.push(id));
};

/** An agent joins: grown almost as far as the squad, and part of it when there is room. */
export function found(s: Save, agent: AgentId): void {
  if (s.found.includes(agent)) return;
  const joined = joinAs(s);
  Object.assign(s.agents[agent], { ...joined, joined });
  s.found.push(agent);
  if (s.squad.length < slots(s)) s.squad.push(agent);
}
/** Finishes a place without a battle: its reward, its agent and what was decided, all in one new save. */
export const clear = (save: Save, id: string, choice?: string): Result => {
  const n = nodeOf(id);
  if (!n || !isVisible(save, id)) return no('dark');
  if (n.kind === 'battle') return no('notCleared');
  if (isCleared(save, id)) return no('done');
  if (n.options && !n.options.some((o) => o === choice)) return no('missing');
  return edit(save, (s) => {
    s.map.cleared.push(id);
    if (n.options) s.map.choices[id] = choice!;
    s.cycles += n.reward?.cycles ?? 0;
    s.scrap += n.reward?.scrap ?? 0;
    if (n.agent) found(s, n.agent);
  });
};
/** A battle was won here. */
export const winNode = (save: Save, id: string): Save =>
  isCleared(save, id) || !nodeOf(id) ? save : { ...save, map: { ...save.map, cleared: [...save.map.cleared, id] } };

export const slotsOf = (map: Save['map']): number => FIRST_SLOTS + SLOT_NODES.filter((id) => map.cleared.includes(id)).length;
export const slots = (save: Save): number => slotsOf(save.map);
export const setSquad = (save: Save, agents: AgentId[]): Result => {
  if (agents.length > slots(save)) return no('noPlace');
  if (!agents.length) return no('notEmpty');
  if (new Set(agents).size !== agents.length || ![...agents].every((a) => save.found.includes(a))) return no('missing');
  return edit(save, (s) => void (s.squad = [...agents]));
};

/** What is still to be found, for whoever has read the last page. */
export const leftOver = (save: Save): { stars: number; hidden: number } => ({
  stars: MAP.filter((n) => n.kind === 'battle').reduce((sum, n) => sum + 3 - (save.zones[n.id]?.stars.filter(Boolean).length ?? 0), 0),
  hidden: MAP.filter((n) => n.hidden && !isCleared(save, n.id)).length,
});

export interface Lead {
  id: string;
  /** Look around from here, instead of going in. */
  scan: boolean;
}
/** Where to go next. First the story, then whatever was left behind. Null when everything in sight is done. */
export function lead(save: Save): Lead | null {
  const next = LEADS.find((id) => !isCleared(save, id));
  if (next) {
    if (isVisible(save, next)) return { id: next, scan: false };
    const from = neighbours(next).find((n) => isCleared(save, n.id));
    if (from) return { id: from.id, scan: true };
  }
  const left = MAP.find((n) => isVisible(save, n.id) && !isCleared(save, n.id));
  if (left) return { id: left.id, scan: false };
  const dark = MAP.find((n) => isCleared(save, n.id) && !isScanned(save, n.id) && neighbours(n.id).some((o) => !o.hidden && !isVisible(save, o.id)));
  return dark ? { id: dark.id, scan: true } : null;
}
