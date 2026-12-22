// Which squad does best in each zone, and where the suggested one stands. Started by run.mjs.
import { ZONES } from '../../src/content/zones';
import { battleFor } from '../../src/economy/battles';
import { slots } from '../../src/economy/map';
import type { AgentId } from '../../src/sim/types';
import { casual, onNetwork, series } from './players';
import { savedAt, squadAt } from './squads';

const [share, shares] = (process.env['SHARE'] ?? '0/1').split('/').map(Number) as [number, number];
const choose = (from: AgentId[], n: number): AgentId[][] => (n === 0 ? [[]] : from.flatMap((a, i) => choose(from.slice(i + 1), n - 1).map((rest) => [a, ...rest])));
const short = (squad: AgentId[]) => [...squad].sort().map((a) => a[0]).join('');
ZONES.forEach((zone, i) => {
  if (i % shares !== share) return;
  const at = savedAt(zone.id);
  const n = Math.min(slots(at), at.found.length);
  const suggested = squadAt(zone.id, zone.power);
  const teams = choose(at.found, n);
  if (teams.length < 2) return;
  const scored = teams.map((squad) => {
    const def = battleFor({ ...suggested, squad }, zone.id);
    const r = series(def, onNetwork(def, casual), 9);
    return { squad: short(squad), core: r.core, wins: r.wins };
  }).sort((a, b) => b.core - a.core);
  const own = scored.findIndex((s) => s.squad === short(suggested.squad));
  console.log(JSON.stringify({ name: zone.id, order: i, suggested: short(suggested.squad), place: `${own + 1} of ${scored.length}`, all: scored.map((s) => `${s.squad} ${s.core.toFixed(0)}/${Math.round(s.wins * 100)}%`).join('  ') }));
});
