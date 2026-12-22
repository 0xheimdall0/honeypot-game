// Which squad does best in each zone, and where the suggested one stands. Started by run.mjs.
import { ZONES } from '../../src/content/zones';
import { battleFor } from '../../src/economy/battles';
import { slots } from '../../src/economy/map';
import type { AgentId } from '../../src/sim/types';
import { casual, onNetwork, series } from './players';
import { savedAt, squadAt } from './squads';

const [share, shares] = (process.env['SHARE'] ?? '0/1').split('/').map(Number) as [number, number];
const choose = (from: AgentId[], n: number): AgentId[][] => (n === 0 ? [[]] : from.flatMap((a, i) => choose(from.slice(i + 1), n - 1).map((rest) => [a, ...rest])));
const short = (squad: AgentId[]) => [...squad].sort().map((a) => a.slice(0, 2)).join('');
ZONES.forEach((zone, i) => {
  if (i < Number(process.env['FROM'] ?? 0) || i % shares !== share) return;
  const at = savedAt(zone.id);
  const n = Math.min(slots(at), at.found.length);
  const suggested = squadAt(zone.id, zone.power);
  const own = short(suggested.squad);
  // With many possible squads an even sample, always with the suggested one.
  const every = choose(at.found, n);
  const part = Math.ceil(every.length / 30);
  const teams = every.filter((squad, k) => k % part === i % part || short(squad) === own);
  if (teams.length < 2) return;
  const scored = teams.map((squad) => {
    const def = battleFor({ ...suggested, squad }, zone.id);
    const r = series(def, onNetwork(def, casual), teams.length > 10 ? 6 : 9);
    return { squad: short(squad), core: r.core, wins: r.wins };
  }).sort((a, b) => b.core - a.core);
  const at1 = scored.findIndex((s) => s.squad === own) + 1;
  // For each agent, the Core left with it in the squad minus without it.
  const mean = (list: { core: number }[]) => list.reduce((s, x) => s + x.core, 0) / Math.max(1, list.length);
  const worth = at.found.map((a) => [a.slice(0, 2), mean(scored.filter((s) => s.squad.includes(a.slice(0, 2)))) - mean(scored.filter((s) => !s.squad.includes(a.slice(0, 2))))] as const).sort((a, b) => b[1] - a[1]);
  console.log(JSON.stringify({ name: zone.id, order: i, suggested: own, place: `${at1} of ${scored.length}`, worth: worth.map(([a, v]) => `${a} ${v.toFixed(1)}`).join(' '), best: scored.slice(0, 6).map((s) => `${s.squad} ${s.core.toFixed(0)}/${Math.round(s.wins * 100)}%`).join('  ') }));
});
