import { describe, expect, it } from 'vitest';
import { INTERCEPT } from '../../../src/content/balance';
import { VARIANTS } from '../../../src/content/variants';
import { AGENT_IDS, newGame } from '../../../src/economy/agents';
import { battleFor } from '../../../src/economy/battles';
import { exchange, intercept, pool, wear } from '../../../src/economy/intercept';
import { readSave } from '../../../src/economy/migrations';
import type { Save } from '../../../src/economy/types';

const rich = (seed = 1): Save => ({ ...newGame(seed), signals: 1_000_000, found: [...AGENT_IDS] });

describe('intercept', () => {
  it('costs Signals, and is refused without them', () => {
    expect(intercept({ ...rich(), signals: INTERCEPT.cost - 1 })).toBe(null);
    expect(intercept(rich())!.save.signals).toBe(1_000_000 - INTERCEPT.cost);
  });
  it('finds only variants of agents that were found, never one twice, and one at least every 10 draws', () => {
    for (let seed = 1; seed < 40; seed++) {
      let s: Save = { ...rich(seed * 13), found: ['tine', 'lintel', 'hasp'] };
      let dry = 0;
      while (pool(s).length) {
        const r = intercept(s)!;
        s = r.save;
        dry = r.got.kind === 'variant' ? 0 : dry + 1;
        expect(dry).toBeLessThan(INTERCEPT.sure);
        expect(s.variants.dry).toBe(dry);
        if (r.got.kind === 'variant') expect(s.found).toContain(VARIANTS[r.got.id].agent);
      }
      expect([s.variants.owned.length, new Set(s.variants.owned).size, intercept(s)]).toEqual([6, 6, null]);
    }
  });
  it('the odds on screen are the real ones', () => {
    const seen = { variant: 0, module: 0, fragments: 0 };
    const rarity = [0, 0, 0, 0];
    let s = rich(5);
    const n = 40_000;
    for (let i = 0; i < n; i++) {
      const r = intercept({ ...s, modules: [], variants: { owned: [], worn: {}, dry: 0 } })!;
      seen[r.got.kind]++;
      if (r.got.kind === 'module') rarity[r.got.module.rarity]!++;
      s = { ...s, rng: r.save.rng };
    }
    for (const kind of ['variant', 'module', 'fragments'] as const) expect(Math.abs((seen[kind] / n) * 100 - INTERCEPT.odds[kind]), kind).toBeLessThan(1);
    INTERCEPT.rarity.forEach((o, r) => expect(Math.abs((rarity[r]! / seen.module) * 100 - o)).toBeLessThan(1.5));
  });
  it('fragments come for the family that has the fewest, among agents that can use them', () => {
    const s = { ...rich(3), fragments: { firewall: 50, hunter: 50, decoy: 50, crypto: 2, ghost: 50 } };
    for (let i = 0, x: Save = s; i < 60; i++) {
      const r = intercept(x)!;
      if (r.got.kind === 'fragments') expect(r.got.family).toBe('crypto');
      x = { ...s, rng: r.save.rng };
    }
  });
  it('with nothing left to find, Signals buy an epic module', () => {
    expect(exchange(rich())).toBe(null);
    const all: Save = { ...rich(), variants: { owned: Object.keys(VARIANTS) as (keyof typeof VARIANTS)[], worn: {}, dry: 0 } };
    const r = exchange(all)!;
    expect([r.module.rarity, r.save.signals, r.save.modules.length]).toEqual([2, all.signals - INTERCEPT.cost, 1]);
  });
});

describe('wearing a variant', () => {
  const own: Save = { ...rich(), squad: ['tine', 'lintel'], variants: { owned: ['rake'], worn: {}, dry: 0 } };
  it('only one that is owned, on its own agent, and it goes into battle', () => {
    expect(wear(own, 'tine', 'spire').ok).toBe(false);
    expect(wear(own, 'hasp', 'rake').ok).toBe(false);
    const r = wear(own, 'tine', 'rake');
    if (!r.ok) throw new Error();
    expect(battleFor(r.save, 'relay1').loadouts!.tine!.variant).toBe('rake');
    const off = wear(r.save, 'tine', null);
    expect(off.ok && battleFor(off.save, 'relay1').loadouts!.tine!.variant).toBe(undefined);
  });
  it('a save with variants that make no sense is repaired', () => {
    const s = readSave({ ...own, variants: { owned: ['rake', 'rake', 'gone'], worn: { tine: 'spire', lintel: 'rake' }, dry: 3 } }) as Save;
    expect(s.variants).toEqual({ owned: ['rake'], worn: {}, dry: 3 });
  });
});
