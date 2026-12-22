import { enemiesOf, type Zone } from '../content/zones';
import { AGENT_TEXT } from '../content/text';
import type { AgentId, EnemyKind } from '../sim/types';
import { slots } from './map';
import { agentPower } from './power';
import type { Save } from './types';

/** Someone has to do the damage, and someone has to stand in the way. Read off `pnpm balance teams`. */
const ALWAYS: Partial<Record<AgentId, number>> = { tine: 5, lintel: 1.5 };

/** Without the right agent, these are much harder. */
const SPECIAL: Partial<Record<EnemyKind, number>> = { trojan: 2, ransomware: 2 };

/** A good squad for a zone, out of the agents that were found: who handles what comes, then who is strongest. */
export function suggestSquad(save: Save, zone: Zone): AgentId[] {
  const groups = zone.waves.flat();
  const kinds = enemiesOf(zone).filter((k) => k !== 'traffic').map((k) => ({ k, weight: (SPECIAL[k] ?? 0.5) * (1 + (3 * groups.filter((g) => g.kind === k).length) / groups.length) }));
  const value = (a: AgentId): number => {
    const good = AGENT_TEXT[a].goodAgainst;
    const fits = kinds.reduce((sum, { k, weight }) => sum + (good.includes(k) ? weight * (1 - good.indexOf(k) * 0.2) : 0), 0);
    return ((ALWAYS[a] ?? 0) + fits) * agentPower(save, a);
  };
  return [...save.found].sort((a, b) => value(b) - value(a)).slice(0, slots(save));
}
