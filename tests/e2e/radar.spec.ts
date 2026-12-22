import { expect, test, type Page } from '@playwright/test';

async function open(page: Page): Promise<void> {
  await page.goto('/');
  await expect(page.locator('#radar')).toHaveAttribute('data-angle', /\d/);
}
const angle = async (page: Page) => Number(await page.locator('#radar').getAttribute('data-angle'));

test('fills the screen without scrolling', async ({ page }, info) => {
  await open(page);
  const size = page.viewportSize()!;
  expect(await page.locator('#radar canvas').boundingBox()).toEqual({ x: 0, y: 0, ...size });
  const scroll = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight]);
  expect(scroll).toEqual([size.width, size.height]);
  await page.waitForTimeout(900);
  await page.screenshot({ path: `test-results/shots/${info.project.name}.png` });
});

test('the sweep moves', async ({ page }) => {
  await open(page);
  const before = await angle(page);
  await expect.poll(() => angle(page)).not.toBe(before);
});

test('reduced motion keeps the radar still', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  const before = await angle(page);
  await page.waitForTimeout(500);
  expect(await angle(page)).toBe(before);
});

test('shows the version, uses only local files, logs no errors', async ({ page }) => {
  const outside: string[] = [];
  const errors: string[] = [];
  page.on('request', (r) => {
    if (!/^(http:\/\/127\.0\.0\.1:4173\/|data:|blob:)/.test(r.url())) outside.push(r.url());
  });
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  await open(page);
  await expect(page.locator('#version')).toHaveText(/^Honeypot \d+\.\d+\.\d+, build \w+$/);
  expect(outside).toEqual([]);
  expect(errors).toEqual([]);
});

test('follows reduced motion when it changes while the app is open', async ({ page }) => {
  await open(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForTimeout(200);
  const stopped = await angle(page);
  await page.waitForTimeout(400);
  expect(await angle(page)).toBe(stopped);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect.poll(() => angle(page)).not.toBe(stopped);
});
