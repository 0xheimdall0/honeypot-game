import { expect, type Page, type TestInfo } from '@playwright/test';
import type { Field } from '../../src/render/field';
import type { Input } from '../../src/app/input';
import type { Loop } from '../../src/app/loop';
import type { Practice } from '../../src/sim/practice';
import type { Menu, Screen } from '../../src/ui/menu';
import type { Store } from '../../src/app/store';
import type { Module, Save } from '../../src/economy/types';
import type { AgentId, BattleState } from '../../src/sim/types';

declare global {
  interface Window { honeypot: { state: BattleState; loop: Loop; input: Input; field: Field; store: Store; menu: Menu; home: Screen; lesson?: Practice } }
}
export const home = '.home';
const MET = ['tine', 'lintel', 'vesper', 'murmur', 'hasp'].map((a) => `practice.${a}`);
/** Opens a new game. With `met`, the agents have been introduced already. */
export async function openApp(page: Page, met = true): Promise<void> {
  await page.goto('/?test');
  await expect(page.locator(home)).toBeVisible();
  if (!met) return;
  await page.evaluate((seen) => {
    const { store, menu } = window.honeypot;
    store.act((s) => ({ ok: true, save: { ...s, seen: [...new Set([...s.seen, ...seen])] } }));
    menu.refresh();
  }, MET);
  await expect(page.getByRole('button', { name: /^Fight at|^Resume/ })).toBeVisible();
}
/** Changes the stored game, then opens the app again from storage. */
export async function withSave(page: Page, patch: Partial<Save>): Promise<void> {
  await openApp(page);
  await page.evaluate(async (patch) => {
    const { store } = window.honeypot;
    store.act((s) => ({ ok: true, save: { ...s, ...patch, seen: [...s.seen, ...(patch.seen ?? [])] } }));
    await store.flush();
  }, patch);
  await page.reload();
  await expect(page.locator(home)).toBeVisible();
}
export const save = async (page: Page): Promise<Save> => {
  await page.waitForFunction(() => !!window.honeypot?.store);
  return page.evaluate(() => window.honeypot.store.save);
};
/** One win behind, so growing is open. */
export const WON: Partial<Save> = { zones: { relay1: { wins: 1, stars: [true, false, false], dry: 1 } } };
export const module = (id: number, slot: 0 | 1 | 2, more: Partial<Module> = {}): Module => ({ id, set: 'fork', slot, rarity: 1, main: (['damage', 'hp', 'range'] as const)[slot], plus: 0, extras: [{ stat: 'refund', value: 5 }], spent: 0, locked: false, ...more });
export async function startBattle(page: Page): Promise<void> {
  await openApp(page);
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
