import { expect, test, type Page } from '@playwright/test';
import { LEADS, MAP } from '../../src/content/map';
import { nameOf } from '../../src/content/story';
import { home, openApp, save, shot, spot, still, WON, withSave } from './helpers';

const MET = ['practice.tine', 'practice.lintel'];
const START = { seen: MET, found: ['tine' as const, 'lintel' as const], map: { cleared: ['home'], scanned: [], uncovered: [], choices: {} } };
const ALL = MAP.filter((n) => !n.hidden).map((n) => n.id);
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name });

test('a new game: scan, and the first place appears and leads on', async ({ page }, info) => {
  await openApp(page, false);
  await still(page);
  await shot(page, info, 'map-new');
  await withSave(page, START);
  await button(page, 'Scan from My server').click();
  await page.waitForTimeout(700);
  await shot(page, info, 'map-scan');
  await expect(button(page, 'Fight at Old Mail Relay')).toBeVisible();
  expect((await save(page)).map.scanned).toEqual(['home']);
});
test('closing the app in the middle of a scan loses nothing', async ({ page }) => {
  await withSave(page, START);
  await button(page, 'Scan from My server').click();
  await page.evaluate(() => window.honeypot.store.flush());
  await page.reload();
  await expect(button(page, 'Fight at Old Mail Relay')).toBeVisible();
});
for (const region of new Set(MAP.map((n) => n.region))) test(`every place in region ${region} can be reached with the finger and opened`, async ({ page }, info) => {
  // The map opens where the story goes on, so nobody has to drag through the regions before.
  const here = MAP.filter((n) => n.region === region && ALL.includes(n.id) && n.id !== 'home').map((n) => n.id);
  const before = ['home', ...LEADS.slice(0, LEADS.findIndex((id) => here.includes(id)))];
  await withSave(page, { seen: MET, map: { cleared: before, scanned: ALL, uncovered: [], choices: {} } });
  await still(page);
  const { width, height } = page.viewportSize()!;
  for (const id of here) {
    // Drag towards it until it is on the free part of the screen, like a person would.
    for (let i = 0; i < 12; i++) {
      const [x, y] = await spot(page, id);
      if (x > 30 && x < width - 30 && y > 150 && y < height - 260) break;
      const [dx, dy] = [Math.max(-150, Math.min(150, width / 2 - x)), Math.max(-150, Math.min(150, 330 - y))];
      await page.mouse.move(width / 2 - dx / 2, 330 - dy / 2);
      await page.mouse.down();
      await page.mouse.move(width / 2 + dx / 2, 330 + dy / 2, { steps: 3 });
      await page.waitForTimeout(100);
      await page.mouse.up();
      await still(page);
    }
    await page.mouse.click(...(await spot(page, id)));
    await expect(button(page, new RegExp(`^(Fight at|Look into) ${nameOf(id)}$`)), id).toBeVisible();
  }
  await shot(page, info, `map-all-${region}`);
});
test('a tap at the end of a drag opens nothing, and the way back to the lead is one tap', async ({ page }) => {
  await withSave(page, { ...WON, map: { cleared: ['home', 'relay1'], scanned: ['home', 'relay1'], uncovered: [], choices: {} } });
  await still(page);
  const from = await spot(page, 'relay2');
  await page.mouse.move(...from);
  await page.mouse.down();
  await page.mouse.move(from[0] - 60, from[1] - 60, { steps: 4 });
  await page.waitForTimeout(120);
  await page.mouse.up();
  await still(page);
  await expect(page.locator('.chosen')).toHaveCount(0);
  await page.evaluate(() => {
    window.honeypot.menu.map.camera.lookAt(-200, 200);
    window.honeypot.menu.map.camera.zoom = 2;
    window.honeypot.menu.map.wake();
  });
  await button(page, 'Go to next lead').click();
  await expect(button(page, 'Fight at Spam Queue')).toBeVisible();
});
test('the map rests when nothing moves, also with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await withSave(page, START);
  await button(page, 'Scan from My server').click();
  await expect(button(page, 'Fight at Old Mail Relay')).toBeVisible();
  await still(page);
  const drawn = await page.evaluate(async () => {
    const { map } = window.honeypot.menu;
    let n = 0;
    for (let i = 0; i < 20; i++) {
      await new Promise((r) => setTimeout(r, 16));
      if (map.drawing) n++;
    }
    return n;
  });
  expect(drawn).toBe(0);
});
test('looks right in every region', async ({ page }, info) => {
  const cleared = ['home', 'relay1', 'sorting', 'relay2', 'lamp', 'relay3', 'cage', 'relay4', 'stray', 'masks', 'relay5'];
  const zones = Object.fromEntries(cleared.filter((id) => id.startsWith('relay')).map((id, i) => [id, { wins: 1, stars: [true, i % 2 === 0, i % 3 === 0] as [boolean, boolean, boolean], dry: 0 }]));
  await withSave(page, { seen: [...MET, 'practice.vesper', 'practice.hasp', 'practice.murmur'], found: ['tine', 'lintel', 'vesper', 'hasp', 'murmur'], zones, map: { cleared, scanned: cleared, uncovered: [], choices: { stray: 'free' } } });
  await still(page);
  await shot(page, info, 'map-region1');
  await button(page, 'A strange echo').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-place=well]')).toBeVisible();
  const more = [...cleared, 'relay6', 'relay7', 'cold1', 'receiver', 'cold2', 'cold3', 'folders', 'cold4', 'breaker', 'cold5', 'cold6'];
  await withSave(page, { map: { cleared: more, scanned: more, uncovered: ['well'], choices: { stray: 'free' } } });
  await still(page);
  await shot(page, info, 'map-region2');
  await expect(page.locator(home)).toContainText('Cold Storage');
  const all = [...LEADS.slice(0, LEADS.indexOf('glass7')), 'stray'];
  await withSave(page, { map: { cleared: ['home', ...all], scanned: ['home', ...all], uncovered: ['well'], choices: { stray: 'free' } } });
  await still(page);
  await expect(page.locator(home)).toContainText('The Glasshouse');
  await expect(page.locator(home)).toContainText('1 thing still hidden here');
  await shot(page, info, 'map-region3');
  await button(page, 'A strange echo').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-place=cutting]')).toBeVisible();
  await expect(page.locator(home)).toContainText('The small program sits at the door');
  await still(page);
  await shot(page, info, 'map-region3-found');
  const four = ['home', ...LEADS.slice(0, LEADS.indexOf('drain8')), 'stray', 'sleeper'];
  await withSave(page, { map: { cleared: four, scanned: four, uncovered: ['well', 'cutting', 'notebook'], choices: { stray: 'free', sleeper: 'wake' } } });
  await still(page);
  await expect(page.locator(home)).toContainText('Undertow');
  await shot(page, info, 'map-region4');
  const five = [...four, 'drain8', ...LEADS.slice(LEADS.indexOf('keep1'), LEADS.indexOf('keep7'))];
  await withSave(page, { map: { cleared: five, scanned: five, uncovered: [], choices: { landing: 'promise' } } });
  await still(page);
  await shot(page, info, 'map-region5');
});
test('a place chosen with the keyboard during a scan does not lock the page', async ({ page }) => {
  await withSave(page, START);
  await button(page, 'Scan from My server').click();
  await page.locator('[data-place=home]').evaluate((b: HTMLElement) => b.click());
  await expect(button(page, 'Fight at Old Mail Relay')).toBeVisible({ timeout: 12_000 });
  await expect(button(page, 'Help')).toBeVisible({ timeout: 12_000 });
});
test('the reminder of where I was is gone after a visit to another page', async ({ page }) => {
  await withSave(page, { ...WON, seen: MET, map: { cleared: ['home', 'relay1'], scanned: ['home', 'relay1'], uncovered: [], choices: {} } });
  await expect(page.getByText(/^You were at/)).toBeVisible();
  await button(page, 'Help').click();
  await button(page, 'Map').click();
  await expect(page.locator('.home')).toBeVisible();
  await expect(page.getByText(/^You were at/)).toHaveCount(0);
});
