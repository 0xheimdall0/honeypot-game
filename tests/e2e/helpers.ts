import { expect, type Page, type TestInfo } from '@playwright/test';
import type { Field } from '../../src/render/field';
import type { Input } from '../../src/app/input';
import type { Loop } from '../../src/app/loop';
import type { Practice } from '../../src/sim/practice';
import type { Menu, Screen } from '../../src/ui/menu';
import type { Store } from '../../src/app/store';
import type { Module, Save } from '../../src/economy/types';
import { pack } from '../../src/app/store';
import { LEADS } from '../../src/content/map';
import { ZONES } from '../../src/content/zones';
import { newGame } from '../../src/economy/agents';
import type { AgentId, BattleState } from '../../src/sim/types';

declare global {
  interface Window { honeypot: { state: BattleState; loop: Loop; input: Input; field: Field; store: Store; menu: Menu; home: Screen; lesson?: Practice } }
}
export const home = '.home';
const MET = ['tine', 'lintel', 'vesper', 'murmur', 'hasp'].map((a) => `practice.${a}`);
/** Opens a new game. With `met`, all five agents were found and introduced, and the first battle can be seen. */
export async function openApp(page: Page, met = true): Promise<void> {
  await page.goto('/?test');
  await expect(page.locator(home)).toBeVisible();
  if (!met) return;
  await page.evaluate((seen) => {
    const { store, menu, home } = window.honeypot;
    if (store.save.found.length < 5) store.act((s) => ({ ok: true, save: { ...s, seen: [...new Set([...s.seen, ...seen])], found: ['tine', 'lintel', 'vesper', 'hasp', 'murmur'], map: { ...s.map, scanned: ['home'] } } }));
    menu.go(home);
  }, MET);
  await expect(page.getByRole('button', { name: /^Fight at|^Resume|^Scan from/ })).toBeVisible();
}
const VETERAN: Partial<Save> = { found: ['tine', 'lintel', 'vesper', 'hasp', 'murmur'], map: { cleared: ['home'], scanned: ['home'], uncovered: [], choices: {} } };
/** A page of the same address where no game runs. The preview server answers every unknown address with the game, which saves as it opens and closes. */
export async function noGame(page: Page): Promise<void> {
  await page.route('**/no-game', (route) => route.fulfill({ contentType: 'text/html', body: '<title>no game</title>' }));
  await page.goto('/no-game');
  expect(await page.title()).toBe('no game');
}
/** Opens the app with this in storage: a game with all five agents, and these changes. Later in a test, it changes the game that is there. */
export async function withSave(page: Page, patch: Partial<Save>): Promise<void> {
  if (page.url() === 'about:blank') {
    const start = newGame(1);
    const text = pack(1, { ...start, ...VETERAN, ...patch, seen: [...new Set([...MET, ...(patch.seen ?? [])])] });
    await noGame(page);
    await page.evaluate((text) => localStorage.setItem('CapacitorStorage.save.a', text), text);
    await page.goto('/?test');
  } else {
    await page.evaluate(async (patch) => {
      const { store } = window.honeypot;
      store.act((s) => ({ ok: true, save: { ...s, ...patch, seen: [...s.seen, ...(patch.seen ?? [])] } }));
      await store.flush();
    }, patch);
    await page.reload();
  }
  await expect(page.locator(home)).toBeVisible();
}
export const save = async (page: Page): Promise<Save> => {
  await page.waitForFunction(() => !!window.honeypot?.store);
  return page.evaluate(() => window.honeypot.store.save);
};
/** One win behind, so growing is open. */
export const WON: Partial<Save> = { map: { cleared: ['home', 'relay1'], scanned: ['home'], uncovered: [], choices: {} }, zones: { relay1: { wins: 1, stars: [true, false, false], dry: 1 } } };
export const module = (id: number, slot: 0 | 1 | 2, more: Partial<Module> = {}): Module => ({ id, set: 'fork', slot, rarity: 1, main: (['damage', 'hp', 'range'] as const)[slot], plus: 0, extras: [{ stat: 'refund', value: 5 }], spent: 0, locked: false, ...more });
/** The map open up to the last battle of region 2, with a squad of five. */
const SO_FAR = LEADS.slice(0, LEADS.indexOf('cold9'));
export const FAR: Partial<Save> = { squad: ['lintel', 'tine', 'murmur', 'hasp', 'vesper'], map: { cleared: SO_FAR, scanned: SO_FAR, uncovered: [], choices: {} }, zones: Object.fromEntries(ZONES.filter((z) => SO_FAR.includes(z.id)).map((z) => [z.id, { wins: 1, stars: [true, true, true], dry: 1 }])) };
export async function startBattle(page: Page, squad: AgentId[] = ['lintel', 'tine', 'murmur', 'hasp', 'vesper']): Promise<void> {
  await openApp(page);
  // Most tests want everyone on the field, which the map allows only later.
  await page.evaluate((squad) => window.honeypot.store.act((s) => ({ ok: true, save: { ...s, found: [...new Set([...s.found, ...squad])], squad } })), squad);
  await page.getByRole('button', { name: 'Fight at Old Mail Relay' }).click();
  await page.getByRole('button', { name: 'Start' }).click();
  await page.waitForFunction(() => !!window.honeypot.state);
}
export const dial = async (page: Page, agent: AgentId): Promise<[number, number]> => {
  const box = (await page.locator(`.dial[data-agent=${agent}] .face`).boundingBox())!;
  return [box.x + box.width / 2, box.y + box.height / 2];
};
export const node = (page: Page, id: string): Promise<[number, number]> =>
  page.evaluate((id) => {
    const n = window.honeypot.state.def.network.nodes.find((n) => n.id === id)!;
    return window.honeypot.field.toScreen(n.x, n.y);
  }, id);
export async function drag(page: Page, from: [number, number], to: [number, number], drop = true): Promise<void> {
  await page.mouse.move(...from);
  await page.mouse.down();
  await page.mouse.move((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, { steps: 4 });
  await page.mouse.move(...to, { steps: 4 });
  if (drop) await page.mouse.up();
}
export const deploy = async (page: Page, agent: AgentId, at: string): Promise<void> => {
  await drag(page, await dial(page, agent), await node(page, at));
  await expect.poll(() => page.evaluate((a) => window.honeypot.state.agents.find((x) => x.id === a)?.node, agent)).toBe(at);
};
export const shot = (page: Page, info: TestInfo, name: string) => page.screenshot({ path: `test-results/shots/${name}-${info.project.name}.png` });
/** Where a place of the map is on the screen now. */
export const spot = (page: Page, id: string): Promise<[number, number]> =>
  page.evaluate((id) => {
    const box = document.querySelector(`[data-place=${id}]`)!.getBoundingClientRect();
    return [box.x + box.width / 2, box.y + box.height / 2] as [number, number];
  }, id);
/** Waits until the map has finished moving. */
export const still = (page: Page) => page.waitForFunction(() => !window.honeypot.menu.map.drawing && !window.honeypot.menu.map.busy);
