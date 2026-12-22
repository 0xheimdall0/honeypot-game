// Prints where the economy leads. Started by run.mjs.
import { playStory, playZones, winsToRank5, type Journey } from './economy';

const [share, shares] = (process.env['SHARE'] ?? '0/1').split('/').map(Number) as [number, number];
const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length;
const show = (name: string, order: number, runs: Journey[], regions: [string, number, number][]) => {
  const longest = (from: number, to: number) => Math.max(...runs.flatMap((r) => r.extra.slice(from, to)));
  console.log(JSON.stringify({
    name, order, battles: Math.round(mean(runs.map((r) => r.battles))), losses: mean(runs.map((r) => r.losses)).toFixed(1), hours: mean(runs.map((r) => r.hours)).toFixed(1),
    'step every': mean(runs.map((r) => mean(r.gaps))).toFixed(1), 'longest wait': Math.max(...runs.flatMap((r) => r.gaps)),
    'extra wins': regions.map(([label, a, b]) => `${label}: ${longest(a, b)}`).join(', '), 'end power': Math.round(mean(runs.map((r) => r.power))), level: mean(runs.map((r) => r.level)).toFixed(0), rank: mean(runs.map((r) => r.ranks)).toFixed(1),
    'power at entry': [0, 1, 2, 3, 4, 5, 15, 25, 39].filter((i) => i < runs[0]!.powerAt.length).map((i) => mean(runs.map((r) => r.powerAt[i]!)).toFixed(2)).join(' '),
  }));
};
if (share === 0) show(`6 zones, real battles`, 1, [1, 2, 3, 4].map(playZones), [['all', 0, 6]]);
if (share === 1 % shares) show(`40 zones, estimate (rank 5 after ${winsToRank5()} wins)`, 2, [1, 2, 3, 4, 5, 6].map(playStory), [['regions 1-2', 0, 16], ['3-5', 16, 40]]);
