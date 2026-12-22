import { expect, test } from '@playwright/test';
import { FAR, deploy, openApp, shot, startBattle, withSave } from './helpers';

test('help is one tap from the map, and shows only what was met', async ({ page }, info) => {
  await openApp(page);
  await page.getByRole('button', { name: 'Help', exact: true }).click();
  await expect(page.getByText('Nobody yet.')).toBeVisible();
  await expect(page.getByText('Modules', { exact: true })).toHaveCount(0);
  await withSave(page, { ...FAR, seen: ['system.levels', 'system.ranks', 'system.modules'] });
  await page.getByRole('button', { name: 'Help', exact: true }).click();
  await shot(page, info, 'help');
  await page.locator('summary', { hasText: 'Ransomware' }).click();
  await expect(page.getByText(/encrypts files/)).toBeVisible();
  await page.locator('summary', { hasText: 'Modules' }).click();
  await shot(page, info, 'help-open');
  await page.locator('summary', { hasText: 'Hasp' }).click();
  await shot(page, info, 'help-agent');
  await page.getByRole('button', { name: 'Practice again' }).filter({ visible: true }).click();
  await expect(page.getByRole('button', { name: 'Skip' })).toBeVisible();
});
test('help opens over a paused battle, which stays exactly as it was', async ({ page }, info) => {
  await startBattle(page);
  await deploy(page, 'tine', 'g');
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  await shot(page, info, 'paused');
  const now = () => page.evaluate(() => JSON.stringify(window.honeypot.state));
  const before = await now();
  await page.getByRole('button', { name: 'Help', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Help' })).toBeVisible();
  await expect(page.locator('summary', { hasText: 'Worm' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Practice again' })).toHaveCount(0);
  await page.waitForTimeout(300);
  await page.getByRole('button', { name: 'Battle' }).click();
  expect(await now()).toBe(before);
  await page.getByRole('button', { name: 'Resume', exact: true }).click();
  await expect.poll(now).not.toBe(before);
});
