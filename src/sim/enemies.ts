import { BATTLE, BOMB, BOTNET_CUT, CHILL, CHIP, ENEMIES, FOIL, HOST, MASKS, POWER, RANK, SET3, SPYWARE, TICKS_PER_SECOND, VARIANT, WORM } from '../content/balance';
import { agentDamage, near, rangeOf } from './agents';
import { backToMark, explode, changeFace, hitAgent, hitEnemy, isActive, isBoss, isShut, mark, reveal, scaleOf, unmask } from './damage';
import { distance, graphOf, isSealed, otherEnd, routes, type Routes } from './graph';
import { hasChip, hasRank, hasSet, loadoutOf } from './loadout';
import { random } from './rng';
import type { AgentState, BattleEvent, BattleState, EnemyKind, EnemyState } from './types';

export function spawn(state: BattleState, kind: EnemyKind, entry: string): EnemyState {
  const { x, y } = graphOf(state.def.network).nodes.get(entry)!;
  const e: EnemyState = {
    id: state.nextId++, kind, wave: state.wave, hp: ENEMIES[kind].hp * scaleOf(state, state), mode: 'node', from: entry, to: entry, cable: -1, pos: 0,
    x, y, lane: random(state) * 2 - 1, age: 0, revealed: false, markedUntil: 0, spent: false,
  };
  if (kind === 'spoofer') e.mask = MASKS[Math.floor(random(state) * MASKS.length)]!;
  state.enemies.push(e);
  return e;
}

/** While the last boss is shut, its guests come in at every entrance, one after another. */
function letIn(state: BattleState, e: EnemyState): void {
  const door = (e.doors ?? 1) - 1;
  const passed = HOST.seconds * TICKS_PER_SECOND - (e.shut! - state.tick);
  const gap = Math.floor((HOST.seconds * TICKS_PER_SECOND) / (HOST.each[door]! + 1));
  if (passed % gap || passed < gap || passed > gap * HOST.each[door]!) return;
  for (const n of state.def.network.nodes) if (n.kind === 'entry') spawn(state, HOST.guests[door]!, n.id);
}

/** What a copy doesn't take over. */
const FRESH = { under: undefined, swarm: undefined, traces: undefined, ember: undefined, hits: 0 };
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
export function holdOf(state: BattleState, a: AgentState): number {
  if (a.id === 'bollard') return hasChip(state, 'bollard', 'a') ? CHIP.chain.hold : 1;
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

/** Bollard keeps the strongest, by what they have when whole: a weaker one has to make room. */
export function makeRoom(state: BattleState, a: AgentState, e: EnemyState, always = false): boolean {
  const held = state.enemies.filter((o) => o.mode === 'held' && o.from === a.node && o.hp > 0 && o.id !== e.id);
  if (held.length < holdOf(state, a)) return true;
  const weakest = held.reduce((p, q) => (ENEMIES[q.kind].hp < ENEMIES[p.kind].hp ? q : p));
  if (!always && ENEMIES[weakest.kind].hp >= ENEMIES[e.kind].hp) return false;
  weakest.mode = 'node';
  if (weakest.kind === 'worm') weakest.age = 0; // it gets its full time again
  return true;
}

/** Eddy sends whoever comes by back to where it came from. */
function sendBack(state: BattleState, a: AgentState, e: EnemyState, came: string, events: BattleEvent[]): boolean {
  if (a.id !== 'eddy' || !isActive(a) || isBoss(e) || (e.sent ?? 0) >= (hasChip(state, 'eddy', 'a') ? CHIP.whirlpool.times : 1)) return false;
  // Only away from the real Core, also for those an Echo has turned around.
  const { left } = routes({ ...state, echo: null, seals: [], agents: [] });
  if ((left.get(came) ?? Infinity) <= (left.get(a.node) ?? Infinity)) return false;
  e.sent = (e.sent ?? 0) + 1;
  e.mode = 'move';
  e.to = came;
  if (e.kind === 'worm') e.age = 0; // or it would copy itself on the way
  events.push({ type: 'sent', agent: 'eddy', x: a.x, y: a.y });
  if (hasRank(state, 'eddy', RANK.passive)) mark(state, e, state.tick + RANK.sentMark * TICKS_PER_SECOND);
  if (hasChip(state, 'eddy', 'b')) hitEnemy(state, e, CHIP.riptide.hurt * (1 + BATTLE.overclockDamage * a.overclock) * loadoutOf(state, 'eddy').damage, events, 'eddy');
  return true;
}
/** Foil near an agent takes the lock that was meant for it. */
function fooled(state: BattleState, a: AgentState, e: EnemyState, events: BattleEvent[]): boolean {
  const foil = near(state, 'foil', a);
  if (!foil || (a !== foil && hasChip(state, 'foil', 'b'))) return false;
  e.spent = true;
  if (hasRank(state, 'foil', RANK.passive)) e.hp *= RANK.fooledHp;
  events.push({ type: 'foiled', agent: 'foil', x: a.x, y: a.y });
  hitAgent(state, foil, damageOf(state, e) * FOIL.takes, events);
  return true;
}

function arrive(state: BattleState, e: EnemyState, events: BattleEvent[]): void {
  const came = e.from;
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
  unmask(e, events);
  if (sendBack(state, a, e, came, events)) return;
  if (isActive(a)) {
    if (hasSet(state, a.id, 'zeroTrust')) mark(state, e, state.tick + SET3.zeroTrust.seconds * TICKS_PER_SECOND);
    if (a.id === 'murmur' && e.kind === 'drone' && hasRank(state, 'murmur', RANK.passive)) e.hp *= RANK.droneHp;
  }
  const safe = (a.safe ?? 0) > state.tick;
  if (a.id === 'bollard' && isActive(a) && !isBoss(e) && makeRoom(state, a, e)) e.mode = 'held';
  else if (e.kind === 'ransomware' && !e.spent && a.id !== 'bollard' && a.lockedBy === 0 && !safe && !inSmoke(state, e.cable)) {
    if (fooled(state, a, e, events)) return;
    a.lockedBy = e.id;
    e.mode = 'attached';
    state.stats.locks = (state.stats.locks ?? 0) + 1;
    events.push({ type: 'locked', agent: a.id });
  } else if (!isBoss(e) && a.id !== 'bollard' && a.lockedBy === 0 && heldBy(state, a) < holdOf(state, a)) {
    e.mode = 'held';
  } else {
    hitAgent(state, a, damageOf(state, e), events);
    if (a.id === 'lintel' && isActive(a) && hasChip(state, 'lintel', 'b')) hitEnemy(state, e, agentDamage(state, a) * CHIP.threshold.hurt, events, 'lintel');
  }
}
const heldBy = (state: BattleState, a: AgentState): number => state.enemies.filter((e) => e.mode === 'held' && e.from === a.node && e.hp > 0).length;

export function stepEnemies(state: BattleState, routes: Routes, turned: boolean, events: BattleEvent[]): void {
  const graph = graphOf(state.def.network);
  const hasp = state.agents.find((a) => a.id === 'hasp' && isActive(a));
  const foil = state.agents.find((a) => a.id === 'foil' && isActive(a));
  const noCopies = hasRank(state, 'cinder', RANK.passive);
  let worms = state.enemies.filter((e) => e.kind === 'worm').length;
  const copies: EnemyState[] = [];
  const shut: EnemyState[] = [];

  for (const e of state.enemies) {
    if (e.hp <= 0) continue; // destroyed earlier in this tick
    e.age++;
    backToMark(state, e);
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
      const taken = foil && distance(foil.x, foil.y, e.x, e.y) <= rangeOf(state, foil) ? 0 : Math.min(SPYWARE.perSecond, state.bandwidth);
      state.bandwidth -= taken;
      e.loot = (e.loot ?? 0) + taken;
    }
    if (e.kind === 'bomb' && e.age >= BOMB.counter * TICKS_PER_SECOND) {
      state.stats.blasts = (state.stats.blasts ?? 0) + 1;
      explode(state, e, events);
      continue;
    }

    if (e.kind === 'likeness') changeFace(state, e);
    if (isShut(state, e)) {
      shut.push(e);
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
        if ((e.frozen ?? 0) <= state.tick && e.age % TICKS_PER_SECOND === 0) hitAgent(state, holder, damageOf(state, e) * (holder.id === 'bollard' && hasRank(state, 'bollard', RANK.passive) ? RANK.heldHurts : 1), events);
        continue;
      }
      e.mode = 'node';
      if (e.kind === 'worm') e.age = 0; // it gets its full time again
    }
    const back = (e.back ?? 0) > state.tick;
    const turning = turned || (e.back !== undefined && !back);
    if (e.mode === 'node') {
      if (back) continue;
      const cable = chooseCable(state, e, routes);
      if (cable === undefined) continue;
      e.cable = cable;
      e.to = otherEnd(graph.cables[cable]!, e.from);
      e.pos = 0;
      e.mode = 'move';
    }
    const seal = state.seals.length ? state.seals.find((s) => s.cable === e.cable && s.until > state.tick) : undefined;
    if (seal?.hurt && state.tick % TICKS_PER_SECOND === 0) hitEnemy(state, e, seal.hurt, events, 'lintel');
    if (e.hp <= 0 || isSealed(state, e.cable)) continue;
    if (!back) delete e.back;

    const { length } = graph.cables[e.cable]!;
    const ahead = length - e.pos + (routes.left.get(e.to) ?? Infinity);
    const behind = e.pos + (routes.left.get(e.from) ?? Infinity);
    if (!back && behind < ahead && (turning || ahead === Infinity)) {
      [e.from, e.to] = [e.to, e.from];
      e.pos = length - e.pos;
    }
    const anchored = e.kind !== 'traffic' && (state.anchors?.some((o) => o.until > state.tick && distance(o.x, o.y, e.x, e.y) <= o.reach) ?? false);
    if ((e.frozen ?? 0) > state.tick || (anchored && !isBoss(e))) continue;

    let speed = (anchored ? CHILL.boss : 1) * ENEMIES[e.kind].speed * (isCut(state, e) ? BOTNET_CUT : 1) * (state.def.speed ?? 1);
    if (e.kind !== 'traffic') speed *= 1 - slowed(state, hasp, e);
    if (inSmoke(state, e.cable) && e.kind !== 'traffic') speed *= 1 - VARIANT.smoke.slow;
    if (seal?.slow && e.kind !== 'traffic') speed *= 1 - seal.slow;
    e.pos += speed / TICKS_PER_SECOND;
    if (e.pos >= length && back) e.pos = length; // it waits at the end
    else if (e.pos >= length) arrive(state, e, events);
    const p = graph.nodes.get(e.from)!;
    const q = graph.nodes.get(e.to)!;
    e.x = p.x + ((q.x - p.x) * e.pos) / length;
    e.y = p.y + ((q.y - p.y) * e.pos) / length;
  }
  state.enemies.push(...copies);
  for (const e of shut) letIn(state, e);
}
