import { ABILITY, CHILL, LAMP, RANK, TICKS_PER_SECOND, TRACE, VARIANT } from '../content/balance';
import { hitEnemy, isBoss, isSecret, mark, reveal } from './damage';
import { distance } from './graph';
import { hasRank, loadoutOf } from './loadout';
import type { BattleEvent, BattleState, EnemyState } from './types';

/** Stops an enemy where it is. A boss shakes it off sooner. */
export function freeze(state: BattleState, e: EnemyState, seconds: number): void {
  e.frozen = Math.max(e.frozen ?? 0, state.tick + Math.floor(seconds * (isBoss(e) ? CHILL.boss : 1) * TICKS_PER_SECOND));
}
/** Makes an enemy slower, a little more with each hit. */
export function chill(state: BattleState, e: EnemyState, share: number): void {
  const now = e.chill && e.chill.until > state.tick ? e.chill.share : 0;
  // Rounded, so that adding up small steps reaches the limit exactly.
  e.chill = { share: Math.min(CHILL.max, Math.floor((now + share) * 1000 + 0.5) / 1000), until: state.tick + CHILL.seconds * TICKS_PER_SECOND };
  if (e.chill.share < CHILL.max || e.stopped || !hasRank(state, 'rime', RANK.passive)) return;
  e.stopped = true;
  freeze(state, e, RANK.stopSeconds);
}
/** Moth's trace. When there is no room for another, the oldest starts again. */
export function leaveTrace(state: BattleState, e: EnemyState, strength: number, most: number): void {
  const fresh = { until: state.tick + TRACE.seconds * TICKS_PER_SECOND, hurt: TRACE.perSecond * loadoutOf(state, 'moth').damage * strength };
  const traces = (e.traces ?? []).filter((t) => t.until > state.tick);
  if (traces.length >= most) traces.shift();
  e.traces = [...traces, fresh];
}

/** Everything that stays on the field and works by itself: fire, hail, ice, light, traces and swarms. */
export function stepEffects(state: BattleState, events: BattleEvent[]): void {
  const { tick } = state;
  if (state.burns) state.burns = state.burns.filter((b) => b.until >= tick);
  if (state.ice) state.ice = state.ice.filter((i) => i.until > tick);
  if (state.lights) state.lights = state.lights.filter((l) => l.until > tick);
  if (state.anchors) state.anchors = state.anchors.filter((a) => a.until > tick);
  const half = tick % (TICKS_PER_SECOND / 2) === 0;
  const real = (e: EnemyState): boolean => e.kind !== 'traffic' && e.hp > 0;

  if (state.storms) {
    for (const s of state.storms) {
      if (s.at ? s.at !== tick : !half) continue;
      if (s.at) events.push({ type: 'burst', x: s.x, y: s.y, reach: s.reach, agent: 'sleet' });
      for (const e of state.enemies) {
        if (!real(e) || distance(s.x, s.y, e.x, e.y) > s.reach) continue;
        hitEnemy(state, e, s.at ? s.hurt : s.hurt / 2, events, 'sleet');
        if (s.at && e.hp > 0 && hasRank(state, 'sleet', RANK.ability)) freeze(state, e, VARIANT.icicle.hold);
      }
    }
    state.storms = state.storms.filter((s) => s.until > tick);
    for (const s of state.storms) {
      s.x += s.dx ?? 0;
      s.y += s.dy ?? 0;
    }
  }
  for (const ice of state.ice ?? []) {
    for (const e of state.enemies) {
      if (!real(e) || e.mode !== 'move' || e.cable !== ice.cable || e.iced === ice.until) continue;
      e.iced = ice.until;
      freeze(state, e, VARIANT.glaze.hold);
    }
  }
  if (!half) return;

  for (const l of state.lights ?? []) {
    for (const e of state.enemies) {
      if (!real(e) || distance(l.x, l.y, e.x, e.y) > (l.lamp ? ABILITY.lampRadius : VARIANT.beacon.reach)) continue;
      reveal(e, events, true);
      if (l.lamp) {
        mark(state, e, tick + TICKS_PER_SECOND / 2 + 1, LAMP.bonus);
        continue;
      }
      leaveTrace(state, e, 1, 1);
    }
  }
  for (const a of state.anchors ?? []) if (a.hurt) for (const e of state.enemies) if (real(e) && distance(a.x, a.y, e.x, e.y) <= a.reach) hitEnemy(state, e, a.hurt / 2, events, a.by);
  const shows = hasRank(state, 'moth', RANK.passive);
  for (const e of state.enemies) {
    if (!real(e)) continue;
    let hurt = 0; // from Moth, and from Cinder
    let heat = 0;
    if (e.mode === 'move') {
      for (const b of state.burns ?? []) {
        if (b.cable !== e.cable || !b.hurt) continue;
        heat += b.hurt;
        e.burning = tick + TICKS_PER_SECOND / 2 + 1;
      }
    }
    if (e.ember && e.ember.until > tick && (e.burning ?? 0) <= tick) heat += e.ember.hurt;
    if (e.traces) {
      e.traces = e.traces.filter((t) => t.until >= tick);
      for (const t of e.traces) hurt += t.hurt;
      if (!e.traces.length) delete e.traces;
      else if (shows) for (const o of state.enemies) if (isSecret(o) && distance(o.x, o.y, e.x, e.y) <= RANK.traceReach) reveal(o, events, true);
    }
    if (e.swarm && e.swarm.until < tick) delete e.swarm;
    if (e.swarm) {
      hurt += e.swarm.hurt;
      state.bandwidth += (e.swarm.gain ?? 0) / 2;
    }
    if (e.kind !== 'likeness') hurt += heat;
    else if (heat) hitEnemy(state, e, heat / 2, events, 'cinder');
    if (hurt) hitEnemy(state, e, hurt / 2, events, 'moth');
  }
}
