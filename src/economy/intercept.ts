import { INTERCEPT, SET_BONUS } from '../content/balance';
import { VARIANT_IDS, VARIANTS } from '../content/variants';
import { random } from '../sim/rng';
import type { AgentId, VariantId } from '../sim/types';
import { edit, FAMILY_OF, no } from './agents';
import { rollRarity } from './loot';
import { rollModule } from './modules';
import { untrack } from './track';
import type { Family, Module, Result, Save, SetId } from './types';

export type Draw = { kind: 'variant'; id: VariantId } | { kind: 'module'; module: Module } | { kind: 'fragments'; family: Family; amount: number };
export const SETS = Object.keys(SET_BONUS) as SetId[];

/** Variants that can still be found. */
export const pool = (save: Save): VariantId[] => VARIANT_IDS.filter((v) => save.found.includes(VARIANTS[v].agent) && !save.variants.owned.includes(v));
/** Draws until a variant is certain. 1 means the next one. */
export const drawsToSure = (save: Save): number => INTERCEPT.sure - save.variants.dry;
const add = (s: Save, rarity: Module['rarity']): Module => {
  const module = rollModule(s, s.nextModule++, SETS, rarity);
  s.modules.push(module);
  return module;
};

/** The draw. It is over, and stored, before anything is shown. */
export function intercept(save: Save): { save: Save; got: Draw } | null {
  const left = pool(save);
  if (!left.length || save.signals < INTERCEPT.cost) return null;
  let got!: Draw;
  const next = edit(save, (s) => {
    s.signals -= INTERCEPT.cost;
    const roll = random(s) * 100;
    if (roll < INTERCEPT.odds.variant || drawsToSure(s) <= 1) {
      const id = left[Math.floor(random(s) * left.length)]!;
      s.variants.owned.push(id);
      s.variants.dry = 0;
      got = { kind: 'variant', id };
      return;
    }
    s.variants.dry++;
    if (roll < INTERCEPT.odds.variant + INTERCEPT.odds.module) got = { kind: 'module', module: add(s, rollRarity(s, INTERCEPT.rarity)) };
    else {
      const family = s.found.map((a) => FAMILY_OF[a]).sort((a, b) => s.fragments[a] - s.fragments[b])[0]!;
      s.fragments[family] += INTERCEPT.fragments;
      got = { kind: 'fragments', family, amount: INTERCEPT.fragments };
    }
    untrack(s);
  });
  return next.ok ? { save: next.save, got } : null;
}
/** Once every variant is found, Signals still buy something good. */
export function exchange(save: Save): { save: Save; module: Module } | null {
  if (pool(save).length || save.signals < INTERCEPT.cost) return null;
  let module!: Module;
  const next = edit(save, (s) => {
    s.signals -= INTERCEPT.cost;
    module = add(s, 2);
    untrack(s);
  });
  return next.ok ? { save: next.save, module } : null;
}
export const wear = (save: Save, agent: AgentId, variant: VariantId | null): Result => {
  if (variant && (VARIANTS[variant].agent !== agent || !save.variants.owned.includes(variant))) return no('missing');
  return edit(save, (s) => {
    if (variant) s.variants.worn[agent] = variant;
    else delete s.variants.worn[agent];
  });
};
