import { expect, it } from 'vitest';
import { OLD_MAIL_RELAY as DEF } from '../../src/content/networks';
import { acrossLayouts, active, placement, series } from '../bots/players';

const minutes = (r: { seconds: number }) => r.seconds / 60;

it('only placing agents wins 40 to 70% of battles', { timeout: 60_000 }, () => {
  const r = series(DEF, acrossLayouts(placement), 30);
  expect(r.wins).toBeGreaterThanOrEqual(0.4);
  expect(r.wins).toBeLessThanOrEqual(0.7);
  expect(minutes(r)).toBeGreaterThan(3);
  expect(minutes(r)).toBeLessThan(5);
});
it('good timing wins at least 90%', { timeout: 60_000 }, () => {
  const r = series(DEF, acrossLayouts(active), 30);
  expect(r.wins).toBeGreaterThanOrEqual(0.9);
  expect(minutes(r)).toBeGreaterThan(3);
  expect(minutes(r)).toBeLessThan(5);
});
