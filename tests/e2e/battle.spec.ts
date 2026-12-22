import { expect, test } from '@playwright/test';
import { deploy, dial, drag, node, shot, startBattle } from './helpers';

test.beforeEach(({ page }) => startBattle(page));

test('drag an agent to a socket, tap it, overclock it, move it', async ({ page }) => {
  await deploy(page, 'tine', 'g');
  await page.evaluate(() => (window.honeypot.state.bandwidth = 500));
  await page.mouse.click(...(await node(page, 'g')));
  await page.getByRole('button', { name: /Overclock 60/ }).click();
  expect(await page.evaluate(() => window.honeypot.state.agents[0]!.overclock)).toBe(1);
  await drag(page, await node(page, 'g'), await node(page, 'e'));
  expect(await page.evaluate(() => window.honeypot.state.agents[0]!.node)).toBe('e');
});
test('tap the button, then a socket, also deploys', async ({ page }) => {
  await page.mouse.click(...(await dial(page, 'lintel')));
  await expect(page.getByRole('status')).toHaveText('Tap a free socket for Lintel.');
  await page.mouse.click(...(await node(page, 'i')));
  expect(await page.evaluate(() => window.honeypot.state.agents.map((a) => [a.id, a.node]))).toEqual([['lintel', 'i']]);
});
test('aiming slows time, and letting go uses the ability', async ({ page }) => {
  await deploy(page, 'tine', 'g');
  const [x, y] = await dial(page, 'tine');
  await drag(page, [x, y], [x - 40, y - 90], false);
  await expect(page.locator('.next')).toHaveText('Time slowed');
  expect(await page.evaluate(() => window.honeypot.loop.aiming)).toBe(true);
  await page.mouse.up();
  expect(await page.evaluate(() => window.honeypot.state.agents[0]!.abilityReadyAt)).toBeGreaterThan(0);
  await expect.poll(() => page.evaluate(() => window.honeypot.loop.aiming)).toBe(false);
});
for (const [name, stop] of Object.entries({
  'putting the thumb back': 'back', 'a call or notification': 'cancel', 'a second finger': 'second', 'letting go outside the screen': 'outside',
})) {
  test(`${name} cancels an aim and spends nothing`, async ({ page }) => {
    await deploy(page, 'tine', 'g');
    const [x, y] = await dial(page, 'tine');
    await drag(page, [x, y], [x - 40, y - 90], false);
    expect(await page.evaluate(() => window.honeypot.input.aiming)).toBe(true);
    if (stop === 'back') {
      await page.mouse.move(x, y, { steps: 3 });
      await page.mouse.up();
    } else {
      await page.evaluate((stop) => {
        const init = { bubbles: true, pointerId: stop === 'outside' ? 1 : 7, clientX: stop === 'outside' ? -5 : 100, clientY: 300 };
        const canvas = document.querySelector('canvas')!;
        if (stop === 'outside') window.honeypot.input.up((window.honeypot.input as unknown as { pointer: { id: number } }).pointer.id, -5, 300, false);
        else canvas.dispatchEvent(new PointerEvent(stop === 'cancel' ? 'pointercancel' : 'pointerdown', init));
      }, stop);
    }
    expect(await page.evaluate(() => [window.honeypot.input.aiming, window.honeypot.state.agents[0]!.abilityReadyAt])).toEqual([false, 0]);
    await page.mouse.up();
    expect(await page.evaluate(() => window.honeypot.state.agents[0]!.abilityReadyAt)).toBe(0);
  });
}
test('leaving the app pauses the battle until the player resumes', async ({ page }) => {
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    Object.defineProperty(document, 'hidden', { value: false, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  const tick = () => page.evaluate(() => window.honeypot.state.tick);
  const before = await tick();
  await page.waitForTimeout(300);
  expect(await tick()).toBe(before);
  await deploy(page, 'murmur', 'c');
  await page.getByRole('button', { name: 'Resume', exact: true }).click();
  await expect.poll(tick).toBeGreaterThan(before);
});
test('dragging a recharging agent never fires another agent’s ability', async ({ page }) => {
  await page.evaluate(() => (window.honeypot.state.bandwidth = 500));
  await deploy(page, 'tine', 'g');
  await deploy(page, 'lintel', 'i');
  await page.evaluate(() => (window.honeypot.state.agents.find((a) => a.id === 'lintel')!.abilityReadyAt = 99999));
  await page.mouse.click(...(await dial(page, 'tine')));
  expect(await page.evaluate(() => window.honeypot.input.aiming)).toBe(true);
  const [x, y] = await dial(page, 'lintel');
  await drag(page, [x, y], [x + 60, y - 120]);
  expect(await page.evaluate(() => [window.honeypot.input.aiming, window.honeypot.state.agents.find((a) => a.id === 'tine')!.abilityReadyAt])).toEqual([false, 0]);
});
test('letting go at the very edge of the screen cancels an aim', async ({ page }) => {
  await deploy(page, 'tine', 'g');
  await drag(page, await dial(page, 'tine'), [0, 500]);
  expect(await page.evaluate(() => window.honeypot.state.agents[0]!.abilityReadyAt)).toBe(0);
});
test('enemies walk past a node without twitching', async ({ page }) => {
  const jumps = await page.evaluate(() => {
    const { state, loop, field } = window.honeypot;
    const last = new Map<number, [number, number]>();
    let biggest = 0;
    for (let i = 0; i < 1200; i++) {
      state.core = 20;
      loop.advance(1000 / 30);
      field.draw(1, 16, null, null);
      for (const [id, x, y] of field.positions()) {
        const p = last.get(id);
        if (p) biggest = Math.max(biggest, Math.hypot(x - p[0], y - p[1]));
        last.set(id, [x, y]);
      }
    }
    return biggest;
  });
  expect(jumps).toBeLessThan(12);
});
test('says why an order is refused', async ({ page }) => {
  await page.evaluate(() => (window.honeypot.state.bandwidth = 10));
  await page.mouse.click(...(await dial(page, 'tine')));
  await expect(page.getByRole('status')).toHaveText('Not enough Bandwidth');
});
test('controls are big enough and on screen, the field is not covered', async ({ page }, info) => {
  await deploy(page, 'tine', 'g');
  await page.mouse.click(...(await node(page, 'g')));
  const size = page.viewportSize()!;
  for (const b of await page.locator('.hud button:visible').all()) {
    const box = (await b.boundingBox())!;
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
    expect(box.x >= 0 && box.x + box.width <= size.width && box.y + box.height <= size.height - 8).toBe(true);
  }
  const row = (await page.locator('.hud .row').boundingBox())!;
  const head = (await page.locator('.hud header').boundingBox())!;
  expect((await node(page, 'core'))[1] + 28).toBeLessThanOrEqual(row.y + 14);
  expect((await node(page, 'east'))[1]).toBeGreaterThanOrEqual(head.y + head.height);
  await shot(page, info, 'start');
});
test('a busy moment', async ({ page }, info) => {
  await page.evaluate(() => (window.honeypot.state.bandwidth = 900));
  for (const [a, n] of [['tine', 'g'], ['lintel', 'i'], ['murmur', 'c'], ['vesper', 'f'], ['hasp', 'j']] as const) await deploy(page, a, n);
  await page.evaluate(() => {
    const s = window.honeypot.state;
    s.wave = s.def.waves.length - 1;
    s.waveStart = s.tick;
    s.spawned = s.def.waves.at(-1)!.map(() => 0);
    for (let i = 0; i < 140; i++) window.honeypot.loop.advance(100);
  });
  const [x, y] = await dial(page, 'tine');
  await drag(page, [x, y], [x - 10, y - 45], false);
  await page.waitForTimeout(150);
  await shot(page, info, 'busy');
});
test('the target is under the finger, and a short flick keeps the suggestion', async ({ page }) => {
  await deploy(page, 'tine', 'g');
  const from = await dial(page, 'tine');
  const to = await page.evaluate(() => window.honeypot.field.toScreen(120, 150));
  await drag(page, from, to, false);
  const aim = () => page.evaluate(() => [window.honeypot.input.pointing!.x, window.honeypot.input.pointing!.y]);
  const [x, y] = await aim();
  // The browser gives the finger in whole pixels.
  expect(Math.hypot(x! - 120, y! - 150)).toBeLessThan(1.5);
  await page.mouse.move(from[0], from[1] - 30); // still below the Core
  expect((await aim())[1]).toBeLessThan(436);
  await page.mouse.move(...from);
  await page.mouse.up();
});
