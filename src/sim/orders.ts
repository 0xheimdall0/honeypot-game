import { AGENTS, BATTLE, CHIP, SET3, TICKS_PER_SECOND } from '../content/balance';
import { useAbility } from './abilities';
import { graphOf } from './graph';
import { hasChip, hasSet, loadoutOf } from './loadout';
import type { BattleEvent, BattleState, Order, Refusal } from './types';

/** Why an order can't be done now, or null. */
export function whyNot(state: BattleState, order: Order): Refusal | null {
  if (state.phase !== 'playing') return 'invalid';
  const agent = state.agents.find((a) => a.id === order.agent);
  if (order.type === 'deploy' || order.type === 'reroute') {
    if (graphOf(state.def.network).nodes.get(order.node)?.kind !== 'socket') return 'invalid';
  }
  if (order.type === 'deploy') {
    if (agent || !state.def.agents.includes(order.agent)) return 'invalid';
    if (state.agents.some((a) => a.node === order.node)) return 'occupied';
    return state.bandwidth < AGENTS[order.agent].cost ? 'bandwidth' : null;
  }
  if (!agent) return 'invalid';
  if (order.type === 'overclock') {
    const cost = BATTLE.overclockCost[agent.overclock];
    if (cost === undefined) return 'invalid';
    return state.bandwidth < cost ? 'bandwidth' : null;
  }
  if (agent.lockedBy) return 'locked';
  if (order.type === 'reroute') {
    if (agent.id === 'lintel' && hasChip(state, 'lintel', 'a')) return 'fixed';
    if (agent.offlineWhy === 'down') return 'offline';
    if (agent.moveReadyAt > state.tick) return 'moving';
    return state.agents.some((a) => a.node === order.node) ? 'occupied' : null;
  }
  if (agent.offlineWhy !== null) return 'offline';
  return agent.abilityReadyAt > state.tick ? 'cooldown' : null;
}

/** Carries out one order between two ticks, also while paused. */
export function applyOrder(state: BattleState, order: Order): BattleEvent[] {
  const reason = whyNot(state, order);
  if (reason) return [{ type: 'refused', order, reason }];
  const events: BattleEvent[] = [];
  const agent = state.agents.find((a) => a.id === order.agent);
  if (order.type === 'deploy') {
    const { x, y } = graphOf(state.def.network).nodes.get(order.node)!;
    const own = loadoutOf(state, order.agent);
    state.bandwidth -= AGENTS[order.agent].cost - own.refund;
    state.agents.push({
      id: order.agent, node: order.node, x, y, hp: AGENTS[order.agent].hp * own.hp, shield: 0, overclock: 0,
      offlineUntil: 0, offlineWhy: null, moveReadyAt: 0, abilityReadyAt: 0, nextShot: 0, lockedBy: 0,
    });
    events.push({ type: 'deployed', agent: order.agent });
  } else if (order.type === 'overclock') {
    state.bandwidth -= BATTLE.overclockCost[agent!.overclock]!;
    agent!.overclock++;
    events.push({ type: 'overclocked', agent: order.agent });
  } else if (order.type === 'reroute') {
    const { x, y } = graphOf(state.def.network).nodes.get(order.node)!;
    const cold = hasSet(state, agent!.id, 'coldStart');
    const offline = Math.floor(BATTLE.rerouteOffline * (cold ? SET3.coldStart.offline : 1) * TICKS_PER_SECOND);
    if (cold) agent!.hotUntil = state.tick + offline + SET3.coldStart.seconds * TICKS_PER_SECOND;
    if (agent!.id === 'murmur' && hasChip(state, 'murmur', 'b')) state.echo = { node: agent!.node, until: state.tick + CHIP.mirage.seconds * TICKS_PER_SECOND, fresh: true };
    Object.assign(agent!, {
      node: order.node, x, y, offlineWhy: 'moving', offlineUntil: state.tick + offline,
      moveReadyAt: state.tick + offline + BATTLE.rerouteWait * TICKS_PER_SECOND,
    });
    events.push({ type: 'rerouted', agent: order.agent });
  } else if (!useAbility(state, agent!, order.x, order.y, events)) {
    return [{ type: 'refused', order, reason: 'invalid' }];
  }
  return events;
}
