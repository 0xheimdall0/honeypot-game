import { BATTLE } from '../content/balance';
import { enemiesOf, zoneOf, type Challenge } from '../content/zones';
import { createBattle } from '../sim/battle';
import { random } from '../sim/rng';
import type { BattleDef, BattleState } from '../sim/types';
import { edit } from './agents';
import { loadout } from './power';
import type { Result, Save } from './types';

const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

/** The battle as this squad would meet it. */
export function battleFor(save: Save, zoneId: string): BattleDef {
  const zone = zoneOf(zoneId);
  return { network: zone.network, waves: zone.waves, agents: [...save.squad], tough: zone.tough, loadouts: Object.fromEntries(save.squad.map((a) => [a, loadout(save, a)])) };
}
export const startBattle = (save: Save, zone: string): Result => edit(save, (s) => {
  if (s.battle) return 'waiting';
  const seed = Math.floor(random(s) * 2147483647);
  s.battle = { zone, state: createBattle(battleFor(s, zone), seed) };
  s.seen = [...new Set([...s.seen, ...enemiesOf(zoneOf(zone)).map((k) => `met.${k}`)])];
});
/** Stores the battle as it is now. */
export const checkpoint = (save: Save, state: BattleState): Result => edit(save, (s) => {
  if (!s.battle) return 'missing';
  s.battle = { zone: s.battle.zone, state: copy(state) };
});
/** The stored battle, as a copy that can be played. */
export const resumeBattle = (save: Save): BattleState | null => save.battle && copy(save.battle.state);

const MET: Record<Challenge, (state: BattleState) => boolean> = {
  noCopies: (s) => s.stats.wormCopies === 0,
  noLocks: (s) => !s.stats.locks,
  noneDown: (s) => !s.stats.downs,
  noBlast: (s) => !s.stats.blasts,
};
export function starsOf(zone: string, state: BattleState): [boolean, boolean, boolean] {
  const won = state.phase === 'won';
  return [won, won && state.core === BATTLE.core, won && MET[zoneOf(zone).challenge](state)];
}
