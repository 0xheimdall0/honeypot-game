// Does the recommended power of each zone predict who wins? Started by run.mjs.
import { ZONES } from '../../src/content/zones';
import { battleFor } from '../../src/economy/battles';
import { casual, onNetwork, placement, series } from './players';
import { squadAt } from './squads';

const [share, shares] = (process.env['SHARE'] ?? '0/1').split('/').map(Number) as [number, number];
const pct = (n: number) => `${Math.round(n * 100)}%`;
let index = 0;
for (const zone of ZONES.slice(Number(process.env['FROM'] ?? 0))) {
  for (const part of [0.75, 0.9, 1, 1.15]) {
    if (index++ % shares !== share) continue;
    const save = squadAt(zone.id, zone.power * part);
    const def = battleFor(save, zone.id);
    const [some, none] = [series(def, onNetwork(def, casual), 15), series(def, onNetwork(def, placement), 15)];
    console.log(JSON.stringify({ name: `${zone.id} x${part}`, order: index, level: save.agents.tine.level, squad: save.squad.map((a) => a[0]).join(''), casual: pct(some.wins), clean: pct(some.clean), place: pct(none.wins), sec: Math.round(some.seconds) }));
  }
}
