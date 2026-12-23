import { expect, test, type Page } from '@playwright/test';
import { openApp, shot, startBattle } from './helpers';

/** The browser of the tests can't make sound. This one only counts what it is asked to do. */
const fakeAudio = (page: Page) => page.addInitScript(() => {
  const heard = { made: 0, started: 0, state: 'none' };
  Object.assign(window, { heard });
  const node = (): unknown => new Proxy({}, { get: (_, key) => (key === 'start' ? () => heard.started++ : key === 'connect' ? (to: unknown) => to : key === 'getChannelData' ? () => new Float32Array(8) : /^(gain|frequency|detune|pan|threshold|knee|ratio)$/.test(String(key)) ? node() : () => undefined), set: () => true });
  class Fake {
    state = 'suspended';
    sampleRate = 8000;
    destination = {};
    from = performance.now();
    constructor() {
      heard.made++;
      return new Proxy(this, { get: (me, key) => (key === 'currentTime' ? (performance.now() - me.from) / 1000 : /^create/.test(String(key)) ? node : Reflect.get(me, key)) });
    }
    async resume() { this.state = heard.state = 'running'; }
    async suspend() { this.state = heard.state = 'suspended'; }
  }
  Object.assign(window, { AudioContext: Fake });
});
const heard = (page: Page) => page.evaluate(() => ({ ...(window as unknown as { heard: { made: number; started: number; state: string } }).heard }));
const pick = (page: Page, group: string, name: string) => page.getByRole('group', { name: group }).getByRole('button', { name }).click();

test('sound waits for the first touch, then the music goes on by itself', async ({ page }) => {
  await fakeAudio(page);
  await openApp(page);
  expect((await heard(page)).made).toBe(0);
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect.poll(async () => (await heard(page)).state).toBe('running');
  const { made, started } = await heard(page);
  expect(made).toBe(1);
  await expect.poll(async () => (await heard(page)).started).toBeGreaterThan(started + 5);
});
test('volumes are chosen in Settings and kept, and Off means off', async ({ page }, info) => {
  await fakeAudio(page);
  await openApp(page);
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(page.getByRole('group', { name: 'Music' }).getByRole('button', { name: 'Normal' })).toHaveAttribute('aria-pressed', 'true');
  await shot(page, info, 'settings-sound');
  await pick(page, 'Music', 'Off');
  expect((await heard(page)).state).toBe('running');
  await pick(page, 'Sound effects', 'Off');
  await expect.poll(async () => (await heard(page)).state).toBe('suspended');
  const { started } = await heard(page);
  await page.getByRole('button', { name: 'Map' }).click();
  await page.waitForTimeout(700);
  expect(await heard(page)).toMatchObject({ started, state: 'suspended' });
  await page.reload();
  await page.getByRole('button', { name: 'Settings' }).click();
  for (const group of ['Music', 'Sound effects']) await expect(page.getByRole('group', { name: group }).getByRole('button', { name: 'Off' })).toHaveAttribute('aria-pressed', 'true');
  expect((await heard(page)).made).toBe(0);
  await pick(page, 'Sound effects', 'Quiet');
  await expect.poll(async () => (await heard(page)).state).toBe('running');
});
test('it is silent while the app is in the background', async ({ page }) => {
  await fakeAudio(page);
  await startBattle(page);
  await page.locator('.pause').click();
  await expect.poll(async () => (await heard(page)).state).toBe('running');
  const hide = (hidden: boolean) => page.evaluate((hidden) => {
    Object.defineProperty(document, 'hidden', { value: hidden, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);
  await hide(true);
  await expect.poll(async () => (await heard(page)).state).toBe('suspended');
  await hide(false);
  await expect.poll(async () => (await heard(page)).state).toBe('running');
});
