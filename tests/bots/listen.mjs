// Writes the game's sound into files to listen to, and measures it. Needs Microsoft Edge. Usage: node tests/bots/listen.mjs <folder>
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const RATE = 44100;
const out = process.argv[2] ?? 'test-results/sound';
mkdirSync(out, { recursive: true });
const server = await createServer({ server: { port: 5199, strictPort: true, hmr: false }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'msedge' });
const page = await browser.newPage();
await page.route('**/blank', (r) => r.fulfill({ contentType: 'text/html', body: '<title>x</title>' }));
await page.goto('http://localhost:5199/blank');

/** Renders one piece: how long, the moods over time, and the sounds. Returns 16 bit stereo. */
const render = (job) => page.evaluate(async ({ job, RATE }) => {
  const { createSynth } = await import('/src/app/synth.ts');
  const ctx = new OfflineAudioContext(2, job.length * RATE, RATE);
  const synth = createSynth(ctx);
  synth.volume('music', job.music ?? 0.7, 0);
  synth.volume('effects', job.effects ?? 0.7, 0);
  synth.restart(0.1);
  const moods = [...(job.moods ?? [[0, 'map', 0]]), [job.length, 'map', 0]];
  for (let i = 0; i + 1 < moods.length; i++) {
    const [at, place, danger] = moods[i];
    synth.mood(place, danger, at);
    if (job.music !== 0) synth.compose(moods[i + 1][0]);
  }
  for (const [at, id, step, pan] of job.sounds ?? []) synth.play(id, at, step, pan);
  const buffer = await ctx.startRendering();
  const [l, r] = [buffer.getChannelData(0), buffer.getChannelData(1)];
  let peak = 0;
  const pcm = new Int16Array(l.length * 2);
  for (let i = 0; i < l.length; i++) {
    peak = Math.max(peak, Math.abs(l[i]), Math.abs(r[i]));
    pcm[i * 2] = Math.max(-1, Math.min(1, l[i])) * 32767;
    pcm[i * 2 + 1] = Math.max(-1, Math.min(1, r[i])) * 32767;
  }
  const bytes = new Uint8Array(pcm.buffer);
  let text = '';
  for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return { peak, data: btoa(text) };
}, { job, RATE });
const wav = (data) => {
  const head = Buffer.alloc(44);
  head.write('RIFF', 0); head.writeUInt32LE(36 + data.length, 4); head.write('WAVEfmt ', 8);
  head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(2, 22); head.writeUInt32LE(RATE, 24);
  head.writeUInt32LE(RATE * 4, 28); head.writeUInt16LE(4, 32); head.writeUInt16LE(16, 34); head.write('data', 36); head.writeUInt32LE(data.length, 40);
  return Buffer.concat([head, data]);
};
/** Loudness in dB, of everything and of what a phone's small speaker can play. */
const loud = (pcm, from, to) => {
  let [all, high, low, n] = [0, 0, 0, 0];
  const k = 1 - Math.exp((-2 * Math.PI * 300) / RATE);
  for (let i = Math.floor(from * RATE); i < Math.min(to * RATE, pcm.length / 4); i++) {
    const v = pcm.readInt16LE(i * 4) / 32768;
    low += (v - low) * k;
    all += v * v; high += (v - low) ** 2; n++;
  }
  const db = (x) => Number((10 * Math.log10(x / n + 1e-12)).toFixed(1));
  return { dB: db(all), phone: db(high) };
};

const ids = await page.evaluate(async () => Object.keys((await import('/src/content/sound.ts')).SOUNDS));
const table = {};
// Every effect alone.
const all = await render({ length: ids.length * 2.5, music: 0, sounds: ids.map((id, i) => [i * 2.5 + 0.05, id]) });
const pcm = Buffer.from(all.data, 'base64');
ids.forEach((id, i) => (table[id] = loud(pcm, i * 2.5, i * 2.5 + 0.4)));
writeFileSync(join(out, 'effects.wav'), wav(pcm));

// A minute and a half of play: the map, a scan, a battle that gets harder, and a win.
const sounds = [[14, 'tap'], [16, 'scan'], [19, 'echo'], [23, 'tap'], [26, 'wave'], [28, 'deploy', 0, -0.3], [30, 'deploy', 0, 0.3], [39, 'hunterAbility', 0, 0.1], [47, 'wave'], [52, 'ghostAbility', 0, -0.2], [52.4, 'found'], [58, 'firewallAbility', 0, 0.2], [62, 'core'], [66, 'blast', 0, 0.3], [70, 'cryptoAbility'], [78, 'won'], [79.3, 'find2'], [85, 'level', 0], [85.4, 'level', 1], [85.8, 'level', 2], [86.1, 'level', 3], [88, 'rank']];
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
for (let t = 32; t < 77; t += 0.25 + rnd() * 0.3) sounds.push([t, rnd() < 0.7 ? 'hunter' : 'firewall', 0, rnd() - 0.5], ...(rnd() < 0.45 ? [[t + 0.05, 'hit', undefined, rnd() - 0.5]] : []));
const moods = [[0, 'map', 0], [25, 'battle', 0], [40, 'battle', 0.25], [50, 'battle', 0.5], [60, 'battle', 0.9], [72, 'battle', 0.5], [78, 'map', 0]];
const pieces = await Promise.all([['preview', { sounds }], ['music', {}]].map(async ([name, more]) => [name, await render({ length: 96, moods, ...more })]));
for (const [name, got] of pieces) {
  const data = Buffer.from(got.data, 'base64');
  writeFileSync(join(out, `${name}.wav`), wav(data));
  table[`${name}: peak ${got.peak.toFixed(2)}`] = {};
  for (const [part, a, b] of [['map', 4, 25], ['calm battle', 30, 40], ['danger', 62, 72], ['after', 82, 95]]) table[`${name}: ${part}`] = loud(data, a, b);
}
// The worst case: everything at once, on Loud.
const worst = await render({ length: 6, music: 1, effects: 1, moods: [[0, 'battle', 1]], sounds: [...ids, ...ids].map((id, i) => [3 + (i % 10) * 0.05, id]) });
table[`everything at once: peak ${worst.peak.toFixed(2)}`] = loud(Buffer.from(worst.data, 'base64'), 3, 4);
console.table(table);
await browser.close();
await server.close();
