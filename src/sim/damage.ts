import { AGENTS, BATTLE, CHIP, ENEMIES, MARK, RANK, SET3, TICKS_PER_SECOND } from '../content/balance';
import { distance } from './graph';
import { hasChip, hasRank, hasSet, loadoutOf } from './loadout';
import type { AgentState, BattleEvent, BattleState, EnemyState } from './types';

export const isActive = (a: AgentState): boolean => a.offlineWhy === null && a.lockedBy === 0;
export const isHidden = (e: EnemyState): boolean => e.kind === 'traffic' || (e.kind === 'trojan' && !e.revealed);

export function reveal(e: EnemyState, events: BattleEvent[]): void {
  if (e.kind !== 'trojan' || e.revealed) return;
  e.revealed = true;
  events.push({ type: 'revealed', enemy: e.id, kind: e.kind, x: e.x, y: e.y });
}

export function hitEnemy(state: BattleState, e: EnemyState, amount: number, events: BattleEvent[]): void {
  if (e.kind === 'traffic' || e.hp <= 0) return;
  const marked = e.markedUntil > state.tick;
  e.hp -= amount * (marked ? 1 + (e.mark ?? MARK.bonus) : 1);
  if (e.hp > 0) return;
  state.stats.kills++;
  state.bandwidth += ENEMIES[e.kind].reward;
  if (marked && hasRank(state, 'vesper', RANK.passive) && state.agents.some((a) => a.id === 'vesper' && isActive(a))) state.bandwidth += RANK.markReward;
  if (e.kind === 'controller') state.cutWaves.push(e.wave);
  const locked = state.agents.find((a) => a.lockedBy === e.id);
  if (locked) free(state, locked, events);
  events.push({ type: 'killed', enemy: e.id, kind: e.kind, x: e.x, y: e.y });
}

/** Ends a lock. The ransomware, if alive, moves on and can't lock again. */
export function free(state: BattleState, a: AgentState, events: BattleEvent[]): void {
  const e = state.enemies.find((e) => e.id === a.lockedBy);
  a.lockedBy = 0;
  delete a.lockTicks;
  if (e) {
    e.mode = 'node';
    e.spent = true;
  }
  events.push({ type: 'freed', agent: a.id });
}

export function hitAgent(state: BattleState, a: AgentState, amount: number, events: BattleEvent[]): void {
  if (a.offlineWhy !== null || amount <= 0) return;
  const hit = a.id === 'murmur' && hasChip(state, 'murmur', 'a') ? amount * CHIP.siren.taken : amount;
  const absorbed = Math.min(a.shield, hit);
  a.shield -= absorbed;
  a.hp -= hit - absorbed;
  if (absorbed > 0 && a.shield <= 0 && hasSet(state, a.id, 'overflow')) blast(state, a.x, a.y, SET3.overflow.reach, SET3.overflow.damage * loadoutOf(state, a.id).damage, events);
  events.push({ type: 'agentHit', agent: a.id, amount });
  if (a.hp > 0) return;
  if (a.id === 'lintel' && !a.stoodUp && hasRank(state, 'lintel', RANK.passive)) {
    a.stoodUp = true;
    a.hp = fullHp(state, a) * RANK.standUp;
    return;
  }
  state.stats.downs = (state.stats.downs ?? 0) + 1;
  a.hp = 0;
  a.offlineWhy = 'down';
  a.offlineUntil = state.tick + BATTLE.rebootSeconds * TICKS_PER_SECOND;
  if (a.lockedBy) free(state, a, events);
  events.push({ type: 'down', agent: a.id });
}

/** Hurts every enemy around a point. */
export function blast(state: BattleState, x: number, y: number, reach: number, amount: number, events: BattleEvent[]): void {
  events.push({ type: 'burst', x, y, reach });
  for (const e of state.enemies) if (!isHidden(e) && distance(x, y, e.x, e.y) <= reach) hitEnemy(state, e, amount, events);
}
/** Marks an enemy. A stronger mark that is still there stays. */
export function mark(state: BattleState, e: EnemyState, until: number, bonus = MARK.bonus): void {
  if (e.markedUntil > state.tick && (e.mark ?? MARK.bonus) > bonus) return;
  if (e.markedUntil <= state.tick || (e.mark ?? MARK.bonus) !== bonus) e.markedUntil = 0;
  e.markedUntil = Math.max(e.markedUntil, until);
  if (bonus === MARK.bonus) delete e.mark;
  else e.mark = bonus;
}

export const fullHp = (state: BattleState, a: AgentState): number => AGENTS[a.id].hp * loadoutOf(state, a.id).hp;
export const removeDead = (state: BattleState): void => {
  if (state.enemies.some((e) => e.hp <= 0)) state.enemies = state.enemies.filter((e) => e.hp > 0);
};
