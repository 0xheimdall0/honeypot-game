import { GROWTH } from '../content/balance';
import { FIRST_SLOTS, SLOT_NODES } from '../content/map';
import type { AgentId } from '../sim/types';
import type { AgentSave, Chip, Family, Reason, Result, Save } from './types';

export const AGENT_IDS: readonly AgentId[] = ['lintel', 'tine', 'murmur', 'hasp', 'vesper', 'cinder', 'sleet', 'rime', 'moth', 'foil', 'eddy', 'splice', 'bollard', 'plumb', 'wick'];
export const FAMILIES: readonly Family[] = ['firewall', 'hunter', 'decoy', 'crypto', 'ghost'];
export const FAMILY_OF: Record<AgentId, Family> = { lintel: 'firewall', tine: 'hunter', murmur: 'decoy', hasp: 'crypto', vesper: 'ghost', cinder: 'firewall', sleet: 'hunter', rime: 'crypto', moth: 'ghost', foil: 'decoy', eddy: 'decoy', splice: 'crypto', bollard: 'firewall', plumb: 'hunter', wick: 'ghost' };
export const SAVE_VERSION = 4;

export const newAgent = (): AgentSave => ({ level: 1, rank: 1, chip: null, modules: [null, null, null], builds: [], spentCycles: 0, spentFragments: 0, joined: { level: 1, rank: 1 } });
export function newGame(seed: number): Save {
  return {
    version: SAVE_VERSION, rng: seed | 0, cycles: 0, scrap: 0,
    fragments: { firewall: 0, hunter: 0, decoy: 0, crypto: 0, ghost: 0 },
    agents: Object.fromEntries(AGENT_IDS.map((id) => [id, newAgent()])) as Save['agents'],
    modules: [], nextModule: 1, zones: {}, reroll: null, battle: null, seen: [],
    map: { cleared: ['home'], scanned: [], uncovered: [], choices: {} }, found: ['tine', 'lintel'], squad: ['tine', 'lintel'],
    signals: 0, replays: 0, track: null, variants: { owned: [], worn: {}, dry: 0 },
    away: { since: 0 }, run: null, records: {},
  };
}

/** Where an agent starts that is found now: a little behind the strongest who fit in a squad, so it is useful and there is still something to do. Who is in the squad right now doesn't matter: a squad of one would bring free levels. */
export function joinAs(save: Save): AgentSave['joined'] {
  const most = FIRST_SLOTS + SLOT_NODES.filter((id) => save.map.cleared.includes(id)).length;
  const mean = (of: 'level' | 'rank'): number => {
    const best = save.found.map((a) => save.agents[a][of]).sort((a, b) => b - a).slice(0, most);
    return best.reduce((sum, n) => sum + n, 0) / best.length;
  };
  return { level: Math.max(1, Math.round(mean('level')) - GROWTH.joinBehind), rank: Math.floor(mean('rank')) };
}

export const no = (reason: Reason): Result => ({ ok: false, reason });
/** Works on a copy, so a refused or interrupted action never half changes a save. The stored battle is shared: nothing here edits it. */
export function edit(save: Save, change: (draft: Save) => Reason | void): Result {
  const draft: Save = { ...structuredClone({ ...save, battle: null }), battle: save.battle };
  const reason = change(draft);
  return reason ? no(reason) : { ok: true, save: draft };
}

/** Cycles for the next level, or null at the end. */
export function levelCost(level: number): number | null {
  const { base, step, curve, steep } = GROWTH.levelCost;
  return level >= GROWTH.maxLevel ? null : Math.floor(base + level * step + level * level * (curve + level * steep));
}
export const rankCost = (rank: number): number | null => GROWTH.rankCost[rank - 1] ?? null;

export const levelUp = (save: Save, agent: AgentId): Result => edit(save, (s) => {
  const a = s.agents[agent];
  const cost = levelCost(a.level);
  if (cost === null) return 'max';
  if (s.cycles < cost) return 'cycles';
  s.cycles -= cost;
  a.spentCycles += cost;
  a.level++;
});
export const rankUp = (save: Save, agent: AgentId): Result => edit(save, (s) => {
  const a = s.agents[agent];
  const cost = rankCost(a.rank);
  if (cost === null) return 'max';
  if (s.fragments[FAMILY_OF[agent]] < cost) return 'fragments';
  s.fragments[FAMILY_OF[agent]] -= cost;
  a.spentFragments += cost;
  a.rank++;
  if (s.track?.kind === 'rank' && s.track.agent === agent) s.track = null;
});
export const setChip = (save: Save, agent: AgentId, chip: Chip): Result => edit(save, (s) => {
  if (s.agents[agent].level < GROWTH.chipLevel) return 'level';
  s.agents[agent].chip = chip;
});
/** Gives back every Cycle and fragment that was spent. Modules and saved builds stay. */
export const resetAgent = (save: Save, agent: AgentId): Result => edit(save, (s) => {
  const a = s.agents[agent];
  s.cycles += a.spentCycles;
  s.fragments[FAMILY_OF[agent]] += a.spentFragments;
  Object.assign(a, { ...a.joined, chip: null, spentCycles: 0, spentFragments: 0 });
  if (s.track?.kind === 'rank' && s.track.agent === agent && s.fragments[FAMILY_OF[agent]]   >= (rankCost(a.rank) ?? Infinity)) s.track = null;
});
