import { BATTLE } from '../content/balance';
import type { SoundId } from '../content/sound';
import { FAMILY_OF } from '../economy/agents';
import { isHidden } from '../sim/damage';
import { distance, graphOf } from '../sim/graph';
import type { BattleEvent, BattleState } from '../sim/types';

/** Points from the Core at which a threat starts to be heard in the music. */
const NEAR = 230;
const CROWD = 24;
const BOSSES = ['collector', 'likeness', 'host'];

const PLAIN = {
  refused: 'no', deployed: 'deploy', overclocked: 'overclock', rerouted: 'move', locked: 'locked', freed: 'back', online: 'back', down: 'down',
  killed: 'hit', revealed: 'found', copied: 'copy', collected: 'steal', burst: 'burst', blast: 'blast', jumped: 'turn', sent: 'turn', foiled: 'turn',
  shut: 'shut', parried: 'shut', coreHit: 'core', wave: 'wave', won: 'won', lost: 'lost',
} as const satisfies Record<Exclude<BattleEvent['type'], 'shot' | 'ability' | 'agentHit'>, SoundId>;

/** What a moment in a battle sounds like, and where it is on the field. Hits on agents stay silent: there are too many. */
export function cueOf(e: BattleEvent, state: BattleState): { sound: SoundId; x: number | null } | null {
  if (e.type === 'agentHit') return null;
  const x = 'x' in e ? e.x : 'agent' in e ? (state.agents.find((a) => a.id === e.agent)?.x ?? null) : null;
  if (e.type === 'shot') return { sound: FAMILY_OF[e.agent], x };
  if (e.type === 'ability') return { sound: `${FAMILY_OF[e.agent]}Ability`, x };
  return { sound: PLAIN[e.type], x };
}

/** 0 to 1: how tense the music should be. Close threats count most, then a boss, a hurt Core and a crowd. Nothing hidden is given away. */
export function danger(state: BattleState): number {
  if (state.phase !== 'playing') return 0;
  const graph = graphOf(state.def.network);
  const core = graph.nodes.get(graph.core)!;
  const threats = state.enemies.filter((e) => !isHidden(e));
  const near = threats.reduce((most, e) => Math.max(most, 1 - distance(e.x, e.y, core.x, core.y) / NEAR), 0);
  const boss = threats.some((e) => BOSSES.includes(e.kind)) ? 0.3 : 0;
  return Math.min(1, near * 0.45 + boss + (1 - Math.max(0, state.core) / BATTLE.core) * 0.3 + Math.min(1, threats.length / CROWD) * 0.25);
}
