import { UI_TEXT } from '../content/text';
import type { BattleEvent, BattleState } from '../sim/types';

type Step = keyof typeof UI_TEXT.hints;
const learned = new Set<Step>();
let rerouteShownAt = 0;

/** Marks what the player has just done. Stays learned after a retry. */
export function learn(state: BattleState, events: BattleEvent[]): void {
  for (const e of events) {
    if (e.type === 'deployed') learned.add(state.agents.length > 1 ? 'more' : 'deploy').add('deploy');
    else if (e.type === 'ability') learned.add('ability');
    else if (e.type === 'overclocked') learned.add('overclock');
    else if (e.type === 'rerouted') learned.add('reroute');
  }
}

/** The one thing worth saying now, or null. */
export function hint(state: BattleState): string | null {
  const show = (step: Step): string => UI_TEXT.hints[step];
  if (!learned.has('deploy')) return show('deploy');
  if (!learned.has('more')) return state.bandwidth >= 50 ? show('more') : null;
  if (!learned.has('ability')) return state.enemies.length > 1 ? show('ability') : null;
  if (!learned.has('overclock')) return state.bandwidth >= 60 && state.agents.length > 2 ? show('overclock') : null;
  if (!learned.has('reroute') && state.wave >= 2) {
    rerouteShownAt ||= state.tick;
    if (state.tick - rerouteShownAt > 300 || state.tick < rerouteShownAt) learned.add('reroute');
    return show('reroute');
  }
  return null;
}
