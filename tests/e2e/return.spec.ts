import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Save } from '../../src/economy/types';
import { save, shot, withSave } from './helpers';

const text = readFileSync(new URL('../unit/fixtures/save-0.3.1.txt', import.meta.url), 'utf8');
const OLD = { ...(JSON.parse(text.slice(text.indexOf('{'))) as Save), battle: null };
const NEW = { signals: 18, replays: 6, track: null, version: 3 };
const TOLD = [...OLD.seen, 'open.replay', 'open.track', 'open.threat', 'open.away', 'open.intercept'];
const THREE = { ...OLD.zones, relay6: { wins: 2, stars: [true, true, true] as [boolean, boolean, boolean], dry: 2 } };

test('something new is told once, and one at a time', async ({ page }, info) => {
  await withSave(page, { ...OLD, ...NEW });
  await expect(page.getByText(/^You have 3 stars somewhere/)).toBeVisible();
  await shot(page, info, 'news');
  await page.evaluate(() => window.honeypot.menu.fight('relay1'));
  await page.waitForFunction(() => 'state' in window.honeypot);
  expect((await save(page)).seen).toContain('open.replay');
});
test('Replay gives the loot at once, and a threat level is one tap away', async ({ page }, info) => {
  await withSave(page, { ...OLD, ...NEW, seen: TOLD, zones: THREE });
  await page.locator('[data-place=relay6]').evaluate((b: HTMLElement) => b.click());
  await page.getByRole('button', { name: 'Fight at' }).first().click();
  await shot(page, info, 'brief-levels');
  await page.getByRole('button', { name: 'Replay for its loot (6 left)' }).click();
  await expect(page.getByRole('heading', { name: 'Replayed' })).toBeVisible();
  await page.waitForTimeout(900);
  await shot(page, info, 'replayed');
  await page.getByRole('button', { name: 'Replay again (5 left)' }).click();
  const s = await save(page);
  expect([s.replays, s.zones['relay6']!.wins, s.signals]).toEqual([4, 4, 18]);
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.getByRole('button', { name: 'Level 2' }).click();
  await expect(page.getByRole('button', { name: 'Level 2' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText(/^Recommended power 267/)).toBeVisible();
  await expect(page.getByRole('button', { name: /^Replay/ })).toHaveCount(0);
  await page.getByRole('button', { name: 'Start' }).click();
  await page.waitForFunction(() => 'state' in window.honeypot);
  expect((await save(page)).battle!.zone).toBe('relay6#2');
});
test('a pinned rank is marked on the map, with the best place one tap away', async ({ page }, info) => {
  await withSave(page, { ...OLD, ...NEW, seen: TOLD, fragments: { ...OLD.fragments, hunter: 1 } });
  await page.getByRole('button', { name: 'Agents' }).click();
  await page.getByRole('button', { name: 'Tine', exact: true }).click();
  await page.getByRole('button', { name: /^Track this/ }).click();
  await expect(page.getByRole('status')).toHaveText('The map marks where to get it.');
  await shot(page, info, 'track-agent');
  await page.locator('.back').click();
  await expect(page.locator('.spot.wanted').first()).toBeAttached();
  await page.waitForTimeout(400);
  await shot(page, info, 'track-map');
  await page.getByRole('button', { name: /^Tine needs/ }).click();
  await expect(page.getByRole('button', { name: 'Start' })).toBeVisible();
});
