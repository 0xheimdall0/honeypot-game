// How long a run lasts, with the squad of someone who just finished the story so far. Started by run.mjs.
import { DEEP } from '../../src/content/endless';
import { playRun } from './runs';

const [share, shares] = (process.env['SHARE'] ?? '0/1').split('/').map(Number) as [number, number];
const RUNS = 12;
DEEP.forEach((d, i) => [1, 1.5, 2.5].forEach((strength, j) => {
  if ((i * 3 + j) % shares !== share) return;
  const runs = Array.from({ length: RUNS }, (_, n) => playRun(d.id, n + 1, strength));
  const waves = runs.map((r) => r.waves).sort((a, b) => a - b);
  const mean = (f: (r: (typeof runs)[0]) => number) => runs.reduce((s, r) => s + f(r), 0) / RUNS;
  console.log(JSON.stringify({ name: `${d.name}, ${strength}x power`, order: i * 3 + j, waves: mean((r) => r.waves).toFixed(1), from: waves[0], to: waves.at(-1), 'cycles an hour': Math.round((mean((r) => r.cycles) / mean((r) => r.minutes)) * 60), 'minutes': mean((r) => r.minutes).toFixed(1), 'ms a tick': Math.max(...runs.map((r) => r.ms)).toFixed(3), biggest: Math.max(...runs.map((r) => r.biggest)), 'save size': Math.max(...runs.map((r) => r.size)) }));
}));
