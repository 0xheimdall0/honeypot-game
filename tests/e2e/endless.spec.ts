import { expect, test, type Page } from '@playwright/test';
import { LEADS } from '../../src/content/map';
import { ZONES } from '../../src/content/zones';
import { FAR, save, shot, withSave } from './helpers';

const OPEN = ['replay', 'track', 'threat', 'away', 'intercept'].map((x) => `open.${x}`);
const DONE = { ...FAR, seen: [...OPEN, 'system.levels', 'system.modules'], map: { cleared: [...LEADS], scanned: [...LEADS], uncovered: [], choices: {} }, zones: Object.fromEntries(ZONES.map((z) => [z.id, { wins: 1, stars: [true, true, true] as [boolean, boolean, boolean], dry: 1 }])) };
/** Ends the last wave of the block at once. */
const clearBlock = (page: Page) => page.evaluate(() => {
  const { state } = window.honeypot;
  state.wave = state.def.waves.length - 1;
  state.spawned = state.def.waves[state.wave]!.map((g) => g.count);
  state.enemies = [];
});
const lose = (page: Page) => page.evaluate(() => void (window.honeypot.state.core = 0.0001));

test('a run: down, five waves, a choice, on, and the end', async ({ page }, info) => {
  test.setTimeout(60_000);
  await withSave(page, DONE);
  await expect(page.getByText(/^The way down is open/)).toBeVisible();
  await shot(page, info, 'endless-map');
  for (const box of await page.locator('.home .foot button').all()) {
    const { x, width } = (await box.boundingBox())!;
    expect(x >= 0 && x + width <= page.viewportSize()!.width - 8, (await box.textContent())!).toBe(true);
  }
  await page.getByRole('button', { name: 'Endless' }).click();
  await expect(page.getByRole('heading', { name: 'Downdraft' })).toBeVisible();
  await shot(page, info, 'endless-down');
  await page.getByRole('button', { name: 'Go down' }).click();
  await page.waitForFunction(() => window.honeypot.state?.phase === 'playing');
  await expect(page.locator('.hud .wave')).toHaveText(/^Wave 1\s*$/);
  await page.evaluate(() => Object.assign(window.honeypot.state, { bandwidth: 777 }));
  await clearBlock(page);
  await expect(page.getByRole('heading', { name: '5 waves held' })).toBeVisible();
  await page.waitForTimeout(1800);
  await shot(page, info, 'endless-offer');
  const paid = await save(page);
  expect([paid.modules.length, paid.records['undertow']!.wave, paid.run!.offer!.length]).toEqual([1, 5, 3]);

  // Closing the app now keeps the choice, and pays nothing twice.
  await page.evaluate(() => window.honeypot.store.flush());
  await page.reload();
  await page.getByRole('button', { name: 'Endless' }).click();
  await page.getByRole('button', { name: 'Choose how to go on' }).click();
  await expect(page.locator('.three button')).toHaveCount(3);
  expect((await save(page)).cycles).toBe(paid.cycles);
  await page.locator('.three button').first().click();
  await page.waitForFunction(() => window.honeypot.state?.phase === 'playing' && window.honeypot.state.wave === 5);
  await expect(page.locator('.hud .wave')).toHaveText(/^Wave 6\s*$/);
  expect(await page.evaluate(() => window.honeypot.state.bandwidth)).toBeGreaterThanOrEqual(777);

  // Reaching the Core once is enough now.
  await lose(page);
  await expect(page.getByRole('heading', { name: '5 waves held' })).toBeVisible({ timeout: 40_000 });
  await expect(page.getByText('Your first record.')).toBeVisible();
  await shot(page, info, 'endless-over');
  expect((await save(page)).run).toBe(null);
});
test('a story battle and a run wait side by side, and a run can be ended', async ({ page }, info) => {
  await withSave(page, { ...DONE, seen: [...DONE.seen, 'open.endless'], records: { undertow: { wave: 12, squad: ['tine', 'lintel', 'vesper'] } } });
  await page.getByRole('button', { name: 'Endless' }).click();
  await expect(page.getByRole('heading', { name: 'Crossfire' })).toBeVisible();
  await page.getByRole('button', { name: 'Downdraft' }).click();
  await expect(page.getByText('Your best: 12 waves')).toBeVisible();
  await shot(page, info, 'endless-record');
  await page.getByRole('button', { name: 'Go down' }).click();
  await page.waitForFunction(() => !!window.honeypot.state);
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.locator('.leave').click();
  await page.evaluate(() => window.honeypot.menu.fight('relay1'));
  await page.waitForFunction(() => window.honeypot.state?.def.network.id === 'oldMailRelay');
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.locator('.leave').click();
  await expect(page.getByRole('button', { name: /^Resume/ })).toBeVisible();
  await page.getByRole('button', { name: 'Endless' }).click();
  await page.getByRole('button', { name: 'End this run' }).click();
  await page.getByRole('button', { name: 'End this run' }).click();
  const s = await save(page);
  expect([s.run, s.battle?.zone, s.records['undertow']!.wave]).toEqual([null, 'relay1', 12]);
});
test('coming back shows one quiet line, once', async ({ page }, info) => {
  await withSave(page, { ...DONE, away: { since: Date.now() - 6 * 3_600_000 } });
  await expect(page.getByText(/^While you were away: [\d\s]+ Cycles and \d+ Scrap\.$/)).toBeVisible();
  await shot(page, info, 'away');
  const { cycles } = await save(page);
  expect(cycles).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Help' }).click();
  await expect(page.locator('summary').getByText('While you’re away')).toBeVisible();
  await page.locator('.back').click();
  await expect(page.getByText(/^While you were away/)).toHaveCount(0);
  await page.evaluate(() => window.honeypot.store.flush());
  await page.reload();
  await expect(page.locator('.home')).toBeVisible();
  expect((await save(page)).cycles).toBe(cycles);
});
