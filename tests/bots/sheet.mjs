// Puts screenshots side by side. Usage: node tests/bots/sheet.mjs <out> <name-project> ...
import { webkit } from '@playwright/test';
import { readFileSync } from 'node:fs';
const [out, ...names] = process.argv.slice(2);
const b = await webkit.launch();
const p = await b.newPage({ viewport: { width: names.length * 403, height: names.every((n) => n.endsWith('small')) ? 667 : 852 } });
await p.setContent('<body style="margin:0;display:flex;gap:10px;align-items:start;background:#555">' + names.map((n) => `<img src="data:image/png;base64,${readFileSync(`test-results/shots/${n}.png`, 'base64')}">`).join(''));
await p.waitForTimeout(200);
await p.screenshot({ path: `test-results/${out}.png` });
await b.close();
