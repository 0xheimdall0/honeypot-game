import { LOSS_SHARE, LUCK } from '../content/balance';
import { ZONES, zoneOf, type Zone } from '../content/zones';
import { random } from '../sim/rng';
import { edit } from './agents';
import { winNode } from './map';
import { rollModule } from './modules';
import type { BattleResult, Family, Loot, Rarity, Save, ZoneSave } from './types';

export const zoneSave = (save: Save, id: string): ZoneSave => save.zones[id] ?? { wins: 0, stars: [false, false, false], dry: 0 };
/** The first zone is always open, the others open after a win in the one before. */
export const isOpen = (save: Save, id: string): boolean => {
  const i = ZONES.findIndex((z) => z.id === id);
  return i === 0 || (i > 0 && zoneSave(save, ZONES[i - 1]!.id).wins > 0);
};
/** Wins until a rare or better module is certain. 1 means the next one. */
export const winsToRare = (save: Save, id: string): number => LUCK.winsWithoutRare - zoneSave(save, id).dry;

export function rollRarity(rng: { rng: number }, odds: Zone['drops']['odds']): Rarity {
  let left = random(rng) * 100;
  for (const r of [0, 1, 2] as const) if ((left -= odds[r]) < 0) return r;
  return 3;
}

/**
 * Pays for the stored battle and removes it, in one new save. Without a stored battle there is
 * nothing to pay, so closing the app at any moment can never pay twice.
 */
export function rewardFor(save: Save, result: BattleResult): { save: Save; loot: Loot } | null {
  if (!save.battle) return null;
  const zone = zoneOf(save.battle.zone);
  const loot: Loot = { won: result.won, cycles: 0, scrap: 0, fragments: {}, module: null, lucky: false, newStars: 0, opened: null };
  const next = edit(save, (s) => {
    s.battle = null;
    const share = result.won ? 1 : (LOSS_SHARE * result.wavesCleared) / zone.battle.waves.length;
    for (const [family, amount] of Object.entries(zone.drops.fragments) as [Family, number][]) {
      const got = Math.floor(amount * share);
      if (!got) continue;
      loot.fragments[family] = got;
      s.fragments[family] += got;
    }
    if (!result.won) return;
    loot.cycles = zone.drops.cycles;
    loot.scrap = zone.drops.scrap;
    s.cycles += loot.cycles;
    s.scrap += loot.scrap;

    const z = (s.zones[zone.id] ??= zoneSave(s, zone.id));
    let rarity = rollRarity(s, zone.drops.odds);
    if (rarity === 0 && z.dry + 1 >= LUCK.winsWithoutRare) {
      rarity = 1;
      loot.lucky = true;
    }
    z.dry = rarity === 0 ? z.dry + 1 : 0;
    loot.module = rollModule(s, s.nextModule++, zone.drops.sets, rarity);
    s.modules.push(loot.module);

    if (z.wins === 0) loot.opened = ZONES[ZONES.indexOf(zone) + 1]?.id ?? null;
    z.wins++;
    s.map = winNode(s, zone.id).map;
    result.stars.forEach((star, i) => {
      if (!star || z.stars[i]) return;
      z.stars[i] = true;
      loot.newStars++;
    });
  });
  return next.ok ? { save: next.save, loot } : null;
}
