import { describe, expect, it } from 'vitest';
import { GROWTH, MODULE } from '../../../src/content/balance';
import { ZONES } from '../../../src/content/zones';
import { AGENT_IDS, FAMILIES, levelCost, levelUp, newGame, rankUp, resetAgent, setChip } from '../../../src/economy/agents';
import { isCleared } from '../../../src/economy/map';
import { rewardFor, rollRarity, winsToRare } from '../../../src/economy/loot';
import { dropBuild, equip, keepStat, recycle, rerollStat, rollModule, saveBuild, setLocked, SLOT_MAINS, upgradeModule, wearBuild, wearer, whyKeep } from '../../../src/economy/modules';
import { agentPower, loadout, powerOf } from '../../../src/economy/power';
import type { BattleResult, Module, Rarity, Result, Save, Slot } from '../../../src/economy/types';
import { PLAIN } from '../../../src/sim/loadout';
import { random } from '../../../src/sim/rng';
import type { BattleState } from '../../../src/sim/types';

const ok = (r: Result): Save => {
  if (!r.ok) throw new Error(r.reason);
  return r.save;
};
const rich = (): Save => ({ ...newGame(5), cycles: 1e6, scrap: 1e6, fragments: { firewall: 999, hunter: 999, decoy: 999, crypto: 999, ghost: 999 } });
const WIN: BattleResult = { won: true, stars: [true, false, false], wavesCleared: 8 };
const inBattle = (s: Save, zone = 'relay1'): Save => ({ ...s, battle: { zone, state: {} as BattleState } });
const fight = (s: Save, result = WIN, zone = 'relay1') => rewardFor(inBattle(s, zone), result)!;
const mod = (id: number, slot: Slot = 0, rarity: Rarity = 1, set: Module['set'] = 'fork'): Module => ({ id, set, slot, rarity, main: SLOT_MAINS[slot]![0]!, plus: 0, extras: rarity ? [{ stat: 'refund', value: 5 }] : [], spent: 0, locked: false });

describe('agents', () => {
  it('level 40 and rank 5 are the end', () => {
    let s = rich();
    for (let i = 1; i < 40; i++) s = ok(levelUp(s, 'tine'));
    for (let i = 1; i < 5; i++) s = ok(rankUp(s, 'tine'));
    expect([s.agents.tine.level, s.agents.tine.rank]).toEqual([40, 5]);
    expect([levelUp(s, 'tine'), rankUp(s, 'tine')]).toEqual([{ ok: false, reason: 'max' }, { ok: false, reason: 'max' }]);
  });
  it('ranks cost 10, 20, 40, 70 fragments of the family', () => {
    let s = rich();
    const paid = [10, 20, 40, 70].map(() => {
      const before = s.fragments.hunter;
      s = ok(rankUp(s, 'tine'));
      return before - s.fragments.hunter;
    });
    expect(paid).toEqual([10, 20, 40, 70]);
    expect(s.fragments.firewall).toBe(999);
  });
  it('refuses what can’t be paid, and changes nothing', () => {
    const s = newGame(1);
    const before = JSON.stringify(s);
    expect([levelUp(s, 'tine'), rankUp(s, 'tine'), setChip(s, 'tine', 'a')].map((r) => !r.ok && r.reason)).toEqual(['cycles', 'fragments', 'level']);
    expect(JSON.stringify(s)).toBe(before);
  });
  it('a chip needs level 15, then switches freely', () => {
    let s = rich();
    for (let i = 1; i < 14; i++) s = ok(levelUp(s, 'hasp'));
    expect(setChip(s, 'hasp', 'a').ok).toBe(false);
    s = ok(levelUp(s, 'hasp'));
    const before = s.cycles;
    s = ok(setChip(ok(setChip(s, 'hasp', 'a')), 'hasp', 'b'));
    expect([s.agents.hasp.chip, s.cycles]).toEqual(['b', before]);
  });
  it('each level adds 6% and each rank 12%', () => {
    const s = ok(rankUp(ok(levelUp(rich(), 'tine')), 'tine'));
    expect(loadout(s, 'tine').damage).toBeCloseTo(1.06 * 1.12, 10);
    expect(loadout(newGame(1), 'tine')).toEqual(PLAIN);
    expect(powerOf(PLAIN)).toBe(100);
  });
});

describe('modules', () => {
  const withModules = (...m: Module[]): Save => ({ ...rich(), modules: m });
  it('fits only its own slot, and moves between agents', () => {
    let s = withModules(mod(1), mod(2, 1));
    expect(equip(s, 'tine', 1, 1)).toEqual({ ok: false, reason: 'slot' });
    s = ok(equip(s, 'tine', 1, 0));
    s = ok(equip(s, 'hasp', 1, 0));
    expect([wearer(s, 1), s.agents.tine.modules[0]]).toEqual(['hasp', null]);
  });
  it('goes to +10 and doubles its main stat', () => {
    let s = ok(equip(withModules(mod(1, 0, 3)), 'tine', 1, 0));
    const before = loadout(s, 'tine').damage;
    for (let i = 0; i < 10; i++) s = ok(upgradeModule(s, 1));
    expect(upgradeModule(s, 1)).toEqual({ ok: false, reason: 'max' });
    expect(loadout(s, 'tine').damage - 1).toBeCloseTo((before - 1) * 2, 10);
  });
  it('a changed stat can be refused', () => {
    const s = ok(rerollStat(withModules(mod(1)), 1, 0));
    expect(s.modules[0]!.extras).toEqual([{ stat: 'refund', value: 5 }]);
    expect(rerollStat(s, 1, 0)).toEqual({ ok: false, reason: 'waiting' });
    expect(ok(keepStat(s, 'old')).modules[0]!.extras).toEqual([{ stat: 'refund', value: 5 }]);
    expect(ok(keepStat(s, 'new')).modules[0]!.extras).toEqual([s.reroll!.offer]);
  });
  it('two pieces of a set give its bonus', () => {
    const one = ok(equip(withModules(mod(1, 0), mod(2, 1)), 'tine', 1, 0));
    expect(loadout(one, 'tine').set).toBe(null);
    const two = loadout(ok(equip(one, 'tine', 2, 1)), 'tine');
    expect([two.set, two.damage]).toEqual([{ id: 'fork', pieces: 2 }, 1 + (9 + 12) / 100]);
  });
  it('never recycles what is locked, worn, in a build or waiting, not even among others', () => {
    let s = withModules(mod(1), mod(2, 1), mod(3), mod(4), mod(5));
    s = ok(setLocked(s, 1, true));
    s = ok(saveBuild(ok(equip(ok(equip(s, 'tine', 2, 1)), 'tine', 3, 0)), 'tine', 'A'));
    s = ok(equip(s, 'tine', null, 0));
    s = ok(rerollStat(s, 4, 0));
    expect([1, 2, 3, 4, 5].map((id) => whyKeep(s, id))).toEqual(['locked', 'equipped', 'inBuild', 'waiting', null]);
    expect(recycle(s, [5, 3])).toEqual({ ok: false, reason: 'inBuild' });
    expect(ok(recycle(s, [5, 5])).scrap - s.scrap).toBe(MODULE.scrap[1]);
  });
  it('a saved build comes back whole, also from another agent, and there are at most 5', () => {
    let s = ok(saveBuild(ok(equip(withModules(mod(1), mod(2)), 'tine', 1, 0)), 'tine', 'A'));
    s = ok(equip(ok(equip(s, 'hasp', 1, 0)), 'tine', 2, 0));
    s = ok(wearBuild(s, 'tine', 0));
    expect([s.agents.tine.modules, s.agents.hasp.modules]).toEqual([[1, null, null], [null, null, null]]);
    for (let i = 1; i < 5; i++) s = ok(saveBuild(s, 'tine', 'x'));
    expect(saveBuild(s, 'tine', 'x')).toEqual({ ok: false, reason: 'full' });
    expect(ok(dropBuild(s, 'tine', 0)).agents.tine.builds).toHaveLength(4);
  });
});

it('no currency is ever gained or lost, over 500 random games', { timeout: 30_000 }, () => {
  for (let game = 0; game < 500; game++) {
    const rng = { rng: game * 7717 };
    const pick = <T>(list: readonly T[]): T => list[Math.floor(random(rng) * list.length)]!;
    let s: Save = { ...newGame(game), cycles: 3000, scrap: 800, fragments: { firewall: 80, hunter: 80, decoy: 80, crypto: 80, ghost: 80 } };
    for (let i = 1; i <= 6; i++) s.modules.push(rollModule(rng, i, ['fork', 'overflow'], Math.floor(random(rng) * 4) as Rarity));
    const value = s.modules.reduce((sum, m) => sum + MODULE.scrap[m.rarity]!, 0);
    for (let i = 0; i < 30; i++) {
      const agent = pick(AGENT_IDS);
      const m = pick(s.modules.length ? s.modules : [mod(99)]);
      const r = pick([
        () => levelUp(s, agent), () => rankUp(s, agent), () => resetAgent(s, agent), () => equip(s, agent, m.id, m.slot), () => equip(s, agent, null, m.slot),
        () => upgradeModule(s, m.id), () => rerollStat(s, m.id, 0), () => keepStat(s, pick(['old', 'new'])), () => recycle(s, [m.id]), () => wearBuild(s, agent, 0), () => saveBuild(s, agent, 'x'),
      ])();
      if (r.ok) s = r.save;
      expect(Math.min(s.cycles, s.scrap, ...Object.values(s.fragments))).toBeGreaterThanOrEqual(0);
    }
    if (s.reroll) s = ok(keepStat(s, 'old'));
    for (const a of AGENT_IDS) {
      s = ok(resetAgent(s, a));
      while (s.agents[a].builds.length) s = ok(dropBuild(s, a, 0));
      for (const slot of [0, 1, 2] as const) s = ok(equip(s, a, null, slot));
    }
    s = ok(recycle(s, s.modules.map((m) => m.id)));
    expect([s.cycles, s.scrap, FAMILIES.map((f) => s.fragments[f])]).toEqual([3000, 800 + value, [80, 80, 80, 80, 80]]);
  }
});

describe('loot', () => {
  it('pays a battle once', () => {
    const { save, loot } = fight(newGame(3));
    expect([save.cycles, save.fragments.hunter, save.modules.length]).toEqual([loot.cycles, 6, 1]);
    expect(rewardFor(save, WIN)).toBe(null);
  });
  it('the same save gives the same loot', () => expect(fight(newGame(3))).toEqual(fight(newGame(3))));
  it('a loss keeps half of the fragments earned, rounded down, so giving up early earns nothing', () => {
    const lose = (wavesCleared: number) => fight(newGame(1), { won: false, stars: [false, false, false], wavesCleared }).save;
    expect([0, 1, 4, 7].map((n) => lose(n).fragments.hunter)).toEqual([0, 0, 1, 2]);
    expect([lose(7).cycles, lose(7).modules.length, isCleared(lose(7), 'relay1')]).toEqual([0, 0, false]);
  });
  it('a win clears the place on the map, and stars are kept', () => {
    const first = fight(newGame(1));
    expect([isCleared(first.save, 'relay1'), isCleared(first.save, 'relay2')]).toEqual([true, false]);
    const second = fight(first.save, { ...WIN, stars: [true, true, false] });
    expect([second.save.map, second.loot.newStars, second.save.zones['relay1']!.stars]).toEqual([first.save.map, 1, [true, true, false]]);
  });
  it('gives a rare or better at the latest on the 6th win, counted per zone', () => {
    let lucky = 0;
    for (let seed = 0; seed < 60; seed++) {
      let s = newGame(seed * 101);
      let dry = 0;
      for (let i = 0; i < 30; i++) {
        const before = winsToRare(s, 'relay1');
        const r = fight(s);
        s = r.save;
        dry = r.loot.module!.rarity ? 0 : dry + 1;
        if (r.loot.lucky) lucky++;
        if (before === 1) expect(r.loot.module!.rarity).toBeGreaterThan(0);
        expect(dry).toBeLessThan(6);
      }
      expect(winsToRare(s, 'relay2')).toBe(6);
    }
    expect(lucky).toBeGreaterThan(0);
  });
  it('shown odds match 20,000 rolls within 1 point', () => {
    for (const { drops } of ZONES) {
      const rng = { rng: 42 };
      const seen = [0, 0, 0, 0];
      for (let i = 0; i < 20_000; i++) seen[rollRarity(rng, drops.odds)]!++;
      expect(drops.odds.reduce((a, b) => a + b)).toBe(100);
      drops.odds.forEach((o, r) => expect(Math.abs(seen[r]! / 200 - o)).toBeLessThan(1));
    }
  });
  it('rolled modules follow the rules of their slot and rarity', () => {
    const rng = { rng: 9 };
    for (let i = 0; i < 2000; i++) {
      const m = rollModule(rng, i, ['fork', 'coldStart'], (i % 4) as Rarity);
      expect(SLOT_MAINS[m.slot]).toContain(m.main);
      const stats = [m.main, ...m.extras.map((e) => e.stat)];
      expect([m.extras.length, new Set(stats).size]).toEqual([i % 4, stats.length]);
    }
  });
});
it('levels cost more each time', () => {
  for (let l = 2; l < GROWTH.maxLevel; l++) expect(levelCost(l)!).toBeGreaterThan(levelCost(l - 1)!);
});
it('a better agent has more power', () => expect(agentPower(ok(levelUp(rich(), 'tine')), 'tine')).toBeGreaterThan(100));
