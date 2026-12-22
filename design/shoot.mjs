// Usage: node design/shoot.mjs   Takes the three still screens at iPhone size.
import { webkit } from '@playwright/test';
const browser = await webkit.launch();
await Promise.all(['battle', 'map', 'agent'].map(async (name) => {
  const page = await browser.newPage({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 2 });
  page.on('pageerror', (e) => { console.error(name, e.message); process.exitCode = 1; });
  await page.goto(new URL(`./stills/${name}.html`, import.meta.url).href);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `design/shots/${name}.png` });
}));
await browser.close();
