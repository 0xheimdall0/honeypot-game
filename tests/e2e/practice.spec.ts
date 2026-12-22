import { expect, test, type Page } from '@playwright/test';
import type { AgentId } from '../../src/sim/types';
import { deploy, dial, drag, home, openApp, save, shot, startBattle } from './helpers';

/** Does what the lesson asks, with the finger. */
async function obey(page: Page): Promise<void> {
  await page.waitForFunction(() => window.honeypot.lesson?.waiting);
  const { agent, order, to } = await page.evaluate(() => {
    const { lesson, field } = window.honeypot;
    const { agent, order, at } = lesson!.step.ask!;
    return { agent, order, to: field.toScreen(...at) };
  });
  const from = await dial(page, agent);
  if (order === 'deploy') return drag(page, from, to);
  // Abilities start aimed at something useful. Tapping the button, then the target, always works.
  await page.mouse.click(...from);
  await page.mouse.click(...to);
}
/** Plays on until the lesson asks for something, or ends. */
const hurry = (page: Page) => page.evaluate(() => {
  const { lesson, loop } = window.honeypot;
  loop.setPaused(false);
  while (!lesson!.waiting && !lesson!.done) {
    loop.advance(34);
    lesson!.update();
  }
});
const NAMES: [AgentId, string][] = [['tine', 'Tine'], ['lintel', 'Lintel'], ['vesper', 'Vesper'], ['murmur', 'Murmur'], ['hasp', 'Hasp']];

test('someone who has all five meets them one after the other', async ({ page }, info) => {
  test.setTimeout(90_000);
  await openApp(page, false);
  await page.evaluate(() => {
    window.honeypot.store.act((s) => ({ ok: true, save: { ...s, found: ['tine', 'lintel', 'vesper', 'hasp', 'murmur'] } }));
    window.honeypot.menu.refresh();
  });
  await page.getByRole('button', { name: 'Meet Tine' }).click();
  for (const [i, [id, name]] of NAMES.entries()) {
    await page.waitForFunction((id) => window.honeypot.lesson?.state.def.agents[0] === id, id);
    if (id === 'tine') {
      await page.waitForTimeout(400);
      await shot(page, info, 'practice');
    }
    await obey(page);
    await page.waitForFunction(() => window.honeypot.lesson!.state.agents.length > 0);
    await hurry(page);
    await page.waitForTimeout(100);
    if (id === 'vesper' || id === 'lintel') await shot(page, info, `practice-${id}`);
    await obey(page);
    await hurry(page);
    await expect(page.locator('.lesson h1')).toHaveText(name, { timeout: 15_000 });
    if (id === 'tine') await shot(page, info, 'lesson');
    const next = NAMES[i + 1];
    await page.getByRole('button', { name: next ? `Meet ${next[1]}` : 'Done' }).click();
  }
  await expect(page.getByRole('button', { name: 'Scan from My server' })).toBeVisible();
  const s = await save(page);
  expect([s.cycles, s.modules.length, s.battle]).toEqual([0, 0, null]);
});
test('a wrong order is explained and costs nothing', async ({ page }) => {
  await openApp(page, false);
  await page.getByRole('button', { name: 'Meet Tine' }).click();
  const at = await page.evaluate(() => window.honeypot.field.toScreen(280, 215));
  await drag(page, await dial(page, 'tine'), at);
  await expect(page.getByText('Drop Tine on the pulsing socket.')).toBeVisible();
  await expect(page.getByText(/^This is Tine/)).toBeVisible({ timeout: 4000 });
  await obey(page);
});
test('skipping, and practicing again, leaves a stored battle alone', async ({ page }) => {
  await startBattle(page);
  await deploy(page, 'tine', 'c');
  await page.evaluate(() => window.honeypot.menu.go(window.honeypot.home));
  const before = (await save(page)).battle;
  expect(before).toBeTruthy();
  await page.evaluate(() => window.honeypot.menu.practice('hasp'));
  await obey(page);
  await page.getByRole('button', { name: 'Skip' }).click();
  await expect(page.locator(home)).toBeVisible();
  expect((await save(page)).battle).toEqual(before);
  await page.reload();
  await expect(page.getByRole('button', { name: /^Resume/ })).toBeVisible();
});
test('holding a button in battle tells what the agent does, and letting go does nothing', async ({ page }, info) => {
  await startBattle(page);
  await page.mouse.move(...(await dial(page, 'vesper')));
  await page.mouse.down();
  await expect(page.getByText('Vesper, Ghost')).toBeVisible();
  await shot(page, info, 'info');
  await page.mouse.up();
  await expect(page.getByText('Vesper, Ghost')).toBeHidden();
  expect(await page.evaluate(() => window.honeypot.input.pointing)).toBe(null);
  await deploy(page, 'vesper', 'f');
});
test('a practice offers no overclock, which could end it too early', async ({ page }) => {
  await openApp(page);
  await page.evaluate(() => window.honeypot.menu.practice('hasp'));
  await obey(page);
  await page.waitForFunction(() => window.honeypot.state.agents.length > 1);
  await page.evaluate(() => (window.honeypot.input.selected = 'tine'));
  await page.waitForTimeout(150);
  await expect(page.locator('.boost')).toBeHidden();
  await page.evaluate(() => document.querySelector<HTMLElement>('.boost')!.click());
  await page.waitForTimeout(150);
  expect(await page.evaluate(() => window.honeypot.state.agents.map((a) => a.overclock))).not.toContain(1);
});
