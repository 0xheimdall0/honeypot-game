import { GROWTH, MODULE } from '../content/balance';
import { random } from '../sim/rng';
import type { AgentId } from '../sim/types';
import { AGENT_IDS, edit } from './agents';
import type { Extra, Module, Rarity, Reason, Result, Save, SetId, Slot, StatId } from './types';

export const STATS: readonly StatId[] = ['damage', 'hp', 'range', 'recharge', 'shield', 'refund'];
/** The main stats each slot can have: Input, Process, Output. */
export const SLOT_MAINS: readonly (readonly StatId[])[] = [['damage'], ['hp', 'recharge'], ['range', 'shield']];

const pick = <T>(rng: { rng: number }, items: readonly T[]): T => items[Math.floor(random(rng) * items.length)]!;
const round1 = (n: number): number => Math.round(n * 10) / 10;

export const mainValue = (m: Module): number => round1(MODULE.main[m.main][m.rarity]! * (1 + MODULE.perPlus * m.plus));

function rollExtra(rng: { rng: number }, taken: readonly StatId[]): Extra {
  const stat = pick(rng, STATS.filter((s) => !taken.includes(s)));
  return { stat, value: round1(MODULE.extra[stat] * (MODULE.worstRoll + (1 - MODULE.worstRoll) * random(rng))) };
}
export function rollModule(rng: { rng: number }, id: number, sets: readonly SetId[], rarity: Rarity): Module {
  const slot = Math.floor(random(rng) * 3) as Slot;
  const m: Module = { id, set: pick(rng, sets), slot, rarity, main: pick(rng, SLOT_MAINS[slot]!), plus: 0, extras: [], spent: 0, locked: false };
  while (m.extras.length < MODULE.extras[rarity]!) m.extras.push(rollExtra(rng, [m.main, ...m.extras.map((e) => e.stat)]));
  return m;
}

export const moduleOf = (save: Save, id: number | null): Module | undefined => (id === null ? undefined : save.modules.find((m) => m.id === id));
export const wearer = (save: Save, id: number): AgentId | undefined => AGENT_IDS.find((a) => save.agents[a].modules.includes(id));
export const upgradeCost = (m: Module): number | null => (m.plus >= MODULE.maxPlus ? null : MODULE.upgradeCost[m.rarity]! * (m.plus + 1));
export const rerollCost = (m: Module): number => MODULE.rerollCost[m.rarity]!;
export const recycleValue = (m: Module): number => MODULE.scrap[m.rarity]! + m.spent;

/** Puts a module in its slot. If another agent wears it, it moves. */
export const equip = (save: Save, agent: AgentId, id: number | null, slot: Slot): Result => edit(save, (s) => {
  if (id !== null) {
    const m = moduleOf(s, id);
    if (!m) return 'missing';
    if (m.slot !== slot) return 'slot';
    const from = wearer(s, id);
    if (from) s.agents[from].modules[slot] = null;
  }
  s.agents[agent].modules[slot] = id;
});
export const upgradeModule = (save: Save, id: number): Result => edit(save, (s) => {
  const m = moduleOf(s, id);
  if (!m) return 'missing';
  const cost = upgradeCost(m);
  if (cost === null) return 'max';
  if (s.scrap < cost) return 'scrap';
  s.scrap -= cost;
  m.spent += cost;
  m.plus++;
});
/** Offers another extra stat. Nothing changes until the player keeps the old or the new one. */
export const rerollStat = (save: Save, id: number, index: number): Result => edit(save, (s) => {
  const m = moduleOf(s, id);
  if (!m?.extras[index]) return 'missing';
  if (s.reroll) return 'waiting';
  const cost = rerollCost(m);
  if (s.scrap < cost) return 'scrap';
  s.scrap -= cost;
  m.spent += cost;
  s.reroll = { module: id, index, offer: rollExtra(s, [m.main, ...m.extras.filter((_, i) => i !== index).map((e) => e.stat)]) };
});
export const keepStat = (save: Save, which: 'old' | 'new'): Result => edit(save, (s) => {
  const m = s.reroll && moduleOf(s, s.reroll.module);
  if (!s.reroll || !m) return 'missing';
  if (which === 'new') m.extras[s.reroll.index] = s.reroll.offer;
  s.reroll = null;
});
export const setLocked = (save: Save, id: number, locked: boolean): Result => edit(save, (s) => {
  const m = moduleOf(s, id);
  if (!m) return 'missing';
  m.locked = locked;
});

/** Why a module can't be recycled, or null. */
export function whyKeep(save: Save, id: number): Reason | null {
  const m = moduleOf(save, id);
  if (!m) return 'missing';
  if (m.locked) return 'locked';
  if (wearer(save, id)) return 'equipped';
  if (AGENT_IDS.some((a) => save.agents[a].builds.some((b) => b.modules.includes(id)))) return 'inBuild';
  return save.reroll?.module === id ? 'waiting' : null;
}
/** Recycles all of them, or none when one of them has to stay. */
export const recycle = (save: Save, ids: readonly number[]): Result => edit(save, (s) => {
  const chosen = new Set(ids);
  for (const id of chosen) {
    const reason = whyKeep(s, id);
    if (reason) return reason;
  }
  s.scrap += s.modules.reduce((sum, m) => sum + (chosen.has(m.id) ? recycleValue(m) : 0), 0);
  s.modules = s.modules.filter((m) => !chosen.has(m.id));
});

export const saveBuild = (save: Save, agent: AgentId, name: string): Result => edit(save, (s) => {
  const a = s.agents[agent];
  if (a.builds.length >= GROWTH.maxBuilds) return 'full';
  a.builds.push({ name, chip: a.chip, modules: [...a.modules] });
});
export const dropBuild = (save: Save, agent: AgentId, index: number): Result => edit(save, (s) => {
  if (!s.agents[agent].builds[index]) return 'missing';
  s.agents[agent].builds.splice(index, 1);
});
/** Wears a saved build. Its modules come back from whoever has them. */
export const wearBuild = (save: Save, agent: AgentId, index: number): Result => edit(save, (s) => {
  const a = s.agents[agent];
  const b = a.builds[index];
  if (!b) return 'missing';
  for (const id of b.modules) {
    const from = id === null ? undefined : wearer(s, id);
    if (from) s.agents[from].modules = s.agents[from].modules.map((m) => (m === id ? null : m)) as typeof a.modules;
  }
  a.modules = [...b.modules];
  if (b.chip && a.level >= GROWTH.chipLevel) a.chip = b.chip;
});
