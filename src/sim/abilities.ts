import { ABILITY, CHILL, MARK, RANK, SET3, TICKS_PER_SECOND, VARIANT } from '../content/balance';
import { freeze } from './effects';
import { free, fullHp, hitEnemy, isActive, mark, removeDead, reveal } from './damage';
import { routes, distance, graphOf } from './graph';
import { hasRank, hasSet, loadoutOf, rechargeOf } from './loadout';
import type { AgentId, AgentState, BattleEvent, BattleState, EnemyState, VariantId } from './types';

const secs = (n: number): number => Math.floor(n * TICKS_PER_SECOND);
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
    reveal(e, events, true);
    mark(state, e, state.tick + ABILITY.sweepSeconds * TICKS_PER_SECOND);
  }
}

/** Sets a cable on fire. From rank 3 also those that lead into it, seen from the Core. */
function ignite(state: BattleState, x: number, y: number, heat: number, seconds: number): boolean {
  const cable = cableAt(state, x, y);
  if (cable === undefined) return false;
  const hurt = ABILITY.flareHurt * heat * loadoutOf(state, 'cinder').damage;
  const until = state.tick + secs(seconds);
  const burns = (state.burns ??= []);
  burns.push({ cable, until, hurt });
  if (hasRank(state, 'cinder', RANK.ability)) for (const i of graphOf(state.def.network).at.get(outer(state, cable).far)!) if (i !== cable) burns.push({ cable: i, until, hurt: hurt * RANK.flareSpread });
  return true;
}
/** The two ends of a cable. `far` is the one farther from the Core. */
function outer(state: BattleState, cable: number): { far: string; near: string } {
  const { left } = routes({ ...state, echo: null, seals: [], agents: [] });
  const { a, b } = graphOf(state.def.network).cables[cable]!;
  return (left.get(a) ?? Infinity) > (left.get(b) ?? Infinity) ? { far: a, near: b } : { far: b, near: a };
}
const hail = (state: BattleState) => ({ until: state.tick + secs(ABILITY.hailSeconds + (hasRank(state, 'sleet', RANK.ability) ? RANK.hailMore : 0)), hurt: ABILITY.hailHurt * loadoutOf(state, 'sleet').damage, reach: ABILITY.hailRadius });
/** The enemy closest to a point that the swarm can cling to. */
function cling(state: BattleState, x: number, y: number, events: BattleEvent[], gain?: number): boolean {
  const target = near(state.enemies.filter((e) => e.kind !== 'traffic'), (e) => distance(x, y, e.x, e.y), ABILITY.swarmReach);
  if (!target) return false;
  reveal(target, events, true);
  target.swarm = { until: state.tick + secs(ABILITY.swarmSeconds), hurt: gain ? 0 : ABILITY.swarmHurt * loadoutOf(state, 'moth').damage, jumps: hasRank(state, 'moth', RANK.ability) ? RANK.swarmJumps : 1, ...(gain ? { gain } : {}) };
  return true;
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
  cinder: (state, _agent, x, y) => ignite(state, x, y, 1, ABILITY.flareSeconds),
  sleet(state, _agent, x, y) {
    (state.storms ??= []).push({ x, y, ...hail(state) });
    return true;
  },
  rime(state, _agent, x, y) {
    for (const e of state.enemies) if (e.kind !== 'traffic' && distance(x, y, e.x, e.y) <= ABILITY.freezeRadius) freeze(state, e, ABILITY.freezeSeconds);
    return true;
  },
  moth: (state, _agent, x, y, events) => cling(state, x, y, events),
};

const burstOf = (state: BattleState) => (hasRank(state, 'murmur', RANK.ability) ? { burst: RANK.burst * loadoutOf(state, 'murmur').damage } : {});
const lance = (state: BattleState): number => ABILITY.lanceDamage * loadoutOf(state, 'tine').damage;
/** Everything on a line from the agent, or in a fan when it gets wider with `spread`. */
function inFront(state: BattleState, agent: AgentState, x: number, y: number, reach: number, spread = 0): EnemyState[] {
  const length = distance(agent.x, agent.y, x, y);
  if (length < 1) return [];
  const dx = (x - agent.x) / length;
  const dy = (y - agent.y) / length;
  return state.enemies.filter((e) => {
    const along = (e.x - agent.x) * dx + (e.y - agent.y) * dy;
    const beside = Math.abs((e.x - agent.x) * dy - (e.y - agent.y) * dx);
    return along >= -ABILITY.lanceHalfWidth && along <= reach && beside <= ABILITY.lanceHalfWidth + Math.max(0, along) * spread;
  });
}

/** What the other side of an agent does instead. */
const others: Record<VariantId, Ability> = {
  rake(state, agent, x, y, events) {
    if (distance(agent.x, agent.y, x, y) < 1) return false;
    for (const e of inFront(state, agent, x, y, VARIANT.rake.length, VARIANT.rake.spread)) {
      reveal(e, events);
      hitEnemy(state, e, lance(state) * VARIANT.rake.damage, events);
    }
    removeDead(state);
    return true;
  },
  spire(state, agent, x, y, events) {
    const target = inFront(state, agent, x, y, ABILITY.lanceLength).filter((e) => e.kind !== 'traffic').sort((a, b) => b.hp - a.hp)[0];
    if (!target) return false;
    reveal(target, events);
    hitEnemy(state, target, lance(state) * VARIANT.spire.damage, events);
    removeDead(state);
    return true;
  },
  sluice(state, _agent, x, y) {
    const cable = cableAt(state, x, y);
    if (cable === undefined) return false;
    // It lasts twice as long, so it hurts half as much each second.
    const hurt = hasRank(state, 'lintel', RANK.ability) ? { hurt: (RANK.sealHurt * loadoutOf(state, 'lintel').damage) / 2 } : {};
    state.seals.push({ cable, until: state.tick + secs(VARIANT.sluice.seconds), slow: VARIANT.sluice.slow, ...hurt });
    return true;
  },
  recoil(state, _agent, x, y, events) {
    const cable = cableAt(state, x, y);
    if (cable === undefined) return false;
    const { left } = routes({ ...state, echo: null, seals: [], agents: [] });
    for (const e of state.enemies) {
      if (e.mode !== 'move' || e.cable !== cable || e.kind === 'traffic') continue;
      // Back is away from the real Core, also for those an Echo has turned around.
      if ((left.get(e.from) ?? 0) < (left.get(e.to) ?? 0)) [e.from, e.to] = [e.to, e.from];
      e.pos = 0;
      if (hasRank(state, 'lintel', RANK.ability)) hitEnemy(state, e, RANK.sealHurt * VARIANT.recoil.hurt * loadoutOf(state, 'lintel').damage, events);
    }
    removeDead(state);
    return true;
  },
  vigil(state, _agent, _x, _y, events) {
    const until = state.tick + secs(VARIANT.vigil.seconds + (hasRank(state, 'vesper', RANK.ability) ? VARIANT.vigil.more : 0));
    for (const e of state.enemies) {
      if (e.kind === 'traffic') continue;
      reveal(e, events, true);
      mark(state, e, until, MARK.bonus * VARIANT.vigil.bonus);
    }
    return true;
  },
  needle(state, _agent, x, y, events) {
    const target = near(state.enemies.filter((e) => e.kind !== 'traffic'), (e) => distance(x, y, e.x, e.y), VARIANT.needle.reach);
    if (!target) return false;
    reveal(target, events, true);
    mark(state, target, state.tick + secs(hasRank(state, 'vesper', RANK.ability) ? 9999 : VARIANT.needle.seconds), MARK.bonus * VARIANT.needle.bonus);
    return true;
  },
  chorus(state, _agent, x, y) {
    const node = echoNodeAt(state, x, y);
    if (node === undefined) return false;
    state.echo = { node, until: state.tick + secs(VARIANT.chorus.seconds), fresh: true, then: secs(VARIANT.chorus.seconds), ...burstOf(state) };
    return true;
  },
  static(state, _agent, x, y) {
    const node = echoNodeAt(state, x, y);
    if (node === undefined) return false;
    state.echo = { node, until: state.tick + secs(VARIANT.static.seconds), fresh: true, hurt: VARIANT.static.perSecond * loadoutOf(state, 'murmur').damage, ...burstOf(state) };
    return true;
  },
  skeleton(state, _agent, _x, _y, events) {
    const needy = state.agents.filter((a) => a.lockedBy || a.offlineWhy === 'down');
    for (const a of needy) {
      if (a.lockedBy) free(state, a, events);
      if (a.offlineWhy !== 'down') continue;
      a.offlineWhy = null;
      a.hp = fullHp(state, a) * (hasRank(state, 'hasp', RANK.ability) ? 1 : VARIANT.skeleton.hp);
      events.push({ type: 'online', agent: a.id });
    }
    return needy.length > 0;
  },
  kiln: (state, _agent, x, y) => ignite(state, x, y, VARIANT.kiln.heat, VARIANT.kiln.seconds),
  smoke(state, _agent, x, y) {
    const cable = cableAt(state, x, y);
    if (cable === undefined) return false;
    (state.burns ??= []).push({ cable, until: state.tick + secs(VARIANT.smoke.seconds + (hasRank(state, 'cinder', RANK.ability) ? VARIANT.smoke.more : 0)), hurt: ABILITY.flareHurt * VARIANT.smoke.heat * loadoutOf(state, 'cinder').damage, smoke: true });
    return true;
  },
  squall(state, _agent, x, y) {
    const cable = cableAt(state, x, y);
    if (cable === undefined) return false;
    const { nodes, cables } = graphOf(state.def.network);
    const ends = outer(state, cable);
    const [from, to] = [nodes.get(ends.near)!, nodes.get(ends.far)!];
    const pace = VARIANT.squall.speed / TICKS_PER_SECOND / cables[cable]!.length;
    (state.storms ??= []).push({ x: from.x, y: from.y, ...hail(state), dx: (to.x - from.x) * pace, dy: (to.y - from.y) * pace });
    return true;
  },
  icicle(state, _agent, x, y) {
    const at = state.tick + secs(VARIANT.icicle.wait);
    (state.storms ??= []).push({ x, y, at, until: at, hurt: VARIANT.icicle.damage * loadoutOf(state, 'sleet').damage, reach: VARIANT.icicle.reach });
    return true;
  },
  glaze(state, _agent, x, y) {
    const cable = cableAt(state, x, y);
    if (cable === undefined) return false;
    (state.ice ??= []).push({ cable, until: state.tick + secs(VARIANT.glaze.seconds) });
    return true;
  },
  shatter(state, _agent, x, y, events) {
    for (const e of state.enemies) {
      if (e.kind === 'traffic' || distance(x, y, e.x, e.y) > ABILITY.freezeRadius) continue;
      const cold = e.chill && e.chill.until > state.tick ? e.chill.share / CHILL.max : 0;
      if (!hasRank(state, 'rime', RANK.ability)) delete e.chill;
      hitEnemy(state, e, (VARIANT.shatter.least + (VARIANT.shatter.most - VARIANT.shatter.least) * cold) * loadoutOf(state, 'rime').damage, events);
    }
    removeDead(state);
    return true;
  },
  beacon(state, _agent, x, y) {
    (state.lights ??= []).push({ x, y, until: state.tick + secs(VARIANT.beacon.seconds + (hasRank(state, 'moth', RANK.ability) ? VARIANT.beacon.more : 0)), hurt: 0 });
    return true;
  },
  siphon: (state, _agent, x, y, events) => cling(state, x, y, events, VARIANT.siphon.perSecond),
  bulwark(state) {
    const share = hasRank(state, 'hasp', RANK.ability) ? VARIANT.bulwark.better : VARIANT.bulwark.share;
    for (const a of state.agents) if (a.offlineWhy === null) a.shield = Math.max(a.shield, share * ABILITY.unlockShield * loadoutOf(state, 'hasp').hp * loadoutOf(state, a.id).shield);
    return true;
  },
};

export function useAbility(state: BattleState, agent: AgentState, x: number, y: number, events: BattleEvent[]): boolean {
  const effects: BattleEvent[] = [];
  const kills = state.stats.kills;
  const { variant } = loadoutOf(state, agent.id);
  if (!(variant ? others[variant] : abilities[agent.id])(state, agent, x, y, effects)) return false;
  agent.abilityReadyAt = state.tick + rechargeOf(state, agent.id);
  if (variant === 'spire') {
    if (hasRank(state, 'tine', RANK.ability) && state.stats.kills > kills) agent.abilityReadyAt = state.tick + Math.floor(rechargeOf(state, 'tine') / 2);
  } else if (agent.id === 'tine' && hasRank(state, 'tine', RANK.ability)) agent.abilityReadyAt -= Math.min(RANK.lanceBackMax, (state.stats.kills - kills) * RANK.lanceBack) * TICKS_PER_SECOND;
  if (hasSet(state, agent.id, 'handshake')) {
    const waiting = state.agents.filter((a) => a !== agent && isActive(a) && a.abilityReadyAt > state.tick);
    const friend = near(waiting, (a) => distance(agent.x, agent.y, a.x, a.y), Infinity);
    if (friend) friend.abilityReadyAt -= SET3.handshake.seconds * TICKS_PER_SECOND;
  }
  events.push({ type: 'ability', agent: agent.id, x, y, fromX: agent.x, fromY: agent.y }, ...effects);
  return true;
}
