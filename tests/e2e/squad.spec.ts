import { expect, test } from '@playwright/test';
import { ZONES } from '../../src/content/zones';
import { nameOf } from '../../src/content/story';
import { FAR, node, save, shot, withSave } from './helpers';

test('chooses who goes, never more than there is room for', async ({ page }, info) => {
  await withSave(page, {});
  await page.getByRole('button', { name: 'Fight at Old Mail Relay' }).click();
  await expect(page.getByText('Your squad: 2 of 3')).toBeVisible();
  const team = page.locator('.squad');
  await team.getByRole('button', { name: /Vesper/ }).click();
  await expect(page.getByText('Your squad: 3 of 3')).toBeVisible();
  await team.getByRole('button', { name: /Murmur/ }).click();
  await expect(page.getByRole('status')).toHaveText(/The squad is full/);
  await team.getByRole('button', { name: /Tine/ }).click();
  await team.getByRole('button', { name: /Murmur/ }).click();
  expect((await save(page)).squad).toEqual(['lintel', 'vesper', 'murmur']);
  await shot(page, info, 'squad');
  await page.getByRole('button', { name: 'Take the suggested squad' }).click();
  await expect(page.getByRole('button', { name: 'Take the suggested squad' })).toHaveCount(0);
  expect((await save(page)).squad).toContain('tine');
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.locator('.dial')).toHaveCount(3);
});
test('every network fits between the top line and the buttons', async ({ page }, info) => {
  await withSave(page, FAR);
  for (const zone of ZONES.filter((z, i) => ZONES.findIndex((o) => o.network === z.network) === i)) {
    await page.evaluate((id) => window.honeypot.menu.fight(id), zone.id);
    await expect.poll(() => page.evaluate(() => window.honeypot.state?.def.network.id)).toBe(zone.network.id);
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    const head = (await page.locator('.hud header').boundingBox())!;
    const row = (await page.locator('.dial').first().boundingBox())!;
    const { width } = page.viewportSize()!;
    for (const n of zone.network.nodes) {
      const [x, y] = await node(page, n.id);
      expect(x >= 0 && x <= width && y >= head.y + head.height && y <= row.y - 10, `${zone.network.id} ${n.id} ${x} ${y}`).toBe(true);
      if (n.kind === 'socket') expect(x >= 22 && x <= width - 22 && y - 22 >= head.y + head.height, `${zone.network.id} ${n.id}`).toBe(true);
    }
    await shot(page, info, `net-${zone.network.id}`);
    await page.evaluate(() => window.honeypot.store.act((s) => ({ ok: true, save: { ...s, battle: null } })));
  }
});
test('the last battle of the region, with everything on the field', async ({ page }, info) => {
  await withSave(page, FAR);
  await expect(page.getByText(nameOf('cold9')).first()).toBeVisible();
  await page.evaluate(() => window.honeypot.menu.fight('cold9'));
  await expect.poll(() => page.evaluate(() => window.honeypot.state?.def.waves.length)).toBe(6);
  await page.evaluate(() => {
    const { state: s, loop } = window.honeypot;
    s.bandwidth = 900;
    s.wave = 5;
    s.waveStart = s.tick;
    s.spawned = s.def.waves[5]!.map(() => 0);
    for (const [agent, node] of [['tine', 'd'], ['lintel', 'g'], ['hasp', 'c'], ['murmur', 'e'], ['vesper', 'f']] as const) loop.queue({ type: 'deploy', agent, node });
    for (let i = 0; i < 200; i++) loop.advance(100);
  });
  await page.waitForTimeout(200);
  expect(await page.evaluate(() => window.honeypot.state.enemies.some((e) => e.kind === 'collector'))).toBe(true);
  await shot(page, info, 'boss');
});
