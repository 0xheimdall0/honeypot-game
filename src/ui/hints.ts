import { UI_TEXT } from '../content/text';
import type { BattleEvent, BattleState } from '../sim/types';

type Step = keyof typeof UI_TEXT.hints;
const learned = new Set<Step>();
let rerouteShownAt = 0;

/** What the player already learned in earlier battles. */
export function recall(seen: readonly string[]): void {
  learned.clear();
  rerouteShownAt = 0;
  for (const s of seen) if (s.startsWith('battle.')) learned.add(s.slice(7) as Step);
}
/** Marks what the player has just done, and returns what is new, to store it. */
export function learn(state: BattleState, events: BattleEvent[]): string[] {
  const before = new Set(learned);
  for (const e of events) {
    if (e.type === 'deployed') learned.add(state.agents.length > 1 ? 'more' : 'deploy').add('deploy');
    else if (e.type === 'ability') learned.add('ability');
    else if (e.type === 'overclocked') learned.add('overclock');
    else if (e.type === 'rerouted') learned.add('reroute');
  }
  return [...learned].filter((s) => !before.has(s)).map((s) => `battle.${s}`);
}

/** The one thing worth saying now, or null. */
export function hint(state: BattleState): string | null {
  const show = (step: Step): string => UI_TEXT.hints[step];
  if (!learned.has('deploy')) return show('deploy');
  if (!learned.has('more')) return state.bandwidth >= 50 ? show('more') : null;
  if (!learned.has('ability')) return state.enemies.length > 1 ? show('ability') : null;
  if (!learned.has('overclock')) return state.bandwidth >= 60 && state.agents.length > 1 ? show('overclock') : null;
  if (!learned.has('reroute') && state.wave >= 2) {
    rerouteShownAt ||= state.tick;
    if (state.tick - rerouteShownAt > 300 || state.tick < rerouteShownAt) learned.add('reroute');
    return show('reroute');
  }
  return null;
}
