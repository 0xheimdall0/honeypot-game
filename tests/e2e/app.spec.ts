import { expect, test, type Page } from '@playwright/test';
import { openApp, startBattle } from './helpers';

const angle = async (page: Page) => Number(await page.locator('#field').getAttribute('data-angle'));

test('fills the screen without scrolling', async ({ page }) => {
  await openApp(page);
  const size = page.viewportSize()!;
  expect(await page.locator('#field canvas').boundingBox()).toEqual({ x: 0, y: 0, ...size });
  expect(await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight])).toEqual([size.width, size.height]);
});
// The browsers here have no double tap to zoom, so this only checks that the page forbids it.
test('the page never lets the iPhone zoom in', async ({ page }) => {
  await openApp(page);
  const viewport = (await page.locator('meta[name=viewport]').getAttribute('content'))!.split(',').map((part) => part.trim());
  expect(viewport).toEqual(expect.arrayContaining(['initial-scale=1', 'minimum-scale=1', 'maximum-scale=1', 'user-scalable=no', 'viewport-fit=cover']));
});
test('reduced motion stops the sweep, also while the app is open', async ({ page }) => {
  await startBattle(page);
  const first = await angle(page);
  await expect.poll(() => angle(page)).not.toBe(first);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForTimeout(200);
  const stopped = await angle(page);
  await page.waitForTimeout(400);
  expect(await angle(page)).toBe(stopped);
});
test('uses only local files, shows its version, logs no errors', async ({ page }) => {
  const outside: string[] = [];
  const errors: string[] = [];
  page.on('request', (r) => !/^(http:\/\/127\.0\.0\.1:4173\/|data:|blob:)/.test(r.url()) && outside.push(r.url()));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  await openApp(page);
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(page.locator('#version')).toHaveText(/^Honeypot \d+\.\d+\.\d+, build \w+$/);
  await startBattle(page);
  await page.waitForTimeout(500);
  expect(outside).toEqual([]);
  expect(errors).toEqual([]);
});
