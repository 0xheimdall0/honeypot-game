import { GROWTH } from '../../src/content/balance';
import { ZONES, zoneOf, type Zone } from '../../src/content/zones';
import { AGENT_IDS, FAMILIES, FAMILY_OF, levelCost, levelUp, newGame, rankCost, rankUp, setChip } from '../../src/economy/agents';
import { autoEquip, bestModules } from '../../src/economy/auto';
import { battleFor, startBattle, starsOf } from '../../src/economy/battles';
import { rewardFor, rollRarity } from '../../src/economy/loot';
import { clear, found, lead, nodeOf, scan, winNode } from '../../src/economy/map';
import { recycle, rollModule, upgradeCost, upgradeModule, whyKeep, moduleOf } from '../../src/economy/modules';
import { agentPower, squadPower } from '../../src/economy/power';
import { suggestSquad } from '../../src/economy/squad';
import type { Family, Result, Save, SetId } from '../../src/economy/types';
import { createBattle, step } from '../../src/sim/battle';
import { random } from '../../src/sim/rng';
import { casual, LAYOUTS_ON } from './players';

/** A guess, not a measurement: 3.3 minutes per battle now, about 4 in later regions, and 1 minute for loot, upgrades and the map. */
const BATTLE_MINUTES = 3.7;
const BETWEEN_MINUTES = 1;
/** 25 places without a battle, about 1 minute each, and story moments. */
const OTHER_HOURS = 0.6;

/** Spends like a sensible person. Returns the save and whether anything felt like a real step forward. */
export function spend(save: Save): { save: Save; upgrades: number } {
  let s = save;
  let upgrades = 0;
  const apply = (r: Result): boolean => {
    if (r.ok) s = r.save;
    return r.ok;
  };
  // With more agents than places, only those that go to battle grow.
  const mine = s.found.length > 5 ? s.squad : s.found;
  for (const a of mine) {
    while (s.fragments[FAMILY_OF[a]] >= (rankCost(s.agents[a].rank) ?? Infinity)) if (apply(rankUp(s, a))) upgrades++;
    const set = (x: Save) => bestModules(x, a).power - agentPower(x, a);
    if (set(s) > 0) apply(autoEquip(s, a));
  }
  for (;;) {
    const a = [...mine].sort((x, y) => s.agents[x].level - s.agents[y].level)[0]!;
    if (s.cycles < (levelCost(s.agents[a].level) ?? Infinity)) break;
    apply(levelUp(s, a));
    if (s.agents[a].level === GROWTH.chipLevel && apply(setChip(s, a, a === 'vesper' || a === 'tine' ? 'b' : 'a'))) upgrades++;
  }
  const spare = s.modules.filter((m) => m.rarity === 0 && whyKeep(s, m.id) === null).map((m) => m.id);
  if (spare.length > 10) apply(recycle(s, spare));
  for (let tries = 0; tries < 60; tries++) {
    const worn = AGENT_IDS.flatMap((a) => s.agents[a].modules).map((id) => moduleOf(s, id)).filter((m) => m && m.plus < 10).sort((x, y) => upgradeCost(x!)! - upgradeCost(y!)!)[0];
    if (!worn || s.scrap < upgradeCost(worn)! || !apply(upgradeModule(s, worn.id))) break;
  }
  return { save: s, upgrades };
}

export interface Journey {
  battles: number;
  losses: number;
  /** Wins in zones already won, in a row, before each new zone. */
  extra: number[];
  /** Battles between real steps forward. */
  gaps: number[];
  hours: number;
  power: number;
  level: number;
  ranks: number;
  powerAt: number[];
  /** Signals found on the way. */
  signals?: number;
  /** Losses in each zone. */
  lost?: Record<string, number>;
}

/** Notes a step forward: a rank, a chip, or an agent with 10% more power than at its last step. */
function stepWatch(start: Save) {
  const base = Object.fromEntries(AGENT_IDS.map((a) => [a, agentPower(start, a)])) as Record<string, number>;
  let since = 0;
  const gaps: number[] = [];
  return {
    gaps,
    after(save: Save, upgrades: number) {
      since++;
      const grown = AGENT_IDS.filter((a) => agentPower(save, a) >= base[a]! * 1.1);
      for (const a of grown) base[a] = agentPower(save, a);
      if (!upgrades && !grown.length) return;
      gaps.push(since);
      since = 0;
    },
  };
}

/** Follows the map's lead through all real places, with real battles and the suggested squad, going on when strong enough. */
export function playMap(seed: number): Journey {
  let save = newGame(seed);
  const watch = stepWatch(save);
  const extra: number[] = [];
  const powerAt: number[] = [];
  const lost: Record<string, number> = {};
  let losses = 0, battles = 0, again = 0, longest = 0;
  const take = (r: Result): void => {
    if (!r.ok) throw new Error(r.reason);
    save = r.save;
  };
  const suggested = (zone: Zone): Save => ({ ...save, squad: suggestSquad(save, zone) });
  for (let next = lead(save); next && battles < 200; next = lead(save)) {
    const node = nodeOf(next.id)!;
    if (next.scan) take(scan(save, next.id));
    else if (node.kind !== 'battle') {
      take(clear(save, node.id, node.options?.[seed % 2]));
      save = spend(save).save;
    } else {
      const zone = zoneOf(node.id);
      const before = ZONES[ZONES.indexOf(zone) - 1];
      // Someone who follows the recommendation, and goes back one battle when too weak.
      const weak = before && squadPower(suggested(zone)) < zone.power * 0.95;
      const target = weak ? before : zone;
      save = suggested(target);
      const ratio = squadPower(save) / target.power;
      take(startBattle(save, target.id));
      const state = createBattle(battleFor(save, target.id), seed * 131 + battles);
      const layouts = Object.values(LAYOUTS_ON[target.network.id]!).map((l) => l.filter(([id]) => save.squad.includes(id)));
      const bot = casual(layouts[battles % layouts.length]!);
      while (state.phase === 'playing') step(state, bot(state));
      const won = state.phase as string === 'won';
      save = rewardFor(save, { won, stars: starsOf(target.id, state), wavesCleared: won ? target.waves.length : state.wave })!.save;
      battles++;
      if (won) save = winNode(save, target.id);
      if (!won) {
        losses++;
        lost[target.id] = (lost[target.id] ?? 0) + 1;
      } else if (weak) longest = Math.max(longest, ++again);
      else {
        extra.push(longest);
        powerAt.push(ratio);
        again = longest = 0;
      }
      const spent = spend(save);
      save = spent.save;
      watch.after(save, spent.upgrades);
    }
  }
  return { ...summary(save, battles, losses, extra, watch.gaps, powerAt), lost, signals: save.signals };
}
const summary = (save: Save, battles: number, losses: number, extra: number[], gaps: number[], powerAt: number[]): Journey => ({
  battles, losses, extra, gaps, powerAt, hours: (battles * (BATTLE_MINUTES + BETWEEN_MINUTES)) / 60, power: squadPower(save),
  level: Math.round(save.squad.reduce((n, a) => n + save.agents[a].level, 0) / save.squad.length), ranks: save.squad.reduce((n, a) => n + save.agents[a].rank, 0) / save.squad.length,
});

/** The battle before which the sixth place opens. */
const SIXTH = 20;
const SETS: SetId[] = ['overflow', 'packetLoss', 'zeroTrust', 'fork', 'handshake', 'coldStart'];
/** A sketch of the 40 zones of the whole story, to see where these numbers lead. The first 16 are the real ones. */
export const STORY: { power: number; drops: Zone['drops'] }[] = Array.from({ length: 40 }, (_, i) => {
  if (ZONES[i]) return ZONES[i]!;
  const last = ZONES.at(-1)!;
  const n = i - ZONES.length + 1;
  const share = Math.min(1, i / 39);
  return {
    power: Math.round(last.power * (1 + 0.0345 * n)),
    drops: {
      cycles: Math.round(last.drops.cycles * 1.062 ** n * (i >= SIXTH ? 1.2 : 1)), // six to grow instead of five
       scrap: Math.round(last.drops.scrap * 1.035 ** n), fragments: { [FAMILIES[i % 5]!]: 6 } as Partial<Record<Family, number>>,
      sets: [SETS[i % 6]!, SETS[(i + 2) % 6]!], odds: [Math.round(42 - 24 * share), 37, Math.round(17 + 15 * share), 100 - 37 - Math.round(42 - 24 * share) - Math.round(17 + 15 * share)],
    },
  };
});
/** How often a casual player wins, by own power over recommended power. Read off `pnpm balance zones`. */
export const winChance = (ratio: number): number => Math.max(0.05, Math.min(0.98, 0.93 + (ratio - 0.95) * 1.1));

export function playStory(seed: number): Journey {
  // The estimate takes the first five along from the start. A sixth joins them in region 3.
  const five = AGENT_IDS.slice(0, 5);
  let save: Save = { ...newGame(seed), found: five, squad: [...five] };
  const rng = { rng: seed * 7919 };
  const watch = stepWatch(save);
  const extra: number[] = [];
  const powerAt: number[] = [];
  let battles = 0, losses = 0;
  STORY.forEach((zone, i) => {
    if (i === SIXTH) {
      const s = structuredClone(save);
      found(s, 'sleet');
      save = { ...s, squad: [...five, 'sleet'] };
    }
    let again = 0, longest = 0;
    for (let won = false; !won && battles < 1500;) {
      const ratio = squadPower(save) / zone.power;
      const weak = i > 0 && ratio < 0.95;
      const at = weak ? STORY[i - 1]! : zone;
      const wins = random(rng) < (weak ? 0.97 : winChance(ratio));
      battles++;
      if (!wins) losses++;
      else {
        if (weak) longest = Math.max(longest, ++again);
        else {
          won = true;
          powerAt.push(ratio);
        }
        const s = structuredClone(save);
        s.cycles += at.drops.cycles;
        s.scrap += at.drops.scrap;
        // Repeats go where fragments are needed most, so any family can come.
        const least = [...FAMILIES].sort((a, b) => s.agents[AGENT_IDS[FAMILIES.indexOf(a)]!].rank - s.agents[AGENT_IDS[FAMILIES.indexOf(b)]!].rank)[0]!;
        for (const [f, n] of weak ? [[least, 6] as const] : (Object.entries(at.drops.fragments) as [Family, number][])) s.fragments[f] += n;
        s.modules.push(rollModule(s, s.nextModule++, at.drops.sets, rollRarity(s, at.drops.odds)));
        save = s;
      }
      const spent = spend(save);
      save = spent.save;
      watch.after(save, spent.upgrades);
    }
    extra.push(longest);
  });
  return { ...summary(save, battles, losses, extra, watch.gaps, powerAt), hours: (battles * (BATTLE_MINUTES + BETWEEN_MINUTES)) / 60 + OTHER_HOURS };
}
export const winsToRank5 = (): number => Math.ceil(GROWTH.rankCost.reduce((a, b) => a + b) / Object.values(ZONES[0]!.drops.fragments)[0]!);
