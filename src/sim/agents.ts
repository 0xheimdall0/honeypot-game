import { AGENTS, BATTLE, CHIP, HASP_SHIELD, MARK, POWER, RANK, SET3, TICKS_PER_SECOND } from '../content/balance';
import { sweep } from './abilities';
import { free, fullHp, hitEnemy, isActive, isHidden, mark, reveal } from './damage';
import { slowAt } from './enemies';
import { distance, type Routes } from './graph';
import { hasChip, hasRank, hasSet, loadoutOf } from './loadout';
import { random } from './rng';
import type { AgentState, BattleEvent, BattleState, EnemyState } from './types';

export const rangeOf = (state: BattleState, a: Pick<AgentState, 'id' | 'overclock'>): number =>
  AGENTS[a.id].range * (a.id === 'vesper' ? POWER.vesperRange[a.overclock]! : 1) * (a.id === 'tine' && hasChip(state, 'tine', 'a') ? CHIP.longShot.range : 1) * loadoutOf(state, a.id).range;
/** Damage of one shot, before what depends on the target. */
export const agentDamage = (state: BattleState, a: AgentState): number =>
  AGENTS[a.id].damage * (1 + BATTLE.overclockDamage * a.overclock) * loadoutOf(state, a.id).damage * ((a.hotUntil ?? 0) > state.tick ? SET3.coldStart.damage : 1);

function pickTarget(state: BattleState, a: AgentState, enemies: EnemyState[], routes: Routes): EnemyState | undefined {
  const range = rangeOf(state, a);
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

/** Up to `count` targets, best first. */
function pickTargets(state: BattleState, a: AgentState, routes: Routes, count: number): EnemyState[] {
  const chosen: EnemyState[] = [];
  while (chosen.length < count) {
    const e = pickTarget(state, a, chosen.length ? state.enemies.filter((e) => !chosen.includes(e)) : state.enemies, routes);
    if (!e) break;
    chosen.push(e);
  }
  return chosen;
}

/** What growth adds between shots: sweeps that stay, locks that end, Vesper's Lantern. */
function stepPassives(state: BattleState, events: BattleEvent[]): void {
  if (state.sweeps) {
    state.sweeps = state.sweeps.filter((s) => s.until > state.tick);
    if (state.tick % 15 === 0) for (const s of state.sweeps) sweep(state, s.x, s.y, events);
  }
  const hasp = state.agents.find((a) => a.id === 'hasp' && isActive(a));
  if (hasp && hasRank(state, 'hasp', RANK.passive)) {
    for (const a of state.agents) {
      if (!a.lockedBy || distance(a.x, a.y, hasp.x, hasp.y) > rangeOf(state, hasp) + 30) continue;
      a.lockTicks = (a.lockTicks ?? 0) + 1;
      if (a.lockTicks >= RANK.lockSeconds * TICKS_PER_SECOND) free(state, a, events);
    }
  }
}

export function stepAgents(state: BattleState, routes: Routes, events: BattleEvent[]): void {
  stepPassives(state, events);
  for (const a of state.agents) {
    if (a.offlineWhy !== null && state.tick >= a.offlineUntil) {
      if (a.offlineWhy === 'down') a.hp = fullHp(state, a);
      a.offlineWhy = null;
      events.push({ type: 'online', agent: a.id });
    }
    if (!isActive(a)) continue;

    if (a.id === 'hasp' && state.tick % TICKS_PER_SECOND === 0 && !hasChip(state, 'hasp', 'a')) {
      const guard = hasChip(state, 'hasp', 'b');
      for (const ally of state.agents) {
        if (ally.offlineWhy === null && distance(a.x, a.y, ally.x, ally.y) <= rangeOf(state, a) + 30) {
          const grown = loadoutOf(state, 'hasp').hp * loadoutOf(state, ally.id).shield;
          ally.shield = Math.max(ally.shield, Math.min(HASP_SHIELD.max * (guard ? CHIP.guardian.max : 1) * grown, ally.shield + HASP_SHIELD.perSecond * (guard ? CHIP.guardian.shield : 1) * grown));
        }
      }
    }
    if (a.id === 'vesper') {
      for (const e of state.enemies) if (e.kind === 'trojan' && distance(a.x, a.y, e.x, e.y) <= rangeOf(state, a)) reveal(e, events);
      if (hasChip(state, 'vesper', 'b') && state.tick % 15 === 0) {
        for (const e of state.enemies) if (!isHidden(e) && distance(a.x, a.y, e.x, e.y) <= rangeOf(state, a)) mark(state, e, state.tick + 20, CHIP.lantern.bonus);
      }
    }

    if (state.tick < a.nextShot) continue;
    const long = a.id === 'tine' && hasChip(state, 'tine', 'a');
    const volley = a.id === 'tine' && hasChip(state, 'tine', 'b');
    const lantern = a.id === 'vesper' && hasChip(state, 'vesper', 'b');
    const damage = agentDamage(state, a) * (long ? CHIP.longShot.damage : volley ? CHIP.volley.damage : lantern ? CHIP.lantern.damage : 1);
    const forked = hasSet(state, a.id, 'fork') && ((a.shots ?? 0) + 1) % SET3.fork.every === 0;
    const held = a.id === 'lintel' ? state.enemies.filter((e) => e.mode === 'held' && e.from === a.node && e.hp > 0) : [];
    const targets = held.length ? held : pickTargets(state, a, routes, (volley ? CHIP.volley.targets : 1) + (forked ? 1 : 0));
    if (!targets.length) continue;
    if (hasSet(state, a.id, 'fork')) a.shots = (a.shots ?? 0) + 1;
    a.nextShot = state.tick + Math.floor(AGENTS[a.id].every * (long ? CHIP.longShot.every : 1) * TICKS_PER_SECOND);
    const hasp = state.agents.find((h) => h.id === 'hasp' && isActive(h));
    for (const e of targets) {
      events.push({ type: 'shot', agent: a.id, enemy: e.id, x: e.x, y: e.y });
      const first = a.id === 'tine' && !e.struck && hasRank(state, 'tine', RANK.passive);
      if (first) e.struck = true;
      hitEnemy(state, e, first ? damage * RANK.firstShot : damage, events);
      if (a.id === 'vesper') {
        const spotlight = hasChip(state, 'vesper', 'a');
        if (spotlight) for (const o of state.enemies) if (o !== e && o.mark === CHIP.spotlight.bonus) o.markedUntil = 0;
        mark(state, e, state.tick + MARK.shotSeconds * TICKS_PER_SECOND, spotlight ? CHIP.spotlight.bonus : MARK.bonus);
      }
      if (hasSet(state, a.id, 'packetLoss') && e.mode === 'move' && slowAt(state, hasp, e.x, e.y) > 0 && random(state) < SET3.packetLoss.chance) e.pos = Math.max(0, e.pos - SET3.packetLoss.back);
    }
  }
}
