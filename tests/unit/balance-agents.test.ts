import { expect, it } from 'vitest';
import { OLD_MAIL_RELAY as DEF } from '../../src/content/networks';
import { acrossLayouts, active, LAYOUT, placement, series } from '../bots/players';

it('every agent is worth bringing, and none wins alone', { timeout: 60_000 }, () => {
  const all = series(DEF, acrossLayouts(placement), 15);
  for (const entry of LAYOUT) {
    const without = series(DEF, acrossLayouts(placement, (a) => a !== entry[0]), 15);
    expect(without.core, `without ${entry[0]}`).toBeLessThan(all.core);
    expect(series(DEF, () => active([entry]), 5).wins, `only ${entry[0]}`).toBe(0);
  }
});
