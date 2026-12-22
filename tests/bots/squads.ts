import { AGENT_IDS, newGame } from '../../src/economy/agents';
import { squadPower } from '../../src/economy/power';
import type { Save } from '../../src/economy/types';

/** Five equal agents with about this much power each: levels first, ranks alongside. */
export function squadOf(power: number): Save {
  const save = newGame(1);
  for (let step = 0; squadPower(save) < power && step < 39; step++) {
    for (const a of AGENT_IDS) {
      save.agents[a].level = 2 + step;
      save.agents[a].rank = Math.min(5, 1 + Math.floor((step + 1) / 8));
    }
  }
  return save;
}
