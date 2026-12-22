import { expect, test, type Page } from '@playwright/test';
import { MEETING_ORDER } from '../../src/content/practice';
import { dial, drag, openApp, shot } from './helpers';

const ask = (page: Page) => page.evaluate(() => {
  const { lesson, field } = window.honeypot;
  const { agent, at } = lesson!.step.ask!;
  return { agent, to: field.toScreen(...at) };
});
const NEW = ['foil', 'eddy', 'splice', 'bollard'];
/** The way the lesson says it: the finger goes from the button to the target itself. */
for (const id of MEETING_ORDER) {
  test(`${id}: dragging the button right onto the target does what the lesson asks`, async ({ page }, info) => {
    await openApp(page);
    await page.evaluate((id) => window.honeypot.menu.practice(id), id);
    await page.waitForFunction(() => window.honeypot.lesson?.waiting);
    let next = await ask(page);
    await drag(page, await dial(page, next.agent), next.to);
    await page.evaluate(() => {
      const { lesson, loop } = window.honeypot;
      loop.setPaused(false);
      while (!lesson!.waiting && !lesson!.done) {
        loop.advance(34);
        lesson!.update();
      }
    });
    await page.waitForTimeout(100);
    next = await ask(page);
    await drag(page, await dial(page, next.agent), next.to);
    await page.waitForTimeout(250);
    if (NEW.includes(id)) await shot(page, info, `drag-${id}`);
    await expect.poll(() => page.evaluate(() => window.honeypot.lesson?.waiting ?? false), { timeout: 2000 }).toBe(false);
  });
}
