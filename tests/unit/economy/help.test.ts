import { expect, it } from 'vitest';
import { REAL, TOPICS } from '../../../src/content/help';
import { enemiesOf, ZONES, zoneOf } from '../../../src/content/zones';
import { newGame } from '../../../src/economy/agents';
import { startBattle } from '../../../src/economy/battles';
import { metEnemies } from '../../../src/economy/met';

it('has a true sentence for every enemy of the game', () => {
  for (const kind of ZONES.flatMap(enemiesOf)) expect(REAL[kind as keyof typeof REAL], kind).toBeTruthy();
  expect(new Set(TOPICS.map((t) => t.title)).size).toBe(TOPICS.length);
});
it('shows only enemies that were met, also in the battle that is open now', () => {
  const s = newGame(1);
  expect(metEnemies(s)).toEqual([]);
  const started = startBattle(s, 'relay1');
  if (!started.ok) throw new Error(started.reason);
  expect(metEnemies(started.save)).toEqual(enemiesOf(zoneOf('relay1')));
  // Lost or left: still known.
  expect(metEnemies({ ...started.save, battle: null })).toEqual(enemiesOf(zoneOf('relay1')));
  expect(metEnemies({ ...s, zones: { relay3: { wins: 1, stars: [true, false, false], dry: 0 } } })).toContain('trojan');
});
