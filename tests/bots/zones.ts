// Does the recommended power of each zone predict who wins? Started by run.mjs.
import { ZONES } from '../../src/content/zones';
import { battleFor } from '../../src/economy/battles';
import { squadOf } from './squads';
import { acrossLayouts, active, placement, series } from './players';

const [share, shares] = (process.env['SHARE'] ?? '0/1').split('/').map(Number) as [number, number];
let index = 0;
for (const zone of ZONES) {
  for (const part of [0.8, 1, 1.2]) {
    if (index++ % shares !== share) continue;
    const save = squadOf(zone.power * part);
    const def = battleFor(save, zone.id);
    const [good, plain] = [series(def, acrossLayouts(active), 9), series(def, acrossLayouts(placement), 9)];
    const pct = (n: number) => `${Math.round(n * 100)}%`;
    console.log(JSON.stringify({ name: `${zone.id} x${part}`, order: index, level: save.agents.tine.level, active: pct(good.wins), clean: pct(good.clean), place: pct(plain.wins), sec: Math.round(good.seconds), leaks: Object.entries(plain.leaks).map(([k, v]) => `${k.slice(0, 5)} ${v.toFixed(1)}`).join(', ') }));
  }
}
