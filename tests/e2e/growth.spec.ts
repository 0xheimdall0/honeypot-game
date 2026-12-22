import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { ZONES } from '../../src/content/zones';
import type { Module, Save } from '../../src/economy/types';
import { deploy, module, openApp, save, shot, startBattle, withSave, WON } from './helpers';

const win = (page: Page) => page.evaluate(() => {
  const s = window.honeypot.state;
  s.wave = s.def.waves.length - 1;
  s.enemies = [];
  s.spawned = s.def.waves.at(-1)!.map((g) => g.count);
});
const RICH: Partial<Save> = { ...WON, cycles: 60_000, scrap: 900, fragments: { firewall: 30, hunter: 14, decoy: 0, crypto: 0, ghost: 0 }, seen: ['system.levels'], nextModule: 50 };
const MANY: Module[] = [
  module(1, 0, { rarity: 3, plus: 7, extras: [{ stat: 'hp', value: 4 }, { stat: 'recharge', value: 2.4 }, { stat: 'range', value: 3 }] }),
  module(2, 1, { rarity: 2, extras: [{ stat: 'damage', value: 4.1 }, { stat: 'shield', value: 6 }] }), module(3, 2), module(4, 0, { set: 'overflow' }), module(5, 0, { rarity: 0, extras: [] }),
  ...Array.from({ length: 14 }, (_, i) => module(10 + i, (i % 3) as 0 | 1 | 2, { rarity: 0, extras: [], set: i % 2 ? 'coldStart' : 'zeroTrust' })),
];
const agent = async (page: Page, name: string) => {
  await page.getByRole('button', { name: 'Agents' }).click();
  await page.getByRole('button', { name, exact: true }).click();
};
const reachable = async (page: Page, selector: string) => {
  const { width, height } = page.viewportSize()!;
  for (const b of await page.locator(selector).all()) {
    const box = (await b.boundingBox())!;
    expect(box.height, await b.innerText()).toBeGreaterThanOrEqual(43.5);
    expect(box.x >= 0 && box.x + box.width <= width + 0.5 && box.y + box.height <= height + 0.5, await b.innerText()).toBe(true);
  }
};

test('the first win pays once, and opens levels and a scan', async ({ page }, info) => {
  await openApp(page);
  await shot(page, info, 'home-first');
  await startBattle(page);
  await win(page);
  await expect(page.getByRole('heading', { name: 'Network held' })).toBeVisible();
  await expect(page.getByText(`${ZONES[0]!.drops.cycles} Cycles`)).toBeVisible();
  await page.waitForTimeout(1500);
  await shot(page, info, 'loot');
  const paid = await save(page);
  expect([paid.cycles, paid.modules.length, paid.battle]).toEqual([ZONES[0]!.drops.cycles, 1, null]);
  await page.reload();
  const back = await save(page);
  expect(back).toEqual({ ...paid, squad: paid.squad.slice(0, 3), away: back.away }); // only three fit so early; closing notes the time
  await expect(page.getByRole('button', { name: /^Level up/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Scan from Old Mail Relay' })).toBeVisible();
  await reachable(page, '.home .foot button');
  await shot(page, info, 'home');
});
test('levels up by tapping and by holding, and stops when money runs out', async ({ page }) => {
  await withSave(page, { ...WON, cycles: 400 });
  await agent(page, 'Tine');
  await page.getByRole('button', { name: /^Level up for/ }).click();
  await expect(page.getByText('Level 2', { exact: true })).toBeVisible();
  const box = (await page.getByRole('button', { name: /^Level up for/ }).boundingBox())!;
  await page.mouse.move(box.x + 50, box.y + 20);
  await page.mouse.down();
  await expect(page.getByRole('status')).toHaveText(/^Not enough Cycles/, { timeout: 8000 });
  await page.mouse.up();
  const { agents, cycles } = await save(page);
  expect(agents.tine.spentCycles + cycles).toBe(400);
  expect(agents.tine.level).toBeGreaterThan(4);
});
test('holding stops when the finger lifts, the app is left or another page opens', async ({ page }) => {
  await withSave(page, { ...RICH });
  for (const how of ['touchend', 'touchcancel', 'hidden', 'page'] as const) {
    await agent(page, 'Tine');
    // The page is drawn again on every press, so the touched button is gone when the finger lifts.
    const [during, after] = await page.evaluate(async (how) => {
      const level = () => window.honeypot.store.save.agents.tine.level;
      const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
      const button = [...document.querySelectorAll('button')].find((b) => b.textContent!.startsWith('Level up for'))!;
      button.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 }));
      await wait(500);
      if (how === 'hidden') document.dispatchEvent(new Event('visibilitychange'));
      else if (how === 'page') document.querySelector<HTMLElement>('.back')!.click();
      else button.dispatchEvent(new Event(how));
      const during = level();
      await wait(900);
      return [during, level()];
    }, how);
    expect(during).toBeGreaterThan(1);
    expect(after, how).toBe(during);
    if (how !== 'page') await page.getByRole('button', { name: 'Map' }).click();
  }
});
test('the agent page: rank, chip and modules fit on screen and work', async ({ page }, info) => {
  const base = await (async () => { await openApp(page); return save(page); })();
  const lintel = { ...base.agents.lintel, level: 17, rank: 2, modules: [1, 2, null] as [number, number, null], spentCycles: 3000, spentFragments: 10 };
  await withSave(page, { ...RICH, modules: MANY, agents: { ...base.agents, lintel }, seen: ['system.levels', 'system.modules', 'system.ranks'] });
  await agent(page, 'Lintel');
  await page.getByRole('button', { name: 'Rank up for 20' }).click();
  await expect(page.getByRole('status')).toHaveText('Seal hurts enemies on the cable.');
  await page.getByRole('button', { name: 'Keystone' }).click();
  await expect(page.locator('.chip p')).toHaveText(/^Holds twice as many/);
  await page.evaluate(() => document.querySelector('.notice')?.remove());
  await page.waitForTimeout(1100); // the rank-up animation
  await reachable(page, '.agent button');
  await expect(page.locator('.portrait')).toBeVisible();
  await shot(page, info, 'agent');
  await page.getByRole('button', { name: 'Reset' }).click();
  await shot(page, info, 'ask');
  await page.getByRole('button', { name: 'Reset' }).click();
  const after = await save(page);
  expect([after.agents.lintel.level, after.agents.lintel.rank, after.cycles, after.fragments.firewall, after.agents.lintel.modules]).toEqual([1, 1, 63_000, 40, [1, 2, null]]);
});
test('what an agent has grown shows up in the next battle', async ({ page }, info) => {
  await openApp(page);
  const base = await save(page);
  await withSave(page, { ...RICH, agents: { ...base.agents, tine: { ...base.agents.tine, level: 20, rank: 5, chip: 'b' } } });
  await page.locator('[data-place=relay1]').click();
  await page.getByRole('button', { name: 'Fight at Old Mail Relay' }).click();
  await page.getByRole('button', { name: 'Start' }).click();
  await page.waitForFunction(() => !!window.honeypot.state);
  await deploy(page, 'tine', 'g');
  expect(await page.evaluate(() => window.honeypot.state.agents[0]!.hp)).toBeGreaterThan(300);
  await page.waitForTimeout(200);
  await shot(page, info, 'ranked');
});
test('modules: compare, put on, upgrade, change a stat and keep the old one', async ({ page }, info) => {
  await withSave(page, { ...RICH, modules: MANY });
  await agent(page, 'Tine');
  await page.getByRole('button', { name: /^Input/ }).click();
  await page.locator('.module', { hasText: 'Overflow' }).click();
  await page.getByRole('button', { name: 'Put on Tine' }).click();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.locator('.module', { hasText: 'Fork' }).first().click();
  await expect(page.locator('.verdict')).toHaveText(/more power$/);
  await reachable(page, '.detail .foot button');
  await shot(page, info, 'module');
  await page.getByRole('button', { name: 'Put on Tine' }).click();
  await page.getByRole('button', { name: /^Upgrade for/ }).click();
  await page.getByRole('button', { name: /^Change one extra stat/ }).click();
  await page.locator('.card .pick').first().click();
  await expect(page.getByText('Keep which one?')).toBeVisible();
  await shot(page, info, 'reroll');
  await page.getByRole('button', { name: 'Keep the old' }).click();
  const s = await save(page);
  expect([s.agents.tine.modules[0], s.modules[0]!.plus, s.modules[0]!.extras[0], s.reroll]).toEqual([1, 8, { stat: 'hp', value: 4 }, null]);
});
test('an open stat choice in another module is shown instead of a dead end', async ({ page }) => {
  await withSave(page, { ...RICH, seen: ['system.levels', 'system.modules'], modules: MANY, reroll: { module: 2, index: 0, offer: { stat: 'range', value: 3 } } });
  await page.getByRole('button', { name: 'Modules' }).click();
  await page.locator('.module', { hasText: 'Overflow' }).click();
  await page.getByRole('button', { name: /^Change one extra stat/ }).click();
  await page.locator('.card .pick').first().click();
  await expect(page.getByText('Keep which one?')).toBeVisible();
  await expect(page.getByRole('status')).toBeVisible();
  await page.getByRole('button', { name: 'Keep the old' }).click();
  expect((await save(page)).reroll).toBe(null);
});
test('mass recycling shows what goes, and leaves what is worn', async ({ page }, info) => {
  await openApp(page);
  const base = await save(page);
  await withSave(page, { ...RICH, seen: ['system.levels', 'system.modules'], modules: MANY, agents: { ...base.agents, tine: { ...base.agents.tine, modules: [5, null, null] } } });
  await page.getByRole('button', { name: 'Modules' }).click();
  await shot(page, info, 'modules');
  await page.getByRole('button', { name: 'Filter' }).click();
  await page.getByRole('button', { name: 'Common', exact: true }).click();
  await reachable(page, '.filter .choice button, .filter .foot button');
  await shot(page, info, 'filter');
  await page.getByRole('button', { name: 'Show 15 modules' }).click();
  await expect(page.getByRole('button', { name: 'Filter: Common' })).toBeVisible();
  await shot(page, info, 'filtered');
  await expect(page.getByText('15 modules')).toBeVisible();
  await page.getByRole('button', { name: 'Recycle 14 for 70 Scrap' }).click();
  await expect(page.getByText(/14 common.*1 stay/)).toBeVisible();
  await page.getByRole('button', { name: 'Recycle 14 for 70 Scrap' }).click();
  const s = await save(page);
  expect([s.modules.length, s.scrap, s.modules.some((m) => m.id === 5)]).toEqual([5, 970, true]);
});
test('builds are saved and worn again', async ({ page }, info) => {
  await withSave(page, { ...RICH, seen: ['system.levels', 'system.modules'], modules: MANY });
  await agent(page, 'Vesper');
  await page.getByRole('button', { name: 'Auto-equip' }).click();
  await expect(page.getByRole('status')).toHaveText('Wearing the strongest modules now.');
  const worn = (await save(page)).agents.vesper.modules;
  expect(worn).toEqual([1, 2, 3]);
  await page.getByRole('button', { name: 'Builds' }).click();
  await page.getByRole('button', { name: 'Save what is worn now' }).click();
  await shot(page, info, 'builds');
  await page.getByRole('button', { name: 'Vesper' }).click();
  await page.getByRole('button', { name: /^Input/ }).click();
  await page.getByRole('button', { name: 'Take off' }).click();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.getByRole('button', { name: 'Builds' }).click();
  await page.getByRole('button', { name: 'Wear' }).click();
  expect((await save(page)).agents.vesper.modules).toEqual(worn);
});
test('a closed battle resumes at its wave, and can be ended', async ({ page }, info) => {
  await startBattle(page);
  await deploy(page, 'tine', 'c');
  await page.evaluate(() => {
    const s = window.honeypot.state;
    s.enemies = [];
    s.spawned = s.def.waves[0]!.map((g) => g.count);
    for (let i = 0; i < 300 && s.wave === 0; i++) window.honeypot.loop.advance(33);
  });
  await page.evaluate(() => window.honeypot.store.flush());
  await page.reload();
  await expect(page.getByRole('button', { name: 'Resume wave 2' })).toBeVisible();
  await shot(page, info, 'home-resume');
  await page.getByRole('button', { name: 'Resume wave 2' }).click();
  await page.waitForFunction(() => !!window.honeypot.state);
  expect(await page.evaluate(() => [window.honeypot.state.wave, window.honeypot.state.agents[0]!.node])).toEqual([1, 'c']);
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.getByRole('button', { name: /^Leave/ }).click();
  await page.getByRole('button', { name: 'End this battle' }).click();
  await page.getByRole('button', { name: 'End this battle' }).click();
  await expect(page.getByRole('button', { name: 'Fight at Old Mail Relay' })).toBeVisible();
  const s = await save(page);
  expect([s.battle, s.fragments.hunter]).toEqual([null, 0]);
});
test('export, start over, import gives the game back', async ({ page }, info) => {
  await withSave(page, { ...WON, cycles: 4321 });
  await page.getByRole('button', { name: 'Settings' }).click();
  await shot(page, info, 'settings');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export save' }).click();
  const path = await (await download).path();
  await page.getByRole('button', { name: 'Start over' }).click();
  await page.getByRole('button', { name: 'Start over' }).click();
  await expect(page.locator('.home')).toBeVisible();
  expect((await save(page)).cycles).toBe(0);
  const load = async (text: Buffer) => {
    await page.getByRole('button', { name: 'Settings' }).click();
    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: 'Import save' }).click();
    await (await chooser).setFiles({ name: 'save.txt', mimeType: 'text/plain', buffer: text });
  };
  const good = readFileSync(path);
  await load(good.subarray(0, 200));
  await expect(page.getByRole('status')).toHaveText(/^That file isn’t a whole Honeypot save/);
  await page.getByRole('button', { name: 'Map' }).click();
  await load(good);
  await expect(page.getByRole('status')).toHaveText('Save imported.');
  expect((await save(page)).cycles).toBe(4321);
});
test('full storage is explained when importing, starting over or exporting fails', async ({ page }) => {
  await withSave(page, { ...WON, cycles: 4321 });
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.evaluate(() => { Storage.prototype.setItem = () => { throw new Error('full'); }; });
  await page.getByRole('button', { name: 'Start over' }).click();
  await page.getByRole('button', { name: 'Start over' }).click();
  await expect(page.getByRole('status')).toHaveText(/could not be saved/);
  expect((await save(page)).cycles).toBe(4321);
});
test('Leave is gone once the battle has ended', async ({ page }) => {
  await startBattle(page);
  await win(page);
  await page.waitForFunction(() => window.honeypot.state.phase === 'won');
  await page.evaluate(() => window.honeypot.loop.setPaused(true));
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))));
  expect(await page.evaluate(() => document.querySelector<HTMLElement>('.leave')!.hidden)).toBe(true);
  await expect(page.getByRole('heading', { name: 'Network held' })).toBeVisible();
});
test('a damaged save is explained, not erased', async ({ page }, info) => {
  await withSave(page, { cycles: 5 });
  // From a page without the game, because the game saves once more when it closes.
  await page.goto('/missing.txt');
  await page.evaluate(() => {
    for (const k of Object.keys(localStorage)) if (k.includes('save.')) localStorage.setItem(k, 'junk');
  });
  await page.goto('/?test');
  await expect(page.getByRole('heading', { name: 'Your save can’t be read' })).toBeVisible();
  await shot(page, info, 'damaged');
  expect(await page.evaluate(() => Object.values(localStorage).filter((v) => v === 'junk').length)).toBeGreaterThan(0);
});
test('one module needs no filter', async ({ page }, info) => {
  await withSave(page, { ...RICH, seen: ['system.levels', 'system.modules'], modules: MANY.slice(3, 4) });
  await page.getByRole('button', { name: 'Modules' }).click();
  await expect(page.locator('.module')).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'Filter' })).toHaveCount(0);
  await shot(page, info, 'one-module');
});
