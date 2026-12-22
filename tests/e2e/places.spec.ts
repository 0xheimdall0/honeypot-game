import { expect, test, type Page } from '@playwright/test';
import { CIRCUITS, IMAGES, SIGNALS } from '../../src/content/puzzles';
import { afterOf, ENDING, LAST, nameOf, PLACES } from '../../src/content/story';
import { startCircuit, startImage, swap } from '../../src/economy/puzzles';
import { LEADS, MAP } from '../../src/content/map';
import { newGame } from '../../src/economy/agents';
import type { Save } from '../../src/economy/types';
import { save, shot, spot, still, withSave } from './helpers';

const SECRETS = MAP.filter((n) => n.hidden).map((n) => n.id);
/** Everything is open, and these places are the only ones left. */
const only = (...open: string[]) => {
  const cleared = MAP.map((n) => n.id).filter((id) => !open.includes(id) && !SECRETS.includes(id));
  return { map: { cleared, scanned: cleared, uncovered: open.filter((id) => SECRETS.includes(id)), choices: {} } };
};
const enter = async (page: Page, id: string, patch: Partial<Save> = {}) => {
  // The story is over in these saves. Its last page was read, or the map would lead there first.
  await withSave(page, { ...only(id), ...patch, seen: [...(id === LAST ? [] : ['last.page']), ...(patch.seen ?? [])] });
  await still(page);
  await page.getByRole('button', { name: `Look into ${nameOf(id)}` }).click();
  await expect(page.getByRole('heading', { name: nameOf(id), level: 1 })).toBeVisible();
};
/** Everything on the page is inside the screen, and nothing lies over anything else. */
const fits = async (page: Page) => {
  const { width, height } = page.viewportSize()!;
  const boxes = await Promise.all(['.about', '.board', '.foot'].map(async (s) => (await page.locator(s).boundingBox())!));
  for (const b of boxes) expect(b.x >= 0 && b.x + b.width <= width && b.y + b.height <= height).toBe(true);
  expect(boxes[0]!.y + boxes[0]!.height).toBeLessThanOrEqual(boxes[1]!.y + 1);
  expect(boxes[1]!.y + boxes[1]!.height).toBeLessThanOrEqual(boxes[2]!.y + 1);
  const board = (await page.locator('.board > *').boundingBox())!;
  expect(board.y >= boxes[1]!.y - 1 && board.y + board.height <= boxes[1]!.y + boxes[1]!.height + 1, 'the board itself').toBe(true);
};
const center = async (page: Page, selector: string): Promise<[number, number]> => {
  const b = (await page.locator(selector).boundingBox())!;
  return [b.x + b.width / 2, b.y + b.height / 2];
};
const hold = async (page: Page, to: number) => {
  // Pulls the band until the needle is on it, then waits.
  for (let i = 0; i < 12; i++) {
    const at = Number(await page.locator('.number').innerText());
    if (Math.abs(at - to) < 0.15) return;
    const [x, y] = await center(page, '.dial-band');
    const dx = Math.max(-150, Math.min(150, (at - to) * 17));
    await page.mouse.move(x - dx / 2, y);
    await page.mouse.down();
    await page.mouse.move(x + dx / 2, y, { steps: 3 });
    await page.mouse.up();
  }
  throw new Error(`could not reach ${to}`);
};

for (const id of Object.keys(IMAGES)) {
  test(`a picture can be put together: ${id}`, async ({ page }, info) => {
    await enter(page, id);
    await fits(page);
    await shot(page, info, `${id}-start`);
    let tiles = startImage(id);
    for (let n = 0; tiles.some((t, i) => t !== i); n++) {
      const to = tiles.findIndex((t, i) => t !== i);
      const from = tiles.indexOf(to);
      const [a, b] = [await center(page, `[data-tile="${from}"]`), await center(page, `[data-tile="${to}"]`)];
      if (n % 2) {
        await page.mouse.click(...a);
        await page.mouse.click(...b);
      } else {
        await page.mouse.move(...a);
        await page.mouse.down();
        await page.mouse.move(...b, { steps: 3 });
        await page.mouse.up();
      }
      tiles = swap(tiles, from, to);
      if (n === 4) await shot(page, info, `${id}-half`);
    }
    await expect(page.getByText(afterOf(id, undefined))).toBeVisible();
    expect((await save(page)).map.cleared).toContain(id);
    await page.waitForTimeout(500);
    await fits(page);
    await shot(page, info, `${id}-done`);
    const agent = MAP.find((n) => n.id === id)!.agent;
    if (agent) return expect((await save(page)).found).toContain(agent);
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page.locator('.home')).toBeVisible();
  });
}
for (const [id, { rows }] of Object.entries(CIRCUITS)) {
  test(`a circuit can be joined again: ${id}`, async ({ page }, info) => {
    await enter(page, id, { found: ['tine', 'lintel', 'vesper', 'murmur'], squad: ['tine', 'lintel'], seen: [] });
    await fits(page);
    await shot(page, info, `${id}-start`);
    const pieces = page.locator('.circuit button');
    const all = rows.join('');
    for (const [i, turns] of startCircuit(id).entries()) {
      // A straight piece looks the same after two turns.
      const need = '─│'.includes([...all][i]!) ? turns % 2 : (4 - turns) % 4;
      for (let n = 0; n < need && !(await page.locator('.done').count()); n++) await pieces.nth(i).click();
    }
    await expect(page.getByText(afterOf(id, undefined))).toBeVisible();
    await page.waitForTimeout(500);
    await fits(page);
    await shot(page, info, `${id}-done`);
  });
}
for (const [option, other] of [['close', 'leave'], ['leave', 'close']] as const) test(`the last decision, the last page, and what stays open: ${option}`, async ({ page }, info) => {
  await enter(page, LAST, { map: { ...only(LAST).map, choices: { landing: 'promise' } }, seen: ['levels', 'ranks', 'modules', 'chips'].map((x) => `system.${x}`).concat(['replay', 'track', 'threat', 'away', 'intercept', 'endless'].map((x) => `open.${x}`)) });
  await fits(page);
  await shot(page, info, `last-${option}`);
  await page.getByRole('button', { name: PLACES[LAST]!.answers![option]! }).click();
  await expect(page.getByText(afterOf(LAST, option))).toBeVisible();
  if (option === 'close') {
    // Closed before Continue: the map leads straight to the last page.
    await page.evaluate(() => window.honeypot.store.flush());
    await page.reload();
    await expect(page.locator('.home .main button')).toHaveText('Read the last page');
    await page.locator('.home .main button').click();
  } else await page.getByRole('button', { name: 'Continue' }).click();
  await page.locator('.ending').click({ position: { x: 100, y: 100 } });
  for (const text of [...ENDING[option]!.lines, ENDING[option]!.word]) await expect(page.getByText(text, { exact: true })).toBeInViewport({ ratio: 1 });
  await expect(page.getByText(ENDING[other]!.lines[0]!)).toHaveCount(0);
  await shot(page, info, `ending-${option}`);
  const foot = (await page.locator('.foot').boundingBox())!;
  const word = (await page.locator('.word').boundingBox())!;
  expect(word.y + word.height).toBeLessThanOrEqual(foot.y);
  await page.getByRole('button', { name: 'Back to the map' }).click();
  await still(page);
  await expect(page.locator('.home')).toContainText('120 stars and 6 hidden places still to find');
  await expect(page.locator('.home .main button')).toHaveText('Endless');
  await shot(page, info, `after-${option}`);
  // It can be read again, also after the app was closed, and the answer stays.
  await page.evaluate(() => window.honeypot.store.flush());
  await page.reload();
  await page.getByRole('button', { name: 'Read the last page' }).click();
  await expect(page.getByText(ENDING[option]!.lines[0]!)).toBeVisible();
  expect((await save(page)).map.choices[LAST]).toBe(option);
});
test('the last page can be read even when the answer is missing in the save', async ({ page }) => {
  await withSave(page, only());
  await page.getByRole('button', { name: 'Read the last page' }).click();
  await expect(page.getByText(ENDING['close']!.word, { exact: true })).toBeVisible();
});
test('a signal is caught by pulling and holding, and Vesper comes along', async ({ page }, info) => {
  const start = newGame(1);
  await withSave(page, { found: start.found, squad: start.squad, map: { cleared: ['home', 'relay1', 'relay2'], scanned: ['home', 'relay1', 'relay2'], uncovered: [], choices: {} } });
  await still(page);
  await page.getByRole('button', { name: `Look into ${nameOf('lamp')}` }).click();
  await fits(page);
  for (const [i, at] of SIGNALS['lamp']!.stations.entries()) {
    await hold(page, at - (i ? 0 : 2));
    if (!i) await shot(page, info, 'signal-near');
    if (!i) await hold(page, at);
    if (i < 2) await expect(page.locator('.caught .on')).toHaveCount(i + 1, { timeout: 4000 });
  }
  await expect(page.getByText(afterOf('lamp', undefined))).toBeVisible();
  const s = await save(page);
  expect([s.found.includes('vesper'), s.squad.includes('vesper')]).toEqual([true, true]);
  await shot(page, info, 'signal-done');
});
for (const [from, to] of [['receiver', 'six'], ['pump', 'notebook']] as const) test(`the ${from} can be visited again, and has more to say`, async ({ page }, info) => {
  // The map opens where the story goes on, so it ends right there.
  const cleared = ['home', ...LEADS.slice(0, LEADS.indexOf(from === 'pump' ? 'drain4' : 'cold2')), from];
  await withSave(page, { map: { cleared, scanned: cleared, uncovered: [], choices: {} } });
  await still(page);
  await expect(async () => {
    const [x, y] = await spot(page, from);
    if (y < 150 || y > 480) {
      await page.mouse.move(190, 300);
      await page.mouse.down();
      await page.mouse.move(190, 300 + Math.max(-140, Math.min(140, 300 - y)), { steps: 3 });
      await page.waitForTimeout(100);
      await page.mouse.up();
      await still(page);
      throw new Error('not in view yet');
    }
    await page.mouse.click(x, y);
    await expect(page.getByRole('button', { name: `Look into ${nameOf(from)}` })).toBeVisible({ timeout: 500 });
  }).toPass({ timeout: 12000 });
  await page.getByRole('button', { name: `Look into ${nameOf(from)}` }).click();
  await hold(page, 61.4);
  await expect(page.getByText('A voice, between the stations.')).toBeVisible({ timeout: 4000 });
  expect((await save(page)).map.uncovered).toContain(to);
  await shot(page, info, `voice-${from}`);
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('button', { name: `Look into ${nameOf(to)}` })).toBeVisible();
});
for (const id of ['stray', 'six', 'sleeper', 'frost', 'station', 'landing', 'pump']) test(`a place fits the screen: ${id}`, async ({ page }, info) => {
  await enter(page, id);
  await fits(page);
  await shot(page, info, `figure-${id}`);
  await page.getByRole('button', { name: 'Map', exact: true }).click();
  await expect(page.locator('.home')).toBeVisible();
});
test('a decision is kept, and says what came of it', async ({ page }, info) => {
  await enter(page, 'masks', { found: ['tine', 'lintel', 'vesper', 'hasp'], squad: ['tine', 'lintel'] });
  await shot(page, info, 'choice');
  await page.getByRole('button', { name: 'Wait until one laughs' }).click();
  await expect(page.getByText(afterOf('masks', 'wait'))).toBeVisible();
  await shot(page, info, 'choice-done');
  const s = await save(page);
  expect([s.map.choices['masks'], s.found.includes('murmur')]).toEqual(['wait', true]);
  // Closed right here: nothing is lost.
  await page.reload();
  expect((await save(page)).map.cleared).toContain('masks');
});
test('the voice may be found between the two stations', async ({ page }) => {
  await enter(page, 'receiver');
  await hold(page, 48.7);
  await expect(page.locator('.caught .on')).toHaveCount(1, { timeout: 4000 });
  await hold(page, 61.4);
  await expect(page.getByText('A voice, between the stations.')).toBeVisible({ timeout: 4000 });
  await hold(page, 73.9);
  await expect(page.getByText(afterOf('receiver', undefined))).toBeVisible({ timeout: 4000 });
  await page.waitForTimeout(300);
  await expect(page.getByText(/Cycles, 45 Scrap/)).toBeVisible();
  const button = await page.getByRole('button', { name: 'Continue' }).elementHandle();
  await page.waitForTimeout(200);
  expect(await button!.evaluate((b) => b.isConnected)).toBe(true); // not built again and again
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.locator('.home')).toBeVisible();
});
test('a second finger changes nothing in a picture or on the band', async ({ page }) => {
  const send = (selector: string, type: string, id: number, x: number, y: number) => page.evaluate(([selector, type, id, x, y]) => {
    const target = document.querySelector<HTMLElement>(selector)!;
    target.setPointerCapture = () => undefined;
    target.dispatchEvent(new PointerEvent(type, { pointerId: id, clientX: x, clientY: y, bubbles: true }));
  }, [selector, type, id, x, y] as const);
  await enter(page, 'sorting');
  const shows = () => page.locator('[data-tile]').evaluateAll((all) => all.map((t) => (t as HTMLElement).dataset['shows']));
  const before = await shows();
  const [a, b] = [await center(page, '[data-tile="0"]'), await center(page, '[data-tile="5"]')];
  await send('.picture', 'pointerdown', 1, ...a);
  await send('.picture', 'pointerdown', 2, ...b);
  await send('.picture', 'pointerup', 2, ...b);
  expect(await shows()).toEqual(before);
  await page.getByRole('button', { name: 'Map', exact: true }).click();
  await enter(page, 'receiver');
  const [x, y] = await center(page, '.dial-band');
  await send('.dial-band', 'pointerdown', 1, x, y);
  await send('.dial-band', 'pointerdown', 2, x + 100, y);
  await send('.dial-band', 'pointermove', 2, x - 100, y);
  await expect(page.locator('.number')).toHaveText('43.0');
  await send('.dial-band', 'pointermove', 1, x - 17, y);
  await expect(page.locator('.number')).toHaveText('44.0');
});
