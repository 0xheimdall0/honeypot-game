import type { AgentId } from '../sim/types';
import { edit } from './agents';
import { moduleOf, wearer } from './modules';
import { loadout, powerOf } from './power';
import type { Equipped, Module, Result, Save, Slot } from './types';

/** The strongest modules an agent could wear, out of its own and those nobody wears. */
export function bestModules(save: Save, agent: AgentId): { modules: Equipped; power: number } {
  const power = (list: (Module | undefined)[]): number => powerOf(loadout(save, agent, list));
  const free = save.modules.filter((m) => {
    const by = wearer(save, m.id);
    return !by || by === agent;
  });
  // For each slot, the best of every set is enough to find the best combination.
  const choices = ([0, 1, 2] as Slot[]).map((slot) => {
    const best = new Map<string, { m: Module; power: number }>();
    for (const m of free) {
      if (m.slot !== slot) continue;
      const own = power([m]);
      if (own > (best.get(m.set)?.power ?? -1)) best.set(m.set, { m, power: own });
    }
    return [undefined, ...[...best.values()].map((b) => b.m)];
  });
  let modules = save.agents[agent].modules;
  let top = power(modules.map((id) => moduleOf(save, id)));
  for (const a of choices[0]!) for (const b of choices[1]!) for (const c of choices[2]!) {
    const p = power([a, b, c]);
    if (p <= top) continue;
    top = p;
    modules = [a?.id ?? null, b?.id ?? null, c?.id ?? null];
  }
  return { modules, power: top };
}
export const autoEquip = (save: Save, agent: AgentId): Result => edit(save, (s) => {
  s.agents[agent].modules = [...bestModules(s, agent).modules];
});
