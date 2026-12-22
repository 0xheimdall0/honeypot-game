import { expect, test } from '@playwright/test';
import { VARIANT_IDS, VARIANTS } from '../../src/content/variants';
import type { AgentId, VariantId } from '../../src/sim/types';
import { dial, drag, save, shot, startBattle, withSave } from './helpers';

const CLEARED = ['home', 'relay1', 'relay2', 'lamp', 'relay3', 'cage', 'relay4', 'masks', 'relay5', 'relay6', 'relay7', 'cold1', 'cold2'];
const LATE = { map: { cleared: CLEARED, scanned: CLEARED, uncovered: [], choices: {} }, seen: ['open.replay', 'open.track', 'open.threat', 'open.away', 'system.levels', 'system.modules'], zones: { relay1: { wins: 1, stars: [true, false, false] as [boolean, boolean, boolean], dry: 0 } } };

test('intercepting: the odds, the find, and playing as it', async ({ page }, info) => {
  await withSave(page, { ...LATE, signals: 23, variants: { owned: [], worn: {}, dry: 9 } });
  await expect(page.getByText(/^Strange signals/)).toBeVisible();
  await page.getByRole('button', { name: 'Signals' }).click();
  await expect(page.getByText('For certain on the next one')).toBeVisible();
  await shot(page, info, 'intercept');
  await page.getByRole('button', { name: 'Intercept for 10 Signals' }).click();
  await page.waitForTimeout(700);
  await shot(page, info, 'intercept-torn');
  const s = await save(page);
  const got = s.variants.owned[0]!;
  expect([s.signals, s.variants.owned.length]).toEqual([13, 1]);
  const { name, agent } = VARIANTS[got];
  await expect(page.getByRole('heading', { name })).toBeVisible();
  await page.locator('.torn').click(); // skips the rest
  await expect(page.getByRole('button', { name: 'Intercept again (13 Signals)' })).toBeVisible();
  await page.waitForTimeout(100);
  await shot(page, info, 'intercept-found');
  await page.getByRole('button', { name: `Play as ${name}` }).click();
  await expect(page.locator('.name .family')).toContainText(`as ${name}`);
  await shot(page, info, 'intercept-agent');
  expect((await save(page)).variants.worn[agent]).toBe(got);
  await page.getByRole('button', { name: 'About' }).click();
  await shot(page, info, 'intercept-about');
  await page.locator('.sides button').first().click();
  expect((await save(page)).variants.worn).toEqual({});
});
test('leaving in the middle of the show loses nothing, and pays once', async ({ page }) => {
  await withSave(page, { ...LATE, signals: 10, variants: { owned: [], worn: {}, dry: 9 } });
  await page.getByRole('button', { name: 'Signals' }).click();
  await page.getByRole('button', { name: 'Intercept for 10 Signals' }).click();
  const before = await save(page);
  await page.waitForTimeout(150);
  await page.reload();
  await expect(page.locator('.home')).toBeVisible();
  const after = await save(page);
  expect([after.signals, after.variants]).toEqual([0, before.variants]);
  await page.getByRole('button', { name: 'Signals' }).click();
  await expect(page.getByText(/^10 more Signals to go/)).toBeVisible();
});
test('all ten sides look different, also small', async ({ page }, info) => {
  await withSave(page, { ...LATE, signals: 40, variants: { owned: [...VARIANT_IDS], worn: { tine: 'rake', lintel: 'recoil', vesper: 'vigil', murmur: 'static', hasp: 'skeleton' }, dry: 0 } });
  await page.getByRole('button', { name: 'Signals' }).click();
  await expect(page.getByRole('button', { name: 'Epic module for 10 Signals' })).toBeVisible();
  await shot(page, info, 'intercept-all');
  await page.locator('.back').click();
  await page.getByRole('button', { name: 'Agents' }).click();
  await shot(page, info, 'intercept-worn');
});
test('every variant can be aimed and used in a battle', async ({ page }, info) => {
  test.setTimeout(60_000);
  await startBattle(page);
  for (const v of VARIANT_IDS) {
    const { agent } = VARIANTS[v];
    await page.evaluate(([agent, v]) => {
      const { state } = window.honeypot;
      state.agents = [];
      state.enemies = [];
      state.bandwidth = 900;
      state.waveStart = state.tick - 150; // the first worms are here soon
      state.spawned = state.spawned.map(() => 0);
      state.def.loadouts = { [agent]: { damage: 1, hp: 1, range: 1, recharge: 1, shield: 1, refund: 0, level: 1, rank: 1, chip: null, set: null, variant: v } };
    }, [agent, v] as [AgentId, VariantId]);
    const at = (x: number, y: number) => page.evaluate(([x, y]) => window.honeypot.field.toScreen(x!, y!), [x, y]);
    const c = await page.evaluate(() => { const n = window.honeypot.state.def.network.nodes.find((n) => n.id === 'c')!; return [n.x, n.y]; });
    await drag(page, await dial(page, agent), await at(c[0]!, c[1]!));
    await page.waitForFunction(() => window.honeypot.state.agents.length === 1 && window.honeypot.state.enemies.length > 0);
    if (v === 'skeleton') await page.evaluate(() => Object.assign(window.honeypot.state.agents[0]!, { lockedBy: 0 }));
    const e = agent === 'murmur' ? c : await page.evaluate(() => { const e = window.honeypot.state.enemies[0]!; return [e.x, e.y]; });
    await drag(page, await dial(page, agent), await at(e[0]!, e[1]!), false);
    await page.waitForTimeout(60);
    if (['rake', 'needle', 'static'].includes(v)) await shot(page, info, `aim-${v}`);
    await page.mouse.up();
    // Nobody is locked or down, so there is nothing to release.
    await expect.poll(() => page.evaluate(() => window.honeypot.state.agents[0]!.abilityReadyAt > 0), { message: v }).toBe(v !== 'skeleton');
  }
});
