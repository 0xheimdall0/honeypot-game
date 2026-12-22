import { ABILITY, AGENTS, BATTLE, BOMB, CHIP, COLLECTOR, ENEMIES, HOST, LIKENESS, MARK, RANK, SET3, TICKS_PER_SECOND } from '../content/balance';
import { near } from './agents';
import { distance } from './graph';
import { hasChip, hasRank, hasSet, loadoutOf } from './loadout';
import type { AgentId, AgentState, BattleEvent, BattleState, EnemyState, Swarm } from './types';

export const isActive = (a: AgentState): boolean => a.offlineWhy === null && a.lockedBy === 0;
export const isHidden = (e: EnemyState): boolean => e.kind === 'traffic' || ((e.kind === 'trojan' || e.kind === 'rootkit') && !e.revealed);

export const isBoss = (e: EnemyState): boolean => e.kind === 'collector' || e.kind === 'likeness' || e.kind === 'host';
/** The last boss can't be hurt while its doors are open. */
export const isShut = (state: BattleState, e: EnemyState): boolean => (e.shut ?? 0) > state.tick;
/** What a Ghost still has to find: whoever is hidden, or wears a mask. */
export const isSecret = (e: EnemyState): boolean => e.kind !== 'traffic' && (isHidden(e) || !!e.mask);
export function unmask(e: EnemyState, events: BattleEvent[]): void {
  if (!e.mask) return;
  delete e.mask;
  events.push({ type: 'revealed', enemy: e.id, kind: e.kind, x: e.x, y: e.y });
}
/** The second boss takes the look of whoever hurt it most, and has none in between. */
export function changeFace(state: BattleState, e: EnemyState): void {
  e.faceUntil ??= state.tick + LIKENESS.bare * TICKS_PER_SECOND;
  if (state.tick < e.faceUntil) return;
  if (e.face) {
    delete e.face;
    e.faceUntil = state.tick + LIKENESS.bare * TICKS_PER_SECOND;
    return;
  }
  const most = (Object.keys(e.felt ?? {}) as AgentId[]).reduce<AgentId | undefined>((a, b) => (a && e.felt![a]! >= e.felt![b]! ? a : b), undefined);
  if (!most) return;
  e.face = most;
  e.faceUntil = state.tick + LIKENESS.wears * TICKS_PER_SECOND;
  delete e.felt;
}

/** A Trojan gives itself away to anyone it meets. A Rootkit is found only by a `ghost`, and so is a Spoofer, unless it is hit. */
export function reveal(e: EnemyState, events: BattleEvent[], ghost = false): void {
  if (ghost) unmask(e, events);
  if (e.revealed || !(e.kind === 'trojan' || (e.kind === 'rootkit' && ghost))) return;
  e.revealed = true;
  events.push({ type: 'revealed', enemy: e.id, kind: e.kind, x: e.x, y: e.y });
}

/** `by`: whose hit it is. Only the second boss cares. */
export function hitEnemy(state: BattleState, e: EnemyState, amount: number, events: BattleEvent[], by?: AgentId): void {
  if (e.kind === 'traffic' || e.hp <= 0 || isShut(state, e)) return;
  if (e.mask) return unmask(e, events); // the hit is wasted on it
  if (by && e.kind === 'likeness') {
    if (e.face === by) return void events.push({ type: 'parried', agent: by, x: e.x, y: e.y });
    (e.felt ??= {})[by] = (e.felt[by] ?? 0) + amount;
  }
  const marked = e.markedUntil > state.tick;
  const cold = (e.frozen ?? 0) > state.tick && hasRank(state, 'rime', RANK.ability) && state.agents.some((a) => a.id === 'rime');
  e.hp -= amount * (marked ? 1 + (e.mark ?? MARK.bonus) : 1) * (cold ? 1 + RANK.frozenMore : 1);
  if (e.kind === 'host' && (e.doors ?? 0) < HOST.doors) {
    const next = ENEMIES.host.hp * scaleOf(state, e) * (1 - ((e.doors ?? 0) + 1) / (HOST.doors + 1));
    if (e.hp <= next) {
      e.hp = next;
      e.doors = (e.doors ?? 0) + 1;
      e.shut = state.tick + HOST.seconds * TICKS_PER_SECOND;
      events.push({ type: 'shut', x: e.x, y: e.y });
    }
  }
  if (e.hp > 0) return;
  state.stats.kills++;
  state.bandwidth += ENEMIES[e.kind].reward;
  if (marked && hasRank(state, 'vesper', RANK.passive) && state.agents.some((a) => a.id === 'vesper' && isActive(a))) state.bandwidth += RANK.markReward;
  if (e.kind === 'controller') state.cutWaves.push(e.wave);
  const locked = state.agents.find((a) => a.lockedBy === e.id);
  if (locked) free(state, locked, events);
  if (e.loot) state.bandwidth += e.loot;
  if (e.swarm && e.swarm.until > state.tick) jump(state, e, e.swarm, events);
  events.push({ type: 'killed', enemy: e.id, kind: e.kind, x: e.x, y: e.y });
  for (const c of state.enemies) {
    if (c.kind !== 'collector' || c === e || c.hp <= 0 || distance(c.x, c.y, e.x, e.y) > COLLECTOR.reach) continue;
    const scale = scaleOf(state, c);
    c.pieces = (c.pieces ?? 0) + 1;
    c.hp = Math.min(ENEMIES.collector.hp * scale, c.hp + COLLECTOR.heal * scale);
    events.push({ type: 'collected', x: e.x, y: e.y, toX: c.x, toY: c.y });
  }
  if (e.kind === 'bomb') explode(state, e, events);
}

/** The swarm goes on to whoever is nearest. */
function jump(state: BattleState, from: EnemyState, swarm: Swarm, events: BattleEvent[]): void {
  const next = state.enemies.filter((o) => o.kind !== 'traffic' && o.hp > 0 && !o.swarm && distance(o.x, o.y, from.x, from.y) <= ABILITY.swarmJump)
    .sort((a, b) => distance(a.x, a.y, from.x, from.y) - distance(b.x, b.y, from.x, from.y));
  for (const o of next.slice(0, swarm.jumps)) {
    o.swarm = { ...swarm };
    reveal(o, events, true);
    events.push({ type: 'jumped', x: from.x, y: from.y, toX: o.x, toY: o.y });
  }
}

/** How much tougher an enemy is than its numbers, from its wave and its zone. */
export const scaleOf = (state: BattleState, e: Pick<EnemyState, 'wave'>): number => (1 + BATTLE.hpPerWave * e.wave) * (state.def.tough ?? 1);

/** A logic bomb goes off, and doesn't care who stands near. */
export function explode(state: BattleState, e: EnemyState, events: BattleEvent[]): void {
  e.hp = 0;
  events.push({ type: 'blast', x: e.x, y: e.y, reach: BOMB.reach });
  for (const a of state.agents) if (distance(a.x, a.y, e.x, e.y) <= BOMB.reach) hitAgent(state, a, BOMB.agents * (state.def.tough ?? 1), events);
  for (const o of state.enemies) if (o !== e && distance(o.x, o.y, e.x, e.y) <= BOMB.reach) hitEnemy(state, o, BOMB.enemies * scaleOf(state, e), events);
}

/** Ends a lock. The ransomware, if alive, moves on and can't lock again. */
export function free(state: BattleState, a: AgentState, events: BattleEvent[]): void {
  const e = state.enemies.find((e) => e.id === a.lockedBy);
  a.lockedBy = 0;
  delete a.lockTicks;
  if (e) {
    e.mode = 'node';
    e.spent = true;
  }
  events.push({ type: 'freed', agent: a.id });
}

export function hitAgent(state: BattleState, a: AgentState, amount: number, events: BattleEvent[]): void {
  if (a.offlineWhy !== null || amount <= 0 || (a.safe ?? 0) > state.tick) return;
  const foil = a.id === 'foil' ? undefined : near(state, 'foil', a);
  if (foil && hasChip(state, 'foil', 'a')) {
    hitAgent(state, foil, amount * CHIP.scapegoat.share, events);
    amount *= 1 - CHIP.scapegoat.share;
  }
  const hit = a.id === 'murmur' && hasChip(state, 'murmur', 'a') ? amount * CHIP.siren.taken : amount;
  const absorbed = Math.min(a.shield, hit);
  a.shield -= absorbed;
  a.hp -= hit - absorbed;
  if (absorbed > 0 && a.shield <= 0 && hasSet(state, a.id, 'overflow')) blast(state, a.x, a.y, SET3.overflow.reach, SET3.overflow.damage * loadoutOf(state, a.id).damage, events, a.id);
  events.push({ type: 'agentHit', agent: a.id, amount });
  if (a.hp > 0) return;
  if (a.id === 'lintel' && !a.stoodUp && hasRank(state, 'lintel', RANK.passive)) {
    a.stoodUp = true;
    a.hp = fullHp(state, a) * RANK.standUp;
    return;
  }
  state.stats.downs = (state.stats.downs ?? 0) + 1;
  a.hp = 0;
  a.offlineWhy = 'down';
  const quick = a.id !== 'splice' && hasRank(state, 'splice', RANK.passive) && near(state, 'splice', a);
  a.offlineUntil = state.tick + BATTLE.rebootSeconds * (quick ? RANK.rebootShare : 1) * TICKS_PER_SECOND;
  if (a.lockedBy) free(state, a, events);
  events.push({ type: 'down', agent: a.id });
}

/** Hurts every enemy around a point. */
export function blast(state: BattleState, x: number, y: number, reach: number, amount: number, events: BattleEvent[], by: AgentId): void {
  events.push({ type: 'burst', x, y, reach });
  for (const e of state.enemies) if (!isHidden(e) && distance(x, y, e.x, e.y) <= reach) hitEnemy(state, e, amount, events, by);
}
/** Remembers a weaker mark that lasts longer than the one on top of it. */
function keep(state: BattleState, e: EnemyState, until: number, bonus: number): void {
  if (e.under && e.under.until > state.tick && e.under.bonus > bonus) return;
  e.under = { until: e.under?.bonus === bonus ? Math.max(e.under.until, until) : until, bonus };
}
/** The strong mark is over: the weaker one is back. */
export function backToMark(state: BattleState, e: EnemyState): void {
  if (!e.under || e.markedUntil > state.tick) return;
  const { until, bonus } = e.under;
  delete e.under;
  if (until > state.tick) mark(state, e, until, bonus);
}
/** Marks an enemy. A stronger mark that is still there stays. */
export function mark(state: BattleState, e: EnemyState, until: number, bonus = MARK.bonus): void {
  const now = e.mark ?? MARK.bonus;
  if (e.markedUntil > state.tick && now > bonus) return until > e.markedUntil ? keep(state, e, until, bonus) : undefined;
  if (now < bonus && e.markedUntil > until) keep(state, e, e.markedUntil, now);
  if (e.markedUntil <= state.tick || (e.mark ?? MARK.bonus) !== bonus) e.markedUntil = 0;
  e.markedUntil = Math.max(e.markedUntil, until);
  if (bonus === MARK.bonus) delete e.mark;
  else e.mark = bonus;
}

export const fullHp = (state: BattleState, a: AgentState): number => AGENTS[a.id].hp * loadoutOf(state, a.id).hp;
export const removeDead = (state: BattleState): void => {
  if (state.enemies.some((e) => e.hp <= 0)) state.enemies = state.enemies.filter((e) => e.hp > 0);
};
