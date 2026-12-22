import { expect, test, type Page } from '@playwright/test';
import { AGENT_IDS } from '../../src/economy/agents';
import { LEADS } from '../../src/content/map';
import { FAR, module, save, shot, withSave } from './helpers';

const ALL = { ...FAR, found: [...AGENT_IDS], seen: ['system.levels', 'system.ranks', 'system.modules', 'open.replay', 'open.track', 'open.threat', 'open.away', 'open.intercept', ...AGENT_IDS.map((a) => `practice.${a}`)], cycles: 900, scrap: 40, modules: [module(1, 0), module(2, 1)] };
/** Every button is large enough for a finger, inside the screen, and none covers another. */
async function fits(page: Page, buttons: string): Promise<void> {
  const boxes = await page.locator(buttons).evaluateAll((all) => all.map((b) => b.getBoundingClientRect()).map((r) => [r.x, r.y, r.right, r.bottom] as const));
  const { width } = page.viewportSize()!;
  for (const [i, [x, y, r, b]] of boxes.entries()) {
    expect(r - x >= 44 && b - y >= 44 && x >= 0 && r <= width, `${buttons} ${i}: ${[x, y, r, b]}`).toBe(true);
    for (const [ox, oy, or, ob] of boxes.slice(i + 1)) expect(x < or - 0.5 && ox < r - 0.5 && y < ob - 0.5 && oy < b - 0.5).toBe(false);
  }
}

test('with every agent, a battle asks place by place', async ({ page }, info) => {
  await withSave(page, ALL);
  await page.getByRole('button', { name: 'Fight at' }).click();
  await expect(page.locator('.squad button')).toHaveCount(5);
  await fits(page, '.squad button');
  await shot(page, info, 'many-brief');
  await page.locator('.squad').getByRole('button', { name: 'Murmur' }).click();
  await expect(page.getByRole('heading', { name: 'Who goes?' })).toBeVisible();
  await expect(page.locator('.family button')).toHaveCount(AGENT_IDS.length);
  await fits(page, '.family button');
  await shot(page, info, 'many-roster');
  await page.locator('[data-agent=rime]').click();
  expect((await save(page)).squad).toEqual(['lintel', 'tine', 'rime', 'hasp', 'vesper']);
  // Someone from another place trades places. Nobody is there twice.
  await page.locator('.squad').getByRole('button', { name: 'Lintel' }).click();
  await page.locator('[data-agent=vesper]').click();
  expect((await save(page)).squad).toEqual(['vesper', 'tine', 'rime', 'hasp', 'lintel']);
  await page.locator('.squad').getByRole('button', { name: 'Hasp' }).click();
  await page.getByRole('button', { name: 'Leave this place empty' }).click();
  expect((await save(page)).squad).toEqual(['vesper', 'tine', 'rime', 'lintel']);
  await page.getByRole('button', { name: 'Free' }).click();
  await expect(page.getByRole('button', { name: 'Leave this place empty' })).toHaveCount(0);
  await page.locator('[data-agent=moth]').click();
  expect((await save(page)).squad).toEqual(['vesper', 'tine', 'rime', 'lintel', 'moth']);
});
test('any free place can be filled first', async ({ page }) => {
  await withSave(page, { ...ALL, squad: ['lintel', 'tine'] });
  await page.getByRole('button', { name: 'Fight at' }).click();
  await page.locator('.squad button').last().click();
  await page.locator('[data-agent=moth]').click();
  expect((await save(page)).squad).toEqual(['lintel', 'tine', 'moth']);
  await expect(page.getByText('Your squad: 3 of 5')).toBeVisible();
  await page.locator('.back').click();
  await expect(page.getByRole('button', { name: 'Agents' })).toBeVisible();
});
test('from an agent to any other, and back', async ({ page }, info) => {
  await withSave(page, ALL);
  await page.getByRole('button', { name: 'Agents' }).click();
  await expect(page.locator('.squad button')).toHaveCount(6);
  await fits(page, '.squad button');
  await shot(page, info, 'many-agent');
  await page.getByRole('button', { name: 'All agents' }).click();
  await shot(page, info, 'many-all');
  await page.locator('[data-agent=cinder]').click();
  await expect(page.getByRole('heading', { name: 'Cinder' })).toBeVisible();
  await shot(page, info, 'many-cinder');
  await page.getByRole('button', { name: 'All agents' }).click();
  await page.getByRole('button', { name: 'Cinder', exact: true }).first().click();
  await expect(page.getByRole('heading', { name: 'Cinder' })).toBeVisible();
});
test('Signals, Help and Endless stay calm with every agent', async ({ page }, info) => {
  await withSave(page, { ...ALL, signals: 12, squad: ['lintel', 'tine', 'sleet'], seen: [...ALL.seen, 'open.endless', 'met.rootkit'], map: { cleared: [...LEADS], scanned: [...LEADS], uncovered: [], choices: {} }, variants: { owned: ['kiln', 'beacon', 'rake'], worn: { cinder: 'kiln' }, dry: 2 } });
  await page.getByRole('button', { name: 'Signals' }).click();
  await expect(page.locator('ul.sides button')).toHaveCount(2 * AGENT_IDS.length);
  await fits(page, 'ul.sides button');
  await shot(page, info, 'many-signals');
  await page.locator('.back').click();
  await page.getByRole('button', { name: 'Help', exact: true }).click();
  await shot(page, info, 'many-help');
  await page.locator('.back').click();
  await page.getByRole('button', { name: 'Endless' }).click();
  await expect(page.getByText(/only a Ghost can find them/)).toBeVisible();
  await shot(page, info, 'many-endless');
});
test('a module can be tried on by anyone', async ({ page }) => {
  await withSave(page, ALL);
  await page.getByRole('button', { name: 'Modules', exact: true }).click();
  await page.locator('.plug').first().click();
  await page.getByRole('button', { name: 'All agents' }).click();
  await page.locator('[data-agent=sleet]').click();
  await page.getByRole('button', { name: /^Put on Sleet/ }).click();
  expect((await save(page)).agents.sleet.modules.filter(Boolean)).toHaveLength(1);
});
