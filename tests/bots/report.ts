// Plays one share of the battles. Started by run.mjs.
import { OLD_MAIL_RELAY as DEF } from '../../src/content/networks';
import { acrossLayouts, active, LAYOUT, LAYOUTS, placement, series, type Player } from './players';

const [share, shares] = (process.env['SHARE'] ?? '0/1').split('/').map(Number) as [number, number];
let index = 0;
const add = (name: string, player: () => Player, games = 20) => {
  if (index++ % shares !== share) return;
  const r = series(DEF, player, games);
  const round = (n: number) => Math.round(n * 10) / 10;
  console.log(JSON.stringify({ name, order: index, win: `${Math.round(r.wins * 100)}%`, core: round(r.core), clean: `${Math.round(r.clean * 100)}%`, sec: Math.round(r.seconds), copies: round(r.copies), most: r.biggest, leaks: Object.entries(r.leaks).map(([k, v]) => `${k.slice(0, 5)} ${round(v)}`).join(', ') }));
};
for (const [name, l] of Object.entries(LAYOUTS)) {
  add(`place ${name}`, () => placement(l));
  add(`active ${name}`, () => active(l));
}
add('place, all', acrossLayouts(placement), 30);
add('active, all', acrossLayouts(active), 30);
for (const [id] of LAYOUT) add(`place, no ${id}`, acrossLayouts(placement, (a) => a !== id), 30);
for (const [id] of LAYOUT) add(`active, no ${id}`, acrossLayouts(active, (a) => a !== id), 30);
for (const l of LAYOUT) add(`active, only ${l[0]}`, () => active([l]));
