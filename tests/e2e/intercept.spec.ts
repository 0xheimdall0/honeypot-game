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
  // A second tap, while the buttons can't be seen yet, spends nothing.
  const { x, y } = await page.evaluate(() => { const r = [...document.querySelectorAll('.found .foot button')].at(-1)!.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  expect(await page.evaluate(([x, y]) => document.elementFromPoint(x!, y!)!.closest('button') === null, [x, y])).toBe(true);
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
test('all sides look different, also small', async ({ page }, info) => {
  await withSave(page, { ...LATE, signals: 40, variants: { owned: [...VARIANT_IDS], worn: { tine: 'rake', lintel: 'recoil', vesper: 'vigil', murmur: 'static', hasp: 'skeleton' }, dry: 0 } });
  await page.getByRole('button', { name: 'Signals' }).click();
  await expect(page.getByRole('button', { name: 'Epic module for 10 Signals' })).toBeVisible();
  await shot(page, info, 'intercept-all');
  await page.locator('.back').click();
  await page.getByRole('button', { name: 'Agents' }).click();
  await shot(page, info, 'intercept-worn');
});
for (const squad of [['lintel', 'tine', 'murmur', 'hasp', 'vesper'], ['cinder', 'sleet', 'rime', 'moth'], ['foil', 'eddy', 'splice', 'bollard', 'tine'], ['plumb', 'wick', 'tine']] as AgentId[][]) test(`every variant of ${squad.join(', ')} can be aimed and used in a battle`, async ({ page }, info) => {
  test.setTimeout(60_000);
  await startBattle(page, squad);
  for (const v of VARIANT_IDS.filter((v) => squad.includes(VARIANTS[v].agent))) {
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
    // Whoever comes first gets tough at once, so it is still there when the finger is.
    await page.waitForFunction(() => {
      const { agents, enemies: [first] } = window.honeypot.state;
      if (first) first.hp = 9999;
      return agents.length === 1 && !!first;
    });
    if (v === 'skeleton') await page.evaluate(() => Object.assign(window.honeypot.state.agents[0]!, { lockedBy: 0 }));
    const friend = v === 'dummy' || v === 'jumper' || v === 'candle';
    // These help someone else, so someone else has to be there.
    if (friend) await page.evaluate(() => { const { state: s } = window.honeypot; s.agents.push({ ...structuredClone(s.agents[0]!), id: 'tine', node: 'a', x: 60, y: 200, abilityReadyAt: 9999 }); });
    const still = agent === 'murmur' || friend;
    const e = friend ? [60, 200] : agent === 'murmur' ? c : await page.evaluate(() => { const e = window.honeypot.state.enemies[0]!; return [e.x, e.y]; });
    await drag(page, await dial(page, agent), await at(e[0]!, e[1]!), false);
    await page.waitForTimeout(60);
    if (['rake', 'needle', 'static', 'smoke', 'icicle', 'siphon', 'dummy', 'gyre', 'capstan', 'mooring', 'troupe', 'pendulum', 'level', 'flash', 'candle'].includes(v)) await shot(page, info, `aim-${v}`);
    // The enemy walked on while the picture was taken, and the finger goes along.
    if (!still) await page.mouse.move(...await page.evaluate(() => { const { state, field } = window.honeypot; const e = state.enemies[0]!; return field.toScreen(e.x, e.y); }));
    await page.mouse.up();
    // Nobody is locked or down, so there is nothing to release.
    await expect.poll(() => page.evaluate(() => window.honeypot.state.agents[0]!.abilityReadyAt > 0), { message: v }).toBe(v !== 'skeleton');
  }
});
test('the tab stays after a draw next to a waiting battle, and news is told before it counts as told', async ({ page }) => {
  await withSave(page, { ...LATE, signals: 10, seen: LATE.seen.filter((x) => x !== 'open.away') });
  // Someone who tapped a place doesn't see the news, so it stays new.
  await page.evaluate(() => window.honeypot.menu.say(''));
  await page.locator('[data-place=relay1]').focus();
  await page.keyboard.press('Enter');
  await page.evaluate(() => window.honeypot.menu.fight('relay1'));
  await page.waitForFunction(() => !!window.honeypot.state);
  expect((await save(page)).seen).not.toContain('open.away');
  await page.evaluate(() => {
    const { store, menu, home } = window.honeypot;
    store.act((s) => ({ ok: true, save: { ...s, seen: [...s.seen, 'open.away'] } }));
    menu.go(home);
  });
  await expect(page.getByRole('button', { name: /^Resume/ })).toBeVisible();
  await page.getByRole('button', { name: 'Signals' }).click();
  await page.getByRole('button', { name: 'Intercept for 10 Signals' }).click();
  await page.locator('.back').click();
  await page.locator('.back').click();
  await expect(page.getByRole('button', { name: 'Signals' })).toBeVisible();
});
