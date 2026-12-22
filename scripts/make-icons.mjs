// Draws the app icon and launch image. Usage: node scripts/make-icons.mjs
import { copyFileSync } from 'node:fs';
import { webkit } from '@playwright/test';

const rings = [150, 290, 430, 570, 710].map((r, i) => `<circle cx="430" cy="640" r="${r}" opacity="${0.6 - i * 0.09}"/>`).join('');
const icon = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" style="display:block">
  <rect width="1024" height="1024" fill="#03070b"/>
  <g fill="none" stroke="#d3e9f7" stroke-width="7">${rings}</g>
  <path d="M430 640 L1130 -60 L1500 640 Z" fill="#d3e9f7" opacity=".09"/>
  <path d="M430 640 L1130 -60 L1300 260 Z" fill="#d3e9f7" opacity=".13"/>
  <path d="M430 640 L1130 -60" stroke="#d3e9f7" stroke-width="14"/>
  <circle cx="430" cy="640" r="62" fill="#03070b" stroke="#d3e9f7" stroke-width="16"/>
  <circle cx="430" cy="640" r="22" fill="#d3e9f7"/>
  <path d="M760 455 l52 90 h-104 Z" fill="#03070b" stroke="#ff4f5e" stroke-width="16"/>
</svg>`;
const splash = '<div style="width:2732px;height:2732px;background:#03070b"></div>';

const set = 'ios/App/App/Assets.xcassets';
const browser = await webkit.launch();
const page = await browser.newPage();
const shot = async (html, size, path) => {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<body style="margin:0">${html}</body>`);
  await page.screenshot({ path });
};
await shot(icon, 1024, 'assets/icon-1024.png');
copyFileSync('assets/icon-1024.png', `${set}/AppIcon.appiconset/AppIcon-512@2x.png`);
await shot(splash, 2732, `${set}/Splash.imageset/splash-2732x2732.png`);
for (const n of [1, 2]) copyFileSync(`${set}/Splash.imageset/splash-2732x2732.png`, `${set}/Splash.imageset/splash-2732x2732-${n}.png`);
await browser.close();
