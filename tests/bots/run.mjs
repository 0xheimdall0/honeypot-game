// Prints how the automatic players do, using a few processes. Usage: pnpm balance [report | zones | journey | builds | teams | tune | variants | endless | top]
import { spawn } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { createServer } from 'vite';

if (process.env.SHARE) {
  const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
  await server.ssrLoadModule(`/tests/bots/${process.env.REPORT}.ts`);
  await server.close();
} else {
  const shares = Math.max(1, Math.min(6, availableParallelism() - 2));
  const parts = await Promise.all(Array.from({ length: shares }, (_, i) => new Promise((resolve, reject) => {
    let out = '';
    const child = spawn(process.execPath, [import.meta.filename], { env: { ...process.env, REPORT: process.argv[2] ?? 'report', SHARE: `${i}/${shares}` }, stdio: ['ignore', 'pipe', 'inherit'] });
    child.stdout.on('data', (d) => (out += d));
    child.on('exit', (code) => (code ? reject(new Error('share failed')) : resolve(out)));
  })));
  const rows = parts.join('').trim().split('\n').map((l) => JSON.parse(l)).sort((a, b) => a.order - b.order);
  const table = {};
  for (const { name, order, ...row } of rows) table[name] = { ...table[name], ...row };
  console.table(table);
}
