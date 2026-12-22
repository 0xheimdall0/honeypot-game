import { BATTLE, RANK, TICKS_PER_SECOND, VARIANT } from '../content/balance';
import { stepAgents } from './agents';
import { blast, hitEnemy, isActive, isHidden, removeDead } from './damage';
import { stepEffects } from './effects';
import { spawn, stepEnemies } from './enemies';
import { distance, graphOf, routes } from './graph';
import { applyOrder } from './orders';
import type { BattleDef, BattleEvent, BattleState, Order } from './types';

export function createBattle(def: BattleDef, seed: number): BattleState {
  return {
    def, tick: 0, rng: seed | 0, phase: 'playing', core: BATTLE.core, bandwidth: BATTLE.startBandwidth,
    wave: 0, waveStart: 0, clearAt: -1, spawned: def.waves[0]!.map(() => 0), nextId: 1,
    agents: [], enemies: [], seals: [], echo: null, cutWaves: [],
    stats: { wormCopies: 0, kills: 0, coreDamage: {} },
  };
}

function stepWaves(state: BattleState, events: BattleEvent[]): void {
  const groups = state.def.waves[state.wave]!;
  const seconds = (state.tick - state.waveStart) / TICKS_PER_SECOND;
  groups.forEach((g, i) => {
    while (state.spawned[i]! < g.count && seconds >= g.at + state.spawned[i]! * g.gap) {
      spawn(state, g.kind, g.entry);
      state.spawned[i]!++;
    }
  });
  const allOut = groups.every((g, i) => state.spawned[i] === g.count);
  const clear = allOut && state.enemies.every((e) => e.kind === 'traffic');
  if (!clear) state.clearAt = -1;
  else if (state.clearAt < 0) state.clearAt = state.tick;

  if (state.wave === state.def.waves.length - 1) {
    if (clear && state.enemies.length === 0) {
      state.phase = 'won';
      events.push({ type: 'won' });
    }
    return;
  }
  if (seconds >= BATTLE.waveSeconds || (clear && state.tick - state.clearAt >= BATTLE.clearPause * TICKS_PER_SECOND)) {
    if (!allOut) return;
    state.wave++;
    state.waveStart = state.tick;
    state.clearAt = -1;
    state.spawned = state.def.waves[state.wave]!.map(() => 0);
    events.push({ type: 'wave', wave: state.wave });
  }
}

/** Moves the battle forward by one tick, 1/30 of a second. */
export function step(state: BattleState, orders: readonly Order[]): BattleEvent[] {
  if (state.phase !== 'playing') return [];
  const hadEcho = state.echo;
  const events = orders.flatMap((order) => applyOrder(state, order));
  state.tick++;
  if (state.tick % (TICKS_PER_SECOND / 2) === 0) state.bandwidth += (BATTLE.bandwidthPerSecond / 2) * (state.def.income ?? 1);

  if (state.echo && state.echo.until <= state.tick) {
    const n = graphOf(state.def.network).nodes.get(state.echo.node)!;
    if (state.echo.burst) blast(state, n.x, n.y, RANK.burstReach, state.echo.burst, events, 'murmur');
    const { then } = state.echo;
    const murmur = state.agents.find((a) => a.id === 'murmur' && isActive(a));
    state.echo = then && murmur ? { node: murmur.node, until: state.tick + then, fresh: true, ...(state.echo.burst ? { burst: state.echo.burst } : {}) } : null;
  } else if (state.echo?.hurt && state.tick % (TICKS_PER_SECOND / 2) === 0) {
    const n = graphOf(state.def.network).nodes.get(state.echo.node)!;
    for (const e of state.enemies) if (!isHidden(e) && distance(n.x, n.y, e.x, e.y) <= VARIANT.static.reach) hitEnemy(state, e, state.echo.hurt / 2, events, 'murmur');
  }
  state.seals = state.seals.filter((s) => s.until > state.tick);
  const way = routes(state);
  // Enemies already on a cable only reconsider when the false Core appears or fades.
  const turned = state.echo !== hadEcho || state.echo?.fresh === true;
  if (state.echo) delete state.echo.fresh;
  stepEnemies(state, way, turned, events);
  stepAgents(state, way, events);
  stepEffects(state, events);
  removeDead(state);

  if (state.core <= 0) {
    state.phase = 'lost';
    events.push({ type: 'lost' });
    return events;
  }
  stepWaves(state, events);
  return events;
}

/** Short fingerprint of everything that can change, to compare two battles. */
export function hashState(state: BattleState): string {
  const text = JSON.stringify({ ...state, def: state.def.network.id });
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
  return (hash >>> 0).toString(16);
}
