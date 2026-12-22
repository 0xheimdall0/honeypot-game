import { BATTLE, ENDLESS as E, SIGNALS } from '../content/balance';
import { DEEP, MODIFIER_IDS, MODIFIERS, type Guests, waveOf, type Deep, type ModifierId } from '../content/endless';
import { createBattle } from '../sim/battle';
import { random } from '../sim/rng';
import type { AgentId, BattleState } from '../sim/types';
import { edit, FAMILY_OF, no } from './agents';
import { SETS } from './intercept';
import { emptyLoot, rollRarity } from './loot';
import { metEnemies } from './met';
import { rollModule } from './modules';
import { isOpen } from './news';
import { loadout } from './power';
import { untrack } from './track';
import type { EndlessRun, Loot, Rarity, Result, Save } from './types';

const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
export const deepOf = (id: string): Deep | undefined => DEEP.find((d) => d.id === id);
export const bestWave = (save: Save, id: string): number => save.records[id]?.wave ?? 0;
/** The first network opens with the system, each other one when the one before has held for long enough. */
export function isDeepOpen(save: Save, id: string): boolean {
  const i = DEEP.findIndex((d) => d.id === id);
  return i >= 0 && isOpen(save, 'endless') && (i === 0 || bestWave(save, DEEP[i - 1]!.id) >= E.next);
}

const waves = (deep: Deep, seed: number, from: number, guests: Guests) => Array.from({ length: E.block }, (_, i) => waveOf(deep, seed, from + i, guests));
export const startRun = (save: Save, network: string): Result => {
  const deep = deepOf(network);
  if (!deep || !isDeepOpen(save, network)) return no('dark');
  if (save.run) return no('waiting');
  return edit(save, (s) => {
    const seed = Math.floor(random(s) * 2147483647);
    const met = metEnemies(s);
    const guests: Guests = { ...(met.includes('rootkit') ? { rootkits: true } : {}), ...(met.includes('spoofer') ? { spoofers: true } : {}) };
    const state = createBattle({ network: deep.network, waves: waves(deep, seed, 0, guests), agents: [...s.squad], tough: E.tough, loadouts: Object.fromEntries(s.squad.map((a) => [a, loadout(s, a)])) }, seed);
    s.run = { network, seed, state, modifiers: [], before: bestWave(s, network), offer: null, loot: 1, ...guests };
  });
};
/** Stores the run as it is now, at the start of a wave. */
export const saveRun = (save: Save, state: BattleState): Result => edit(save, (s) => {
  if (!s.run) return 'missing';
  s.run.state = copy(state);
});
export const resumeRun = (save: Save): BattleState | null => save.run && !save.run.offer ? copy(save.run.state) : null;

/** Keeps the best wave. Returns the Signals for passing a 10th wave for the first time. */
function record(s: Save, run: EndlessRun, wave: number): number {
  const before = bestWave(s, run.network);
  if (wave <= before) return 0;
  s.records[run.network] = { wave, squad: [...run.state.def.agents] };
  const signals = (Math.floor(wave / 10) - Math.floor(before / 10)) * SIGNALS.record;
  s.signals += signals;
  return signals;
}

/** Five waves are done: pays, notes the record and offers three modifiers, all in one new save. Null when it was paid already. */
export function payBlock(save: Save, state: BattleState): { save: Save; loot: Loot } | null {
  const { run } = save;
  if (!run || run.offer || state.phase !== 'won') return null;
  const loot = emptyLoot(true);
  const next = edit(save, (s) => {
    const r = s.run!;
    const block = state.def.waves.length / E.block;
    loot.cycles = Math.round((E.cycles + E.cyclesMore * block) * r.loot);
    loot.scrap = Math.round((E.scrap + E.scrapMore * block) * r.loot);
    s.cycles += loot.cycles;
    s.scrap += loot.scrap;
    const family = s.found.map((a) => FAMILY_OF[a]).sort((a, b) => s.fragments[a] - s.fragments[b])[0]!;
    const fragments = Math.round(E.fragments * r.loot);
    loot.fragments[family] = fragments;
    s.fragments[family] += fragments;
    const better = Math.min(E.oddsMost, block - 1);
    const odds = E.odds.map((o, i) => o + E.oddsMore[i]! * better) as [number, number, number, number];
    loot.module = rollModule(s, s.nextModule++, SETS, rollRarity(s, odds) as Rarity);
    s.modules.push(loot.module);
    loot.signals = record(s, r, state.wave + 1);
    const left = [...MODIFIER_IDS];
    r.offer = Array.from({ length: 3 }, () => left.splice(Math.floor(random(s) * left.length), 1)[0]!);
    r.state = copy(state);
    untrack(s);
  });
  return next.ok ? { save: next.save, loot } : null;
}

/** Takes one of the three, and adds the next five waves. Agents stay where they stand. */
export const choose = (save: Save, id: ModifierId): Result => edit(save, (s) => {
  const { run } = s;
  const deep = run && deepOf(run.network);
  if (!run?.offer?.includes(id) || !deep) return 'missing';
  const m = MODIFIERS[id];
  const { state } = run;
  const { def } = state;
  const from = def.waves.length;
  for (const a of def.agents as AgentId[]) {
    const own = def.loadouts![a]!;
    for (const [key, times] of Object.entries(m.agents ?? {}) as ['damage', number][]) own[key] *= times;
  }
  for (const a of state.agents) a.hp *= m.agents?.hp ?? 1;
  def.tough = (def.tough ?? 1) * (m.tough ?? 1);
  if (m.speed) def.speed = (def.speed ?? 1) * m.speed;
  if (m.income) def.income = (def.income ?? 1) * m.income;
  state.bandwidth += m.bandwidth ?? 0;
  state.core = Math.min(BATTLE.core, state.core + (m.core ?? 0));
  run.loot *= m.loot ?? 1;
  // Waves that are over leave only their number behind.
  def.waves = [...def.waves.map(() => []), ...waves(deep, run.seed, from, run)];
  Object.assign(state, { phase: 'playing', wave: from, waveStart: state.tick, clearAt: -1, spawned: def.waves[from]!.map(() => 0), cutWaves: [] });
  run.modifiers.push(id);
  run.offer = null;
});

/** Ends the run. Everything it paid stays. `state` is the battle as it was lost. */
export function endRun(save: Save, state?: BattleState): Save {
  const next = edit(save, (s) => {
    if (!s.run) return 'missing';
    const at = state ?? s.run.state;
    record(s, s.run, at.phase === 'won' ? at.wave + 1 : at.wave);
    s.run = null;
  });
  return next.ok ? next.save : save;
}
