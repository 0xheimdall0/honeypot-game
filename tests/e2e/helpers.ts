import { expect, type Page, type TestInfo } from '@playwright/test';
import type { Field } from '../../src/render/field';
import type { Input } from '../../src/app/input';
import type { Loop } from '../../src/app/loop';
import type { AgentId, BattleState } from '../../src/sim/types';

declare global {
  interface Window { honeypot: { state: BattleState; loop: Loop; input: Input; field: Field } }
}
export async function openApp(page: Page): Promise<void> {
  await page.goto('/?test');
  await expect(page.getByRole('button', { name: 'Start' })).toBeVisible();
}
export async function startBattle(page: Page): Promise<void> {
  await openApp(page);
  await page.getByRole('button', { name: 'Start' }).click();
  await page.waitForFunction(() => !!window.honeypot);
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
