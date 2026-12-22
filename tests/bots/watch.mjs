// A bot plays one battle in the real app and takes screenshots. Usage: node tests/bots/watch.mjs <seconds,...>
import { webkit } from '@playwright/test';
import { createServer } from 'vite';

const server = await createServer({ server: { port: 5199 }, logLevel: 'error' });
await server.listen();
const browser = await webkit.launch();
const times = (process.argv[2] ?? '25,60,75,125,150,180').split(',').map(Number);
const page = await browser.newPage({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 1.5 });
page.on('pageerror', (e) => console.error('page error:', e.message));
await page.goto('http://localhost:5199/?test');
await page.getByRole('button', { name: 'Fight at Old Mail Relay' }).click();
await page.getByRole('button', { name: 'Start' }).click();
await page.waitForFunction(() => !!window.honeypot.state);
for (const [i, until] of [...times, 400].entries()) {
  const now = await page.evaluate(async (until) => {
    const { active } = await import('/tests/bots/players.ts');
    const { state, loop } = window.honeypot;
    const bot = (window.bot ??= active());
    while (state.tick < until * 30 && state.phase === 'playing') {
      for (const order of bot(state)) loop.queue(order);
      loop.advance(1000 / 30);
    }
    return [state.phase, state.wave + 1, state.core, state.enemies.length];
  }, until);
  await page.waitForTimeout(until === 400 ? 1200 : 120);
  await page.screenshot({ path: `test-results/watch/${i}.png` });
  console.log(until, ...now);
}
await browser.close();
await server.close();
