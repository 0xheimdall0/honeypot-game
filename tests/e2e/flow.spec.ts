import { expect, test } from '@playwright/test';
import { deploy, openApp, shot, startBattle } from './helpers';

test('explains the enemies, then teaches one thing at a time', async ({ page }, info) => {
  await openApp(page);
  await expect(page.getByText('Copies itself if it lives for 8 seconds.')).toBeVisible();
  await page.waitForTimeout(300);
  await shot(page, info, 'briefing');
  await startBattle(page);
  const message = page.getByRole('status');
  await expect(message).toHaveText('Drag Tine from below to a socket.');
  await deploy(page, 'tine', 'c');
  await expect(message).toHaveText(/Place another agent/);
});
test('winning shows stars, and playing again starts fresh', async ({ page }, info) => {
  await startBattle(page);
  await page.evaluate(() => {
    const s = window.honeypot.state;
    s.stats.wormCopies = 2;
    s.wave = 7;
    s.spawned = s.def.waves[7]!.map((g) => g.count);
  });
  await expect(page.getByRole('heading', { name: 'Network held' })).toBeVisible();
  await expect(page.locator('.stars .got')).toHaveCount(2);
  await shot(page, info, 'won');
  await page.getByRole('button', { name: 'Play again' }).click();
  expect(await page.evaluate(() => [window.honeypot.state.wave, window.honeypot.state.core, window.honeypot.state.agents.length])).toEqual([0, 20, 0]);
});
test('losing says what got through and gives one tip, retry is one tap', async ({ page }, info) => {
  await startBattle(page);
  await page.evaluate(() => {
    const s = window.honeypot.state;
    Object.assign(s.stats.coreDamage, { trojan: 12, worm: 8 });
    s.core = 0;
  });
  await expect(page.getByRole('heading', { name: 'The Core went down' })).toBeVisible();
  await expect(page.getByText(/^Trojans slipped through/)).toBeVisible();
  await expect(page.locator('.stars .got')).toHaveCount(0);
  await shot(page, info, 'lost');
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.locator('.hud')).toBeVisible();
  await expect(page.locator('.panel')).toHaveCount(0);
});
test('retry fits on screen when every enemy got through', async ({ page }) => {
  await startBattle(page);
  await page.evaluate(() => {
    Object.assign(window.honeypot.state.stats.coreDamage, { trojan: 4, worm: 4, drone: 4, controller: 3, ransomware: 3 });
    window.honeypot.state.core = 0;
  });
  const box = (await page.getByRole('button', { name: 'Try again' }).boundingBox())!;
  expect(box.y + box.height).toBeLessThanOrEqual(page.viewportSize()!.height - 8);
});
test('the speed test runs 150 enemies', async ({ page }, info) => {
  await openApp(page);
  await page.getByRole('button', { name: 'Speed test' }).click();
  await expect(page.getByRole('status')).toHaveText(/frames per second/, { timeout: 8000 });
  await shot(page, info, 'speed');
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page.getByRole('button', { name: 'Start' })).toBeVisible();
});
