// Finds how tough each zone has to be, so that a casual player at the recommended power wins this often. Started by run.mjs.
import { ZONES } from '../../src/content/zones';
import { battleFor } from '../../src/economy/battles';
import { casual, onNetwork, series } from './players';
import { squadAt } from './squads';

const [share, shares] = (process.env['SHARE'] ?? '0/1').split('/').map(Number) as [number, number];
const from = Number(process.env['FROM'] ?? 0);
ZONES.forEach((zone, i) => {
  if (i < from || i % shares !== share) return;
  const goal = i < 2 ? 0.95 : 0.85;
  const save = squadAt(zone.id, zone.power);
  const wins = (tough: number, games: number) => {
    const def = { ...battleFor(save, zone.id), tough };
    return series(def, onNetwork(def, casual), games);
  };
  let [low, high] = [0.3, 11];
  for (let n = 0; n < 7; n++) {
    const middle = (low + high) / 2;
    if (wins(middle, 15).wins >= goal) low = middle;
    else high = middle;
  }
  const r = wins(low, 18);
  console.log(JSON.stringify({ name: zone.id, order: i, squad: save.squad.map((a) => a[0]).join(''), now: zone.tough, tough: Math.round(low * 100) / 100, wins: `${Math.round(r.wins * 100)}%`, clean: `${Math.round(r.clean * 100)}%`, sec: Math.round(r.seconds), leaks: Object.entries(r.leaks).map(([k, v]) => `${k.slice(0, 5)} ${v.toFixed(1)}`).join(', ') }));
});
