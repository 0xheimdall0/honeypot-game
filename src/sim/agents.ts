import { AGENTS, BATTLE, HASP_SHIELD, MARK, POWER, TICKS_PER_SECOND } from '../content/balance';
import { fullHp, hitEnemy, isActive, isHidden, reveal } from './damage';
import { distance, type Routes } from './graph';
import type { AgentState, BattleEvent, BattleState, EnemyState } from './types';

export const rangeOf = (a: AgentState): number => AGENTS[a.id].range * (a.id === 'vesper' ? POWER.vesperRange[a.overclock]! : 1);

function pickTarget(a: AgentState, enemies: EnemyState[], routes: Routes): EnemyState | undefined {
  const range = rangeOf(a);
  let best: EnemyState | undefined;
  let bestScore = -Infinity;
  for (const e of enemies) {
    if (e.hp <= 0 || isHidden(e) || distance(a.x, a.y, e.x, e.y) > range) continue;
    // Tine goes for the toughest target, the others for the one closest to the Core.
    const score = a.id === 'tine' ? e.hp : -((routes.left.get(e.to) ?? 9999) - e.pos);
    if (score > bestScore) {
      best = e;
      bestScore = score;
    }
  }
  return best;
}

export function stepAgents(state: BattleState, routes: Routes, events: BattleEvent[]): void {
  for (const a of state.agents) {
    if (a.offlineWhy !== null && state.tick >= a.offlineUntil) {
      if (a.offlineWhy === 'down') a.hp = fullHp(a);
      a.offlineWhy = null;
      events.push({ type: 'online', agent: a.id });
    }
    if (!isActive(a)) continue;

    if (a.id === 'hasp' && state.tick % TICKS_PER_SECOND === 0) {
      for (const ally of state.agents) {
        if (ally.offlineWhy === null && distance(a.x, a.y, ally.x, ally.y) <= rangeOf(a) + 30) {
          ally.shield = Math.max(ally.shield, Math.min(HASP_SHIELD.max, ally.shield + HASP_SHIELD.perSecond));
        }
      }
    }
    if (a.id === 'vesper') {
      for (const e of state.enemies) if (e.kind === 'trojan' && distance(a.x, a.y, e.x, e.y) <= rangeOf(a)) reveal(e, events);
    }

    if (state.tick < a.nextShot) continue;
    const damage = AGENTS[a.id].damage * (1 + BATTLE.overclockDamage * a.overclock);
    const held = a.id === 'lintel' ? state.enemies.filter((e) => e.mode === 'held' && e.from === a.node && e.hp > 0) : [];
    const target = held.length ? undefined : pickTarget(a, state.enemies, routes);
    const targets = target ? [target] : held;
    if (!targets.length) continue;
    a.nextShot = state.tick + Math.floor(AGENTS[a.id].every * TICKS_PER_SECOND);
    for (const e of targets) {
      events.push({ type: 'shot', agent: a.id, enemy: e.id, x: e.x, y: e.y });
      hitEnemy(state, e, damage, events);
      if (a.id === 'vesper') e.markedUntil = Math.max(e.markedUntil, state.tick + MARK.shotSeconds * TICKS_PER_SECOND);
    }
  }
}
