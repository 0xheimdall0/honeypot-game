import { AGENTS, BATTLE, BOOST, CHIP, FIND, HASP_SHIELD, MARK, POWER, RANK, SET3, SLEET_TARGETS, TICKS_PER_SECOND, VARIANT } from '../content/balance';
import { sweep } from './abilities';
import { chill, leaveTrace } from './effects';
import { free, fullHp, hitEnemy, isActive, isHidden, isSecret, isShut, mark, reveal } from './damage';
import { slowAt } from './enemies';
import { distance, graphOf, type Routes } from './graph';
import { hasChip, hasRank, hasSet, loadoutOf } from './loadout';
import { random } from './rng';
import type { AgentState, BattleEvent, BattleState, EnemyState } from './types';

/** What Wick's Candle adds. */
const lit = (state: BattleState, a: { lit?: number }, what: 'range' | 'damage'): number => ((a.lit ?? 0) > state.tick ? VARIANT.candle[what] : 1);
export const rangeOf = (state: BattleState, a: Pick<AgentState, 'id' | 'overclock' | 'lit'>): number =>
  AGENTS[a.id].range * (a.id === 'vesper' ? POWER.vesperRange[a.overclock]! : 1) * (a.id === 'tine' && hasChip(state, 'tine', 'a') ? CHIP.longShot.range : a.id === 'plumb' && hasChip(state, 'plumb', 'b') ? CHIP.shortLine.range : a.id === 'wick' && hasChip(state, 'wick', 'b') ? CHIP.trimmed.range : 1) * lit(state, a, 'range') * loadoutOf(state, a.id).range;
/** The agent `id`, if it works right now and `other` is in its care. */
export function near(state: BattleState, id: AgentState['id'], other: { x: number; y: number }): AgentState | undefined {
  const a = state.agents.find((a) => a.id === id && isActive(a));
  return a && distance(a.x, a.y, other.x, other.y) <= rangeOf(state, a) + 30 ? a : undefined;
}
/** Damage of one shot, before what depends on the target. */
export const agentDamage = (state: BattleState, a: AgentState): number =>
  AGENTS[a.id].damage * (1 + BATTLE.overclockDamage * a.overclock) * loadoutOf(state, a.id).damage * ((a.hotUntil ?? 0) > state.tick ? SET3.coldStart.damage : 1) * ((a.boost ?? 0) > state.tick ? BOOST.damage : 1) * lit(state, a, 'damage') * (a.id !== 'splice' && hasChip(state, 'splice', 'b') && near(state, 'splice', a) ? 1 + CHIP.liveWire.more : 1);

function pickTarget(state: BattleState, a: AgentState, enemies: EnemyState[], routes: Routes): EnemyState | undefined {
  const range = rangeOf(state, a);
  let best: EnemyState | undefined;
  let bestScore = -Infinity;
  for (const e of enemies) {
    if (e.hp <= 0 || isHidden(e) || isShut(state, e) || distance(a.x, a.y, e.x, e.y) > range) continue;
    // Tine goes for the toughest target, Sleet for the nearest, Moth for one without a trace, the others for the one closest to the Core.
    const score = a.id === 'tine' || a.id === 'plumb' ? e.hp : a.id === 'sleet' ? -distance(a.x, a.y, e.x, e.y) : -((routes.left.get(e.to) ?? 9999) - e.pos) - (a.id === 'moth' && (e.traces?.length ?? 0) >= tracesOf(state) ? 1e5 : 0);
    if (score > bestScore) {
      best = e;
      bestScore = score;
    }
  }
  return best;
}

const tracesOf = (state: BattleState): number => (hasChip(state, 'moth', 'a') ? CHIP.gnaw.most : 1);
/** Cinder burns whatever is on a cable at its socket, and whoever it holds, seen or not. */
function onFire(state: BattleState, a: AgentState): EnemyState[] {
  const beside = graphOf(state.def.network).at.get(a.node)!;
  return state.enemies.filter((e) => e.hp > 0 && (!isHidden(e) || e.mode === 'held') && distance(a.x, a.y, e.x, e.y) <= rangeOf(state, a) && (e.mode === 'move' ? beside.includes(e.cable) : e.from === a.node));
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

const ownShare = (state: BattleState, id: AgentState['id']): number =>
  id === 'cinder' && hasChip(state, id, 'b') ? CHIP.hearth.burn : id === 'sleet' && hasChip(state, id, 'a') ? CHIP.downpour.damage : id === 'sleet' && hasChip(state, id, 'b') ? CHIP.focus.damage
  : id === 'eddy' && hasChip(state, id, 'a') ? CHIP.whirlpool.damage : id === 'bollard' && hasChip(state, id, 'a') ? CHIP.chain.damage : id === 'bollard' && hasChip(state, id, 'b') ? CHIP.ballast.damage
  : id === 'plumb' && hasChip(state, id, 'a') ? CHIP.counterweight.damage : id === 'wick' && hasChip(state, id, 'b') ? CHIP.trimmed.damage : 1;
const pace = (state: BattleState, id: AgentState['id']): number => (id === 'plumb' ? (hasChip(state, id, 'a') ? CHIP.counterweight.every : hasChip(state, id, 'b') ? CHIP.shortLine.every : 1) : 1);
const sleetTargets = (state: BattleState): number => (hasChip(state, 'sleet', 'a') ? CHIP.downpour.targets : hasChip(state, 'sleet', 'b') ? 1 : SLEET_TARGETS);
/** Sleet wears the same enemy down, hit by hit. */
function worn(state: BattleState, a: AgentState, e: EnemyState): number {
  if (a.id !== 'sleet' || e.mask || !hasRank(state, 'sleet', RANK.passive)) return 1;
  e.hits = (e.hits ?? 0) + 1;
  return 1 + RANK.hitMore * Math.min(RANK.hitMost, e.hits - 1);
}
/** What a hit leaves behind on whoever survived it. */
function after(state: BattleState, a: AgentState, e: EnemyState, damage: number): void {
  if (a.id === 'cinder') {
    e.burning = state.tick + AGENTS.cinder.every * TICKS_PER_SECOND + 1;
    if (hasChip(state, 'cinder', 'a')) e.ember = { until: state.tick + CHIP.embers.seconds * TICKS_PER_SECOND, hurt: (damage / AGENTS.cinder.every) * CHIP.embers.share };
  } else if (a.id === 'rime' && !hasChip(state, 'rime', 'b')) {
    const share = POWER.rimeChill[a.overclock]!;
    chill(state, e, share);
    if (hasChip(state, 'rime', 'a')) for (const o of state.enemies) if (o !== e && o.hp > 0 && o.kind !== 'traffic' && distance(o.x, o.y, e.x, e.y) <= CHIP.blackIce.reach) chill(state, o, share * CHIP.blackIce.share);
  } else if (a.id === 'moth') leaveTrace(state, e, (1 + BATTLE.overclockDamage * a.overclock) * (hasChip(state, 'moth', 'b') ? CHIP.glow.trace : 1), tracesOf(state));
}

/** Splice repairs everyone around it, but not itself. Nobody who is locked: ransomware has to end some day. */
function repair(state: BattleState, a: AgentState): void {
  const all = state.agents.filter((o) => o !== a && o.offlineWhy === null && !o.lockedBy && o.hp < fullHp(state, o) && distance(a.x, a.y, o.x, o.y) <= rangeOf(state, a) + 30);
  const one = hasChip(state, 'splice', 'a');
  const worst = one ? all.sort((p, q) => p.hp / fullHp(state, p) - q.hp / fullHp(state, q)).slice(0, 1) : all;
  for (const o of worst) o.hp = Math.min(fullHp(state, o), o.hp + POWER.spliceRepair[a.overclock]! * (one ? CHIP.solder.times : 1) * loadoutOf(state, 'splice').hp);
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
        // Nobody who is locked, as with Splice: ransomware has to end some day.
        if (ally.offlineWhy === null && !ally.lockedBy && distance(a.x, a.y, ally.x, ally.y) <= rangeOf(state, a) + 30) {
          const grown = loadoutOf(state, 'hasp').hp * loadoutOf(state, ally.id).shield;
          ally.shield = Math.max(ally.shield, Math.min(HASP_SHIELD.max * (guard ? CHIP.guardian.max : 1) * grown, ally.shield + HASP_SHIELD.perSecond * (guard ? CHIP.guardian.shield : 1) * grown));
        }
      }
    }
    if (a.id === 'vesper') {
      for (const e of state.enemies) if (isSecret(e) && distance(a.x, a.y, e.x, e.y) <= rangeOf(state, a)) reveal(e, events, true);
      if (hasChip(state, 'vesper', 'b') && state.tick % 15 === 0) {
        for (const e of state.enemies) if (!isHidden(e) && distance(a.x, a.y, e.x, e.y) <= rangeOf(state, a)) mark(state, e, state.tick + 20, CHIP.lantern.bonus);
      }
    }

    if (a.id === 'moth') {
      const reach = rangeOf(state, a) * (hasChip(state, 'moth', 'b') ? CHIP.glow.reach : 1);
      for (const e of state.enemies) if (isSecret(e) && distance(a.x, a.y, e.x, e.y) <= reach) reveal(e, events, true);
    }
    if (a.id === 'wick') {
      const all = hasChip(state, 'wick', 'a');
      for (const e of state.enemies) {
        if (!isSecret(e) || (!all && distance(a.x, a.y, e.x, e.y) > FIND.reach * loadoutOf(state, 'wick').range)) continue;
        reveal(e, events, true);
        if (hasRank(state, 'wick', RANK.passive)) mark(state, e, state.tick + RANK.foundMark * TICKS_PER_SECOND);
      }
      if (all && state.tick % 15 === 0) for (const e of state.enemies) if (!isHidden(e)) mark(state, e, state.tick + 20, CHIP.longWick.bonus);
    }
    if (a.id === 'rime' && state.tick % TICKS_PER_SECOND === 0 && hasChip(state, 'rime', 'b')) {
      for (const ally of state.agents) if (ally.offlineWhy === null && !ally.lockedBy && distance(a.x, a.y, ally.x, ally.y) <= rangeOf(state, a) + 30) ally.hp = Math.min(fullHp(state, ally), ally.hp + CHIP.thaw.perSecond * loadoutOf(state, 'rime').hp);
    }

    if (a.id === 'splice' && state.tick % TICKS_PER_SECOND === 0 && !hasChip(state, 'splice', 'b')) repair(state, a);

    if (state.tick < a.nextShot || (a.id === 'eddy' && hasChip(state, 'eddy', 'b')) || (a.id === 'wick' && hasChip(state, 'wick', 'a'))) continue;
    const long = a.id === 'tine' && hasChip(state, 'tine', 'a');
    const volley = a.id === 'tine' && hasChip(state, 'tine', 'b');
    const lantern = a.id === 'vesper' && hasChip(state, 'vesper', 'b');
    const damage = agentDamage(state, a) * (long ? CHIP.longShot.damage : volley ? CHIP.volley.damage : lantern ? CHIP.lantern.damage : ownShare(state, a.id));
    const forked = hasSet(state, a.id, 'fork') && ((a.shots ?? 0) + 1) % SET3.fork.every === 0;
    const held = a.id === 'lintel' || a.id === 'bollard' ? state.enemies.filter((e) => e.mode === 'held' && e.from === a.node && e.hp > 0) : [];
    const burning = a.id === 'cinder' ? onFire(state, a) : null;
    const targets = held.length || (a.id === 'bollard' && hasChip(state, 'bollard', 'b')) ? held : burning ? burning : pickTargets(state, a, routes, (volley ? CHIP.volley.targets : a.id === 'sleet' ? sleetTargets(state) : 1) + (forked ? 1 : 0));
    if (forked && burning?.length) targets.push(...pickTargets(state, a, routes, burning.length + 1).filter((e) => !burning.includes(e)).slice(0, 1));
    if (!targets.length) continue;
    if (hasSet(state, a.id, 'fork')) a.shots = (a.shots ?? 0) + 1;
    a.nextShot = state.tick + Math.floor(AGENTS[a.id].every * (long ? CHIP.longShot.every : pace(state, a.id)) * (a.doubled && a.doubled.until > state.tick ? 1 / a.doubled.rate : 1) * TICKS_PER_SECOND);
    const hasp = state.agents.find((h) => h.id === 'hasp' && isActive(h));
    for (const e of targets) {
      events.push({ type: 'shot', agent: a.id, enemy: e.id, x: e.x, y: e.y });
      const first = a.id === 'tine' && !e.struck && !e.mask && hasRank(state, 'tine', RANK.passive);
      if (first) e.struck = true;
      const before = e.hp;
      hitEnemy(state, e, first ? damage * RANK.firstShot : damage * worn(state, a, e), events, a.id);
      if (e.hp > 0) after(state, a, e, damage);
      else if (a.id === 'plumb' && e.hp < 0 && hasRank(state, 'plumb', RANK.passive)) {
        const next = state.enemies.filter((o) => o.hp > 0 && !isHidden(o) && !isShut(state, o) && distance(o.x, o.y, e.x, e.y) <= RANK.overReach).sort((p, q) => distance(p.x, p.y, e.x, e.y) - distance(q.x, q.y, e.x, e.y))[0];
        // The part of the shot that was not needed, without the first enemy's mark. The next one may have its own.
        if (next) hitEnemy(state, next, (damage * -e.hp) / (before - e.hp), events, 'plumb');
      }
      if (a.id === 'vesper') {
        const spotlight = hasChip(state, 'vesper', 'a');
        if (spotlight) for (const o of state.enemies) if (o !== e && o.mark === CHIP.spotlight.bonus) o.markedUntil = 0;
        mark(state, e, state.tick + MARK.shotSeconds * TICKS_PER_SECOND, spotlight ? CHIP.spotlight.bonus : MARK.bonus);
      }
      if (hasSet(state, a.id, 'packetLoss') && e.mode === 'move' && slowAt(state, hasp, e.x, e.y) > 0 && random(state) < SET3.packetLoss.chance) e.pos = Math.max(0, e.pos - SET3.packetLoss.back);
    }
  }
}
