import { BATTLE, BOTNET_CUT, ENEMIES, POWER, TICKS_PER_SECOND, WORM } from '../content/balance';
import { rangeOf } from './agents';
import { hitAgent, isActive, reveal } from './damage';
import { distance, graphOf, isSealed, otherEnd, type Routes } from './graph';
import { random } from './rng';
import type { AgentState, BattleEvent, BattleState, EnemyKind, EnemyState } from './types';

export function spawn(state: BattleState, kind: EnemyKind, entry: string): EnemyState {
  const { x, y } = graphOf(state.def.network).nodes.get(entry)!;
  const e: EnemyState = {
    id: state.nextId++, kind, wave: state.wave, hp: ENEMIES[kind].hp * (1 + BATTLE.hpPerWave * state.wave), mode: 'node', from: entry, to: entry, cable: -1, pos: 0,
    x, y, lane: random(state) * 2 - 1, age: 0, revealed: false, markedUntil: 0, spent: false,
  };
  state.enemies.push(e);
  return e;
}

const isCut = (state: BattleState, e: EnemyState): boolean => e.kind === 'drone' && state.cutWaves.includes(e.wave);
const damageOf = (state: BattleState, e: EnemyState): number => ENEMIES[e.kind].damage * (isCut(state, e) ? BOTNET_CUT : 1);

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
  if (e.kind === 'ransomware' && !e.spent && a.lockedBy === 0) {
    a.lockedBy = e.id;
    e.mode = 'attached';
    events.push({ type: 'locked', agent: a.id });
  } else if (a.id === 'lintel' && a.lockedBy === 0 && heldBy(state, a) < POWER.lintelHold[a.overclock]!) {
    e.mode = 'held';
  } else {
    hitAgent(state, a, damageOf(state, e), events);
  }
}
const heldBy = (state: BattleState, a: AgentState): number => state.enemies.filter((e) => e.mode === 'held' && e.from === a.node && e.hp > 0).length;

export function stepEnemies(state: BattleState, routes: Routes, turned: boolean, events: BattleEvent[]): void {
  const graph = graphOf(state.def.network);
  const hasp = state.agents.find((a) => a.id === 'hasp' && isActive(a));
  let worms = state.enemies.filter((e) => e.kind === 'worm').length;
  const copies: EnemyState[] = [];

  for (const e of state.enemies) {
    e.age++;
    if (e.kind === 'worm' && e.mode !== 'held' && e.age > WORM.copyAfter * TICKS_PER_SECOND) {
      e.age = 0;
      if (worms < BATTLE.maxWorms) {
        worms++;
        state.stats.wormCopies++;
        copies.push({ ...e, id: state.nextId++, hp: ENEMIES.worm.hp * WORM.copyHp * (1 + BATTLE.hpPerWave * e.wave), pos: Math.max(0, e.pos - 8), lane: random(state) * 2 - 1, markedUntil: 0 });
        events.push({ type: 'copied', enemy: e.id, kind: e.kind, x: e.x, y: e.y });
      }
    }

    if (e.mode === 'attached') {
      const agent = state.agents.find((a) => a.lockedBy === e.id);
      if (agent && e.age % TICKS_PER_SECOND === 0) hitAgent(state, agent, damageOf(state, e), events);
      continue;
    }
    if (e.mode === 'held') {
      const lintel = state.agents.find((a) => a.id === 'lintel' && a.node === e.from && isActive(a));
      if (lintel) {
        if (e.age % TICKS_PER_SECOND === 0) hitAgent(state, lintel, damageOf(state, e), events);
        continue;
      }
      e.mode = 'node';
      e.age = 0; // a released worm gets its full time again
    }
    if (e.mode === 'node') {
      const cable = chooseCable(state, e, routes);
      if (cable === undefined) continue;
      e.cable = cable;
      e.to = otherEnd(graph.cables[cable]!, e.from);
      e.pos = 0;
      e.mode = 'move';
    }
    if (isSealed(state, e.cable)) continue;

    const { length } = graph.cables[e.cable]!;
    const ahead = length - e.pos + (routes.left.get(e.to) ?? Infinity);
    const behind = e.pos + (routes.left.get(e.from) ?? Infinity);
    if (behind < ahead && (turned || ahead === Infinity)) {
      [e.from, e.to] = [e.to, e.from];
      e.pos = length - e.pos;
    }

    let speed = ENEMIES[e.kind].speed * (isCut(state, e) ? BOTNET_CUT : 1);
    if (hasp && e.kind !== 'traffic' && distance(hasp.x, hasp.y, e.x, e.y) <= rangeOf(hasp)) speed *= 1 - POWER.haspSlow[hasp.overclock]!;
    e.pos += speed / TICKS_PER_SECOND;
    if (e.pos >= length) arrive(state, e, events);
    const p = graph.nodes.get(e.from)!;
    const q = graph.nodes.get(e.to)!;
    e.x = p.x + ((q.x - p.x) * e.pos) / length;
    e.y = p.y + ((q.y - p.y) * e.pos) / length;
  }
  state.enemies.push(...copies);
}
