// Each variant against the agent as it is, in the same battles. Started by run.mjs.
import { VARIANT_IDS, VARIANTS } from '../../src/content/variants';
import { score } from './score';

const [share, shares] = (process.env['SHARE'] ?? '0/1').split('/').map(Number) as [number, number];
const ZONES = [['relay6', 'cold2'], ['cold6', 'cold8']];
// `ONLY=rime,moth` measures some of them.
const only = process.env['ONLY']?.split(',');
VARIANT_IDS.filter((v) => !only || only.includes(VARIANTS[v].agent)).forEach((v, i) => {
  if (i % shares !== share) return;
  const { agent } = VARIANTS[v];
  const [a, b] = ZONES.map((zones) => [score(agent, 'overflow', null, 18, zones), score(agent, 'overflow', null, 18, zones, v)] as const);
  const both = (k: 0 | 1) => a![k] + b![k];
  console.log(JSON.stringify({ name: `${agent}: ${v}`, order: i, 'early, itself': a![0].toFixed(1), 'early, variant': a![1].toFixed(1), 'late, itself': b![0].toFixed(1), 'late, variant': b![1].toFixed(1), 'variant vs itself': `${Math.round((both(1) / both(0) - 1) * 100)}%` }));
});
