import { BATTLE, BOMB, BOTNET_CUT, CHILL, CHIP, ENEMIES, POWER, RANK, SET3, SPYWARE, TICKS_PER_SECOND, VARIANT, WORM } from '../content/balance';
import { agentDamage, rangeOf } from './agents';
import { explode, hitAgent, hitEnemy, isActive, mark, reveal, scaleOf } from './damage';
import { distance, graphOf, isSealed, otherEnd, type Routes } from './graph';
import { hasChip, hasRank, hasSet } from './loadout';
import { random } from './rng';
import type { AgentState, BattleEvent, BattleState, EnemyKind, EnemyState } from './types';

export function spawn(state: BattleState, kind: EnemyKind, entry: string): EnemyState {
  const { x, y } = graphOf(state.def.network).nodes.get(entry)!;
  const e: EnemyState = {
    id: state.nextId++, kind, wave: state.wave, hp: ENEMIES[kind].hp * scaleOf(state, state), mode: 'node', from: entry, to: entry, cable: -1, pos: 0,
    x, y, lane: random(state) * 2 - 1, age: 0, revealed: false, markedUntil: 0, spent: false,
  };
  state.enemies.push(e);
  return e;
}

/** What a copy doesn't take over. */
const FRESH = { swarm: undefined, traces: undefined, ember: undefined, hits: 0 };
const isCut = (state: BattleState, e: EnemyState): boolean => e.kind === 'drone' && state.cutWaves.includes(e.wave);
const damageOf = (state: BattleState, e: EnemyState): number => ENEMIES[e.kind].damage * (isCut(state, e) ? BOTNET_CUT : 1) * (state.def.tough ?? 1);
/** How much Hasp slows an enemy at a point. */
export function slowAt(state: BattleState, hasp: AgentState | undefined, x: number, y: number): number {
  if (!hasp || distance(hasp.x, hasp.y, x, y) > rangeOf(state, hasp)) return 0;
  return POWER.haspSlow[hasp.overclock]! * (hasChip(state, 'hasp', 'b') ? CHIP.guardian.slow : 1) + (hasChip(state, 'hasp', 'a') ? CHIP.deepFreeze.slow : 0);
}
/** Hasp's slowing and Rime's chill add up, but only so far. */
function slowed(state: BattleState, hasp: AgentState | undefined, e: EnemyState): number {
  const own = slowAt(state, hasp, e.x, e.y);
  const chill = e.chill && e.chill.until > state.tick ? e.chill.share : 0;
  return chill ? Math.min(Math.max(CHILL.most, own), own + chill) : own;
}
const inSmoke = (state: BattleState, cable: number): boolean => state.burns?.some((b) => b.smoke && b.cable === cable && b.until > state.tick) ?? false;
/** How many enemies an agent keeps at its socket. */
function holdOf(state: BattleState, a: AgentState): number {
  if (a.id === 'cinder') return hasChip(state, 'cinder', 'b') ? CHIP.hearth.hold : 0;
  if (a.id !== 'lintel') return 0;
  if (hasChip(state, 'lintel', 'b')) return CHIP.threshold.hold;
  return POWER.lintelHold[a.overclock]! * (hasChip(state, 'lintel', 'a') ? CHIP.keystone.hold : 1);
}

/** Picks a way forward. Shorter routes are more likely, so a group can split up. */
function chooseCable(state: BattleState, e: EnemyState, routes: Routes): number | undefined {
  const graph = graphOf(state.def.network);
  const here = routes.left.get(e.from);
  if (here === undefined || here === 0) return undefined;
  const ways = graph.at.get(e.from)!.flatMap((cable) => {
    const left = routes.left.get(otherEnd(graph.cables[cable]!, e.from));
    const total = (left ?? Infinity) + routes.cost[cable]!;
    if (left === undefined || left >= here || total === Infinity) return [];
    const ratio = here / total;
    return [{ cable, weight: ratio * ratio * ratio * ratio }];
  });
  let pick = random(state) * ways.reduce((sum, w) => sum + w.weight, 0);
  for (const w of ways) if ((pick -= w.weight) <= 0) return w.cable;
  return ways.at(-1)?.cable;
}

function arrive(state: BattleState, e: EnemyState, events: BattleEvent[]): void {
  e.from = e.to;
  e.pos = 0;
  e.mode = 'node';
  if (e.from === graphOf(state.def.network).core) {
    e.hp = 0;
    const amount = Math.min(state.core, ENEMIES[e.kind].core);
    if (amount <= 0) return;
    state.core -= amount;
    state.stats.coreDamage[e.kind] = (state.stats.coreDamage[e.kind] ?? 0) + amount;
    events.push({ type: 'coreHit', kind: e.kind, amount });
    return;
  }
  const a = state.agents.find((a) => a.node === e.from && a.offlineWhy === null);
  if (!a || e.kind === 'traffic') return;
  reveal(e, events);
  if (isActive(a)) {
    if (hasSet(state, a.id, 'zeroTrust')) mark(state, e, state.tick + SET3.zeroTrust.seconds * TICKS_PER_SECOND);
    if (a.id === 'murmur' && e.kind === 'drone' && hasRank(state, 'murmur', RANK.passive)) e.hp *= RANK.droneHp;
  }
  if (e.kind === 'ransomware' && !e.spent && a.lockedBy === 0 && !inSmoke(state, e.cable)) {
    a.lockedBy = e.id;
    e.mode = 'attached';
    state.stats.locks = (state.stats.locks ?? 0) + 1;
    events.push({ type: 'locked', agent: a.id });
  } else if (e.kind !== 'collector' && a.lockedBy === 0 && heldBy(state, a) < holdOf(state, a)) {
    e.mode = 'held';
  } else {
    hitAgent(state, a, damageOf(state, e), events);
    if (a.id === 'lintel' && isActive(a) && hasChip(state, 'lintel', 'b')) hitEnemy(state, e, agentDamage(state, a) * CHIP.threshold.hurt, events);
  }
}
const heldBy = (state: BattleState, a: AgentState): number => state.enemies.filter((e) => e.mode === 'held' && e.from === a.node && e.hp > 0).length;

export function stepEnemies(state: BattleState, routes: Routes, turned: boolean, events: BattleEvent[]): void {
  const graph = graphOf(state.def.network);
  const hasp = state.agents.find((a) => a.id === 'hasp' && isActive(a));
  const noCopies = hasRank(state, 'cinder', RANK.passive);
  let worms = state.enemies.filter((e) => e.kind === 'worm').length;
  const copies: EnemyState[] = [];

  for (const e of state.enemies) {
    if (e.hp <= 0) continue; // destroyed earlier in this tick
    e.age++;
    if (e.kind === 'worm' && e.mode !== 'held' && !(noCopies && (e.burning ?? 0) > state.tick) && !(e.mode === 'move' && inSmoke(state, e.cable)) && e.age > WORM.copyAfter * TICKS_PER_SECOND) {
      e.age = 0;
      if (worms < BATTLE.maxWorms) {
        worms++;
        state.stats.wormCopies++;
        copies.push({ ...e, id: state.nextId++, hp: ENEMIES.worm.hp * WORM.copyHp * scaleOf(state, e), ...FRESH, pos: Math.max(0, e.pos - 8), lane: random(state) * 2 - 1, markedUntil: 0 });
        events.push({ type: 'copied', enemy: e.id, kind: e.kind, x: e.x, y: e.y });
      }
    }

    if (e.kind === 'spyware' && e.age % TICKS_PER_SECOND === 0) {
      const taken = Math.min(SPYWARE.perSecond, state.bandwidth);
      state.bandwidth -= taken;
      e.loot = (e.loot ?? 0) + taken;
    }
    if (e.kind === 'bomb' && e.age >= BOMB.counter * TICKS_PER_SECOND) {
      state.stats.blasts = (state.stats.blasts ?? 0) + 1;
      explode(state, e, events);
      continue;
    }

    if (e.mode === 'attached') {
      const agent = state.agents.find((a) => a.lockedBy === e.id);
      if (agent && (e.frozen ?? 0) <= state.tick && e.age % TICKS_PER_SECOND === 0) hitAgent(state, agent, damageOf(state, e), events);
      continue;
    }
    if (e.mode === 'held') {
      const holder = state.agents.find((a) => a.node === e.from && isActive(a) && holdOf(state, a) > 0);
      if (holder) {
        if ((e.frozen ?? 0) <= state.tick && e.age % TICKS_PER_SECOND === 0) hitAgent(state, holder, damageOf(state, e), events);
        continue;
      }
      e.mode = 'node';
      if (e.kind === 'worm') e.age = 0; // it gets its full time again
    }
    if (e.mode === 'node') {
      const cable = chooseCable(state, e, routes);
      if (cable === undefined) continue;
      e.cable = cable;
      e.to = otherEnd(graph.cables[cable]!, e.from);
      e.pos = 0;
      e.mode = 'move';
    }
    const seal = state.seals.length ? state.seals.find((s) => s.cable === e.cable && s.until > state.tick) : undefined;
    if (seal?.hurt && state.tick % TICKS_PER_SECOND === 0) hitEnemy(state, e, seal.hurt, events);
    if (e.hp <= 0 || isSealed(state, e.cable)) continue;

    const { length } = graph.cables[e.cable]!;
    const ahead = length - e.pos + (routes.left.get(e.to) ?? Infinity);
    const behind = e.pos + (routes.left.get(e.from) ?? Infinity);
    if (behind < ahead && (turned || ahead === Infinity)) {
      [e.from, e.to] = [e.to, e.from];
      e.pos = length - e.pos;
    }
    if ((e.frozen ?? 0) > state.tick) continue;

    let speed = ENEMIES[e.kind].speed * (isCut(state, e) ? BOTNET_CUT : 1) * (state.def.speed ?? 1);
    if (e.kind !== 'traffic') speed *= 1 - slowed(state, hasp, e);
    if (inSmoke(state, e.cable) && e.kind !== 'traffic') speed *= 1 - VARIANT.smoke.slow;
    if (seal?.slow && e.kind !== 'traffic') speed *= 1 - seal.slow;
    e.pos += speed / TICKS_PER_SECOND;
    if (e.pos >= length) arrive(state, e, events);
    const p = graph.nodes.get(e.from)!;
    const q = graph.nodes.get(e.to)!;
    e.x = p.x + ((q.x - p.x) * e.pos) / length;
    e.y = p.y + ((q.y - p.y) * e.pos) / length;
  }
  state.enemies.push(...copies);
}
