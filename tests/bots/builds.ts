// Is one set or chip best for every agent? One agent gets it, the rest stay the same. Started by run.mjs.
import { AGENT_IDS } from '../../src/economy/agents';
import { score, SETS } from './score';

const [share, shares] = (process.env['SHARE'] ?? '0/1').split('/').map(Number) as [number, number];
const columns = [...SETS.map((s) => [s, s, null] as const), ['chip a', 'overflow', 'a'] as const, ['chip b', 'overflow', 'b'] as const];
const only = process.env['ONLY']?.split(',');
AGENT_IDS.filter((a) => !only || only.includes(a)).forEach((agent, i) => columns.forEach(([column, set, chip], j) => {
  if ((i + j) % shares === share) console.log(JSON.stringify({ name: agent, order: i * 10 + j, [column]: score(agent, set, chip).toFixed(1) }));
}));
