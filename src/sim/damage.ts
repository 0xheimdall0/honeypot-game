import { AGENTS, BATTLE, ENEMIES, MARK, TICKS_PER_SECOND } from '../content/balance';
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
  e.hp -= amount * (e.markedUntil > state.tick ? 1 + MARK.bonus : 1);
  if (e.hp > 0) return;
  state.stats.kills++;
  state.bandwidth += ENEMIES[e.kind].reward;
  if (e.kind === 'controller') state.cutWaves.push(e.wave);
  const locked = state.agents.find((a) => a.lockedBy === e.id);
  if (locked) free(state, locked, events);
  events.push({ type: 'killed', enemy: e.id, kind: e.kind, x: e.x, y: e.y });
}

/** Ends a lock. The ransomware, if alive, moves on and can't lock again. */
export function free(state: BattleState, a: AgentState, events: BattleEvent[]): void {
  const e = state.enemies.find((e) => e.id === a.lockedBy);
  a.lockedBy = 0;
  if (e) {
    e.mode = 'node';
    e.spent = true;
  }
  events.push({ type: 'freed', agent: a.id });
}

export function hitAgent(state: BattleState, a: AgentState, amount: number, events: BattleEvent[]): void {
  if (a.offlineWhy !== null || amount <= 0) return;
  const absorbed = Math.min(a.shield, amount);
  a.shield -= absorbed;
  a.hp -= amount - absorbed;
  events.push({ type: 'agentHit', agent: a.id, amount });
  if (a.hp > 0) return;
  a.hp = 0;
  a.offlineWhy = 'down';
  a.offlineUntil = state.tick + BATTLE.rebootSeconds * TICKS_PER_SECOND;
  if (a.lockedBy) free(state, a, events);
  events.push({ type: 'down', agent: a.id });
}

export const fullHp = (a: AgentState): number => AGENTS[a.id].hp;
export const removeDead = (state: BattleState): void => {
  if (state.enemies.some((e) => e.hp <= 0)) state.enemies = state.enemies.filter((e) => e.hp > 0);
};
