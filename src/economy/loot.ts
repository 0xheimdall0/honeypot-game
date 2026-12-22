import { LOSS_SHARE, LUCK, REPLAY, SIGNALS } from '../content/balance';
import { baseOf, levelOf, zoneOf, type Zone } from '../content/zones';
import { random } from '../sim/rng';
import { edit } from './agents';
import { winNode } from './map';
import { rollModule } from './modules';
import { untrack } from './track';
import type { BattleResult, Family, Loot, Rarity, Save, ZoneSave } from './types';

export const zoneSave = (save: Save, id: string): ZoneSave => save.zones[id] ?? { wins: 0, stars: [false, false, false], dry: 0 };
/** Wins until a rare or better module is certain. 1 means the next one. */
export const winsToRare = (save: Save, id: string): number => LUCK.winsWithoutRare - zoneSave(save, id).dry;

export function rollRarity(rng: { rng: number }, odds: Zone['drops']['odds']): Rarity {
  let left = random(rng) * 100;
  for (const r of [0, 1, 2] as const) if ((left -= odds[r]) < 0) return r;
  return 3;
}

export const emptyLoot = (won: boolean): Loot => ({ won, cycles: 0, scrap: 0, fragments: {}, module: null, lucky: false, newStars: 0, signals: 0, replays: 0 });
function payFragments(s: Save, zone: Zone, share: number, loot: Loot): void {
  for (const [family, amount] of Object.entries(zone.drops.fragments) as [Family, number][]) {
    const got = Math.floor(amount * share);
    if (!got) continue;
    loot.fragments[family] = got;
    s.fragments[family] += got;
  }
}
/** Everything one win in this zone gives, however it was won. Changes the draft. */
export function payWin(s: Save, id: string, loot: Loot): ZoneSave {
  const zone = zoneOf(id);
  payFragments(s, zone, 1, loot);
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
  z.wins++;
  untrack(s);
  return z;
}

/**
 * Pays for the stored battle and removes it, in one new save. Without a stored battle there is
 * nothing to pay, so closing the app at any moment can never pay twice.
 */
export function rewardFor(save: Save, result: BattleResult): { save: Save; loot: Loot } | null {
  if (!save.battle) return null;
  const zone = zoneOf(save.battle.zone);
  const loot = emptyLoot(result.won);
  const next = edit(save, (s) => {
    s.battle = null;
    if (!result.won) {
      payFragments(s, zone, (LOSS_SHARE * result.wavesCleared) / zone.waves.length, loot);
      return untrack(s);
    }
    const first = !zoneSave(s, zone.id).wins;
    const z = payWin(s, zone.id, loot);
    s.map = winNode(s, baseOf(zone.id)).map;
    result.stars.forEach((star, i) => {
      if (!star || z.stars[i]) return;
      z.stars[i] = true;
      loot.newStars++;
    });
    loot.signals = SIGNALS.win + SIGNALS.star * loot.newStars + (first && levelOf(zone.id) > 1 ? SIGNALS.level : 0);
    loot.replays = Math.min(REPLAY.perWin, REPLAY.most - s.replays);
    s.signals += loot.signals;
    s.replays += loot.replays;
  });
  return next.ok ? { save: next.save, loot } : null;
}
