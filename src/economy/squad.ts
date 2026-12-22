import { enemiesOf, type Zone } from '../content/zones';
import { AGENT_TEXT } from '../content/text';
import type { AgentId, EnemyKind } from '../sim/types';
import { slots } from './map';
import { agentPower } from './power';
import type { Save } from './types';

/** Someone has to do the damage, and someone has to stand in the way. What each one is worth anywhere, read off `pnpm balance teams`. */
const ALWAYS: Partial<Record<AgentId, number>> = { tine: 5, sleet: 2, lintel: 1.5, cinder: 1.5 };
/** An enemy that is already taken care of counts this much for the next one chosen. */
const COVERED = 0.5;

/** Without the right agent, these are much harder. */
const SPECIAL: Partial<Record<EnemyKind, number>> = { trojan: 3, ransomware: 3, rootkit: 6, spoofer: 1, likeness: 2, host: 2 };

/** A good squad for a zone, out of the agents that were found: who handles what comes, that the others don't yet, then who is strongest. */
export function suggestSquad(save: Save, zone: Zone): AgentId[] {
  const groups = zone.waves.flat();
  const kinds = enemiesOf(zone).filter((k) => k !== 'traffic').map((k) => ({ k, weight: (SPECIAL[k] ?? 0.5) * (1 + (3 * groups.filter((g) => g.kind === k).length) / groups.length) }));
  const chosen: AgentId[] = [];
  const value = (a: AgentId): number => {
    const good = AGENT_TEXT[a].goodAgainst;
    const fits = kinds.reduce((sum, { k, weight }) => sum + (good.includes(k) ? weight * Math.max(0.2, 1 - good.indexOf(k) * 0.2) * COVERED ** chosen.filter((c) => AGENT_TEXT[c].goodAgainst.includes(k)).length : 0), 0);
    return ((ALWAYS[a] ?? 0) + fits) * agentPower(save, a);
  };
  const left = [...save.found];
  while (chosen.length < slots(save) && left.length) {
    const best = left.reduce((a, b) => (value(b) > value(a) ? b : a));
    chosen.push(best);
    left.splice(left.indexOf(best), 1);
  }
  return chosen;
}
