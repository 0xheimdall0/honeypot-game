import { expect, test } from '@playwright/test';
import { ZONES } from '../../src/content/zones';
import { LEADS } from '../../src/content/map';
import { nameOf } from '../../src/content/story';
import { AGENT_IDS } from '../../src/economy/agents';
import type { AgentId } from '../../src/sim/types';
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
test('six agents, and Rootkits that only a Ghost can find', async ({ page }, info) => {
  const squad: AgentId[] = ['tine', 'lintel', 'hasp', 'sleet', 'cinder', 'vesper'];
  const cleared = LEADS.slice(0, LEADS.indexOf('glass8'));
  await withSave(page, { found: [...AGENT_IDS], squad, seen: AGENT_IDS.map((a) => `practice.${a}`), map: { cleared, scanned: cleared, uncovered: [], choices: {} } });
  await page.evaluate(() => window.honeypot.menu.fight('glass8'));
  await page.waitForFunction(() => window.honeypot.state?.def.agents.length === 6);
  const boxes = await page.locator('.dial').evaluateAll((all) => all.map((b) => b.getBoundingClientRect()).map((r) => [r.left, r.right, r.width, r.height] as const));
  expect(boxes).toHaveLength(6);
  for (const [i, [left, right, w, h]] of boxes.entries()) {
    expect(w >= 44 && h >= 44 && left >= 0 && right <= page.viewportSize()!.width, `${i}: ${[left, right, w, h]}`).toBe(true);
    if (i) expect(left).toBeGreaterThanOrEqual(boxes[i - 1]![1] - 0.5);
  }
  await shot(page, info, 'six-start');
  const words = () => page.locator('.dial .label').evaluateAll((all) => all.filter((b) => b.textContent).map((b) => b.getBoundingClientRect()).map((r) => [r.left, r.right] as const));
  const apart = async () => {
    const at = await words();
    expect(at.length).toBeGreaterThanOrEqual(6);
    for (const [i, [left]] of at.entries()) if (i) expect(left).toBeGreaterThan(at[i - 1]![1] + 3);
  };
  await apart();
  await page.evaluate(() => {
    const { state: s, loop } = window.honeypot;
    s.bandwidth = 900;
    s.wave = 6;
    s.waveStart = s.tick;
    s.spawned = s.def.waves[6]!.map(() => 0);
    for (const [agent, node] of [['tine', 'g'], ['lintel', 'j'], ['hasp', 'i'], ['sleet', 'f'], ['cinder', 'e'], ['vesper', 'c']] as const) loop.queue({ type: 'deploy', agent, node });
    for (let i = 0; i < 90; i++) loop.advance(100);
  });
  await page.waitForTimeout(200);
  await shot(page, info, 'six-battle');
  await apart();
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
test('the last boss shuts itself, and others come in everywhere', async ({ page }, info) => {
  const cleared = LEADS.slice(0, LEADS.indexOf('keep8'));
  await withSave(page, { found: [...AGENT_IDS], squad: ['tine', 'lintel', 'hasp', 'sleet', 'plumb', 'wick'], seen: AGENT_IDS.map((a) => `practice.${a}`), map: { cleared, scanned: cleared, uncovered: [], choices: {} } });
  await page.evaluate(() => window.honeypot.menu.fight('keep8'));
  await page.waitForFunction(() => window.honeypot.state?.def.agents.length === 6);
  await page.evaluate(() => {
    const { state: s, loop } = window.honeypot;
    s.bandwidth = 900;
    s.wave = 6;
    s.waveStart = s.tick;
    s.spawned = s.def.waves[6]!.map(() => 0);
    for (const [agent, node] of [['tine', 'm'], ['lintel', 'i'], ['hasp', 'h'], ['sleet', 'd'], ['plumb', 'f'], ['wick', 'e']] as const) loop.queue({ type: 'deploy', agent, node });
    for (let i = 0; i < 100; i++) loop.advance(100);
    const boss = s.enemies.find((e) => e.kind === 'host')!;
    boss.hp = Math.min(boss.hp, boss.hp * 0.752);
    for (let i = 0; i < 300 && !boss.shut; i++) loop.advance(100);
    for (let i = 0; i < 20; i++) loop.advance(100);
  });
  expect(await page.evaluate(() => { const { state: s } = window.honeypot; const boss = s.enemies.find((e) => e.kind === 'host')!; return [boss.doors, boss.shut! > s.tick]; })).toEqual([1, true]);
  await page.waitForTimeout(200);
  await shot(page, info, 'boss-3');
});
test('enemies in masks, and a boss that wears one of my agents', async ({ page }, info) => {
  const cleared = LEADS.slice(0, LEADS.indexOf('drain8'));
  await withSave(page, { found: [...AGENT_IDS], squad: ['tine', 'lintel', 'hasp', 'sleet', 'foil', 'vesper'], seen: AGENT_IDS.map((a) => `practice.${a}`), map: { cleared, scanned: cleared, uncovered: [], choices: {} } });
  await page.evaluate(() => window.honeypot.menu.fight('drain8'));
  await page.waitForFunction(() => window.honeypot.state?.def.agents.length === 6);
  await page.evaluate(() => {
    const { state: s, loop } = window.honeypot;
    s.bandwidth = 900;
    s.wave = 6;
    s.waveStart = s.tick;
    s.spawned = s.def.waves[6]!.map(() => 0);
    for (const [agent, node] of [['tine', 'f'], ['lintel', 'j'], ['hasp', 'g'], ['sleet', 'c'], ['foil', 'e']] as const) loop.queue({ type: 'deploy', agent, node });
    for (let i = 0; i < 400 && !s.enemies.some((e) => e.face); i++) loop.advance(100);
  });
  const now = await page.evaluate(() => window.honeypot.state.enemies.map((e) => [e.kind, e.face ?? null]));
  expect(now.find(([kind]) => kind === 'likeness')?.[1]).not.toBeNull();
  await page.waitForTimeout(200);
  await shot(page, info, 'boss-2');
  await page.evaluate(() => {
    const { state: s, loop } = window.honeypot;
    s.agents = s.agents.filter((a) => a.id === 'tine');
    s.agents[0]!.nextShot = 1e9;
    for (let i = 0; i < 90; i++) loop.advance(100);
  });
  await page.waitForTimeout(200);
  await shot(page, info, 'masks');
});
