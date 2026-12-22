import { ABILITY, RANK, SET3, TICKS_PER_SECOND } from '../content/balance';
import { free, hitEnemy, isActive, mark, removeDead, reveal } from './damage';
import { distance, graphOf } from './graph';
import { hasRank, hasSet, loadoutOf, rechargeOf } from './loadout';
import type { AgentId, AgentState, BattleEvent, BattleState } from './types';

const near = <T>(items: readonly T[], away: (item: T) => number, reach: number): T | undefined => {
  let best: T | undefined;
  let least = reach;
  for (const item of items) {
    const d = away(item);
    if (d <= least) {
      best = item;
      least = d;
    }
  }
  return best;
};

/** The cable closest to a point, for Seal. */
export function cableAt(state: BattleState, x: number, y: number): number | undefined {
  const graph = graphOf(state.def.network);
  return near(graph.cables.map((_, i) => i), (i) => {
    const p = graph.nodes.get(graph.cables[i]!.a)!;
    const q = graph.nodes.get(graph.cables[i]!.b)!;
    const length = graph.cables[i]!.length;
    const t = Math.max(0, Math.min(1, ((x - p.x) * (q.x - p.x) + (y - p.y) * (q.y - p.y)) / (length * length)));
    return distance(x, y, p.x + (q.x - p.x) * t, p.y + (q.y - p.y) * t);
  }, ABILITY.sealReach);
}

/** The node closest to a point, for Echo. */
export const echoNodeAt = (state: BattleState, x: number, y: number): string | undefined =>
  near(state.def.network.nodes.filter((n) => n.kind === 'socket' || n.kind === 'relay'), (n) => distance(x, y, n.x, n.y), ABILITY.echoReach)?.id;

/** The agent closest to a point, for Unlock. */
export const agentAt = (state: BattleState, x: number, y: number): AgentState | undefined =>
  near(state.agents, (a) => distance(x, y, a.x, a.y), ABILITY.unlockReach);

export function sweep(state: BattleState, x: number, y: number, events: BattleEvent[]): void {
  for (const e of state.enemies) {
    if (e.kind === 'traffic' || distance(x, y, e.x, e.y) > ABILITY.sweepRadius) continue;
    reveal(e, events);
    mark(state, e, state.tick + ABILITY.sweepSeconds * TICKS_PER_SECOND);
  }
}

type Ability = (state: BattleState, agent: AgentState, x: number, y: number, events: BattleEvent[]) => boolean;

/** Each returns false, and changes nothing, when there is nothing to aim at. */
const abilities: Record<AgentId, Ability> = {
  lintel(state, _agent, x, y) {
    const cable = cableAt(state, x, y);
    if (cable === undefined) return false;
    const hurt = hasRank(state, 'lintel', RANK.ability) ? { hurt: RANK.sealHurt * loadoutOf(state, 'lintel').damage } : {};
    state.seals.push({ cable, until: state.tick + ABILITY.sealSeconds * TICKS_PER_SECOND, ...hurt });
    return true;
  },
  tine(state, agent, x, y, events) {
    const length = distance(agent.x, agent.y, x, y);
    if (length < 1) return false;
    const dx = (x - agent.x) / length;
    const dy = (y - agent.y) / length;
    for (const e of state.enemies) {
      const along = (e.x - agent.x) * dx + (e.y - agent.y) * dy;
      const beside = Math.abs((e.x - agent.x) * dy - (e.y - agent.y) * dx);
      if (along < -ABILITY.lanceHalfWidth || along > ABILITY.lanceLength || beside > ABILITY.lanceHalfWidth) continue;
      reveal(e, events);
      hitEnemy(state, e, ABILITY.lanceDamage * loadoutOf(state, 'tine').damage, events);
    }
    removeDead(state);
    return true;
  },
  murmur(state, _agent, x, y) {
    const node = echoNodeAt(state, x, y);
    if (node === undefined) return false;
    const burst = hasRank(state, 'murmur', RANK.ability) ? { burst: RANK.burst * loadoutOf(state, 'murmur').damage } : {};
    state.echo = { node, until: state.tick + ABILITY.echoSeconds * TICKS_PER_SECOND, fresh: true, ...burst };
    return true;
  },
  hasp(state, _agent, x, y, events) {
    const target = agentAt(state, x, y);
    if (!target || target.offlineWhy !== null) return false;
    if (target.lockedBy) free(state, target, events);
    const shield = (a: AgentState, share: number) => (a.shield = Math.max(a.shield, share * ABILITY.unlockShield * loadoutOf(state, 'hasp').hp * loadoutOf(state, a.id).shield));
    shield(target, 1);
    if (hasRank(state, 'hasp', RANK.ability)) {
      for (const a of state.agents) if (a !== target && a.offlineWhy === null && distance(a.x, a.y, target.x, target.y) <= RANK.unlockReach) shield(a, RANK.unlockAround);
    }
    return true;
  },
  vesper(state, _agent, x, y, events) {
    sweep(state, x, y, events);
    if (hasRank(state, 'vesper', RANK.ability)) (state.sweeps ??= []).push({ x, y, until: state.tick + RANK.sweepStays * TICKS_PER_SECOND });
    return true;
  },
};

export function useAbility(state: BattleState, agent: AgentState, x: number, y: number, events: BattleEvent[]): boolean {
  const effects: BattleEvent[] = [];
  const kills = state.stats.kills;
  if (!abilities[agent.id](state, agent, x, y, effects)) return false;
  agent.abilityReadyAt = state.tick + rechargeOf(state, agent.id);
  if (agent.id === 'tine' && hasRank(state, 'tine', RANK.ability)) agent.abilityReadyAt -= Math.min(RANK.lanceBackMax, (state.stats.kills - kills) * RANK.lanceBack) * TICKS_PER_SECOND;
  if (hasSet(state, agent.id, 'handshake')) {
    const waiting = state.agents.filter((a) => a !== agent && isActive(a) && a.abilityReadyAt > state.tick);
    const friend = near(waiting, (a) => distance(agent.x, agent.y, a.x, a.y), Infinity);
    if (friend) friend.abilityReadyAt -= SET3.handshake.seconds * TICKS_PER_SECOND;
  }
  events.push({ type: 'ability', agent: agent.id, x, y, fromX: agent.x, fromY: agent.y }, ...effects);
  return true;
}
