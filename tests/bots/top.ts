// What a completely finished squad can win at threat levels 2 and 3. Started by run.mjs.
import { squadAt } from './squads';
import { battleFor } from '../../src/economy/battles';
import { squadPower } from '../../src/economy/power';
import { active, casual, onNetwork, series } from './players';
const [share, shares] = (process.env['SHARE'] ?? '0/1').split('/').map(Number) as [number, number];
const ids = ['drain8', 'keep1', 'keep3', 'keep4', 'keep5', 'keep6', 'keep7', 'keep8'];
ids.forEach((id, i) => { if (i % shares !== share) return;
  const s = squadAt(id, 720); s.map.cleared.push(id); for (const m of s.modules) { m.rarity = 3; m.plus = 10; m.extras = [{ stat: 'damage', value: 4.5 }, { stat: 'hp', value: 4.5 }, { stat: 'recharge', value: 2.7 }].filter((e) => e.stat !== m.main) as never; } for (const a of s.squad) s.agents[a].chip = ['tine', 'vesper', 'wick', 'plumb', 'splice', 'bollard'].includes(a) ? 'b' : 'a';
  const row: Record<string, unknown> = { name: id, order: i, power: squadPower(s) };
  for (const l of [2, 3]) { const def = battleFor(s, `${id}#${l}`); row[`L${l} casual`] = series(def, onNetwork(def, casual), 9).wins.toFixed(2); row[`L${l} active`] = series(def, onNetwork(def, active), 9).wins.toFixed(2); }
  console.log(JSON.stringify(row)); });
