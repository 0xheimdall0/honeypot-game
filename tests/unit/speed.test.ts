import { expect, it } from 'vitest';
import { OLD_MAIL_RELAY } from '../../src/content/networks';
import { spawn } from '../../src/sim/enemies';
import { battle, run } from './helpers';

it('150 enemies take well under a frame', () => {
  const s = battle(OLD_MAIL_RELAY);
  s.core = 1e9;
  const start = performance.now();
  for (let i = 0; i < 300; i++) {
    while (s.enemies.length < 150) spawn(s, 'drone', 'west');
    run(s, 1);
  }
  expect((performance.now() - start) / 300).toBeLessThan(4);
});
