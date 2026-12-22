import { GROWTH } from '../content/balance';
import type { AgentId } from '../sim/types';
import type { AgentSave, Chip, Family, Reason, Result, Save } from './types';

export const AGENT_IDS: readonly AgentId[] = ['lintel', 'tine', 'murmur', 'hasp', 'vesper'];
export const FAMILIES: readonly Family[] = ['firewall', 'hunter', 'decoy', 'crypto', 'ghost'];
export const FAMILY_OF: Record<AgentId, Family> = { lintel: 'firewall', tine: 'hunter', murmur: 'decoy', hasp: 'crypto', vesper: 'ghost' };
export const SAVE_VERSION = 3;

export const newAgent = (): AgentSave => ({ level: 1, rank: 1, chip: null, modules: [null, null, null], builds: [], spentCycles: 0, spentFragments: 0 });
export function newGame(seed: number): Save {
  return {
    version: SAVE_VERSION, rng: seed | 0, cycles: 0, scrap: 0,
    fragments: { firewall: 0, hunter: 0, decoy: 0, crypto: 0, ghost: 0 },
    agents: { lintel: newAgent(), tine: newAgent(), murmur: newAgent(), hasp: newAgent(), vesper: newAgent() },
    modules: [], nextModule: 1, zones: {}, reroll: null, battle: null, seen: [],
    map: { cleared: ['home'], scanned: [], uncovered: [], choices: {} }, found: ['tine', 'lintel'], squad: ['tine', 'lintel'],
    signals: 0, replays: 0, track: null, variants: { owned: [], worn: {}, dry: 0 },
    away: { since: 0 }, run: null, records: {},
  };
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
/** Gives back every Cycle and fragment. Modules and saved builds stay. */
export const resetAgent = (save: Save, agent: AgentId): Result => edit(save, (s) => {
  const a = s.agents[agent];
  s.cycles += a.spentCycles;
  s.fragments[FAMILY_OF[agent]] += a.spentFragments;
  Object.assign(a, { level: 1, rank: 1, chip: null, spentCycles: 0, spentFragments: 0 });
  if (s.track?.kind === 'rank' && s.track.agent === agent && s.fragments[FAMILY_OF[agent]] >= rankCost(1)!) s.track = null;
});
