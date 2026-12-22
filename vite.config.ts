import { readFileSync } from 'node:fs';
import { defineConfig } from 'vitest/config';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };

export default defineConfig({
  // Relative paths, so the bundle also works inside the iPhone app.
  base: './',
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    __BUILD_NUMBER__: JSON.stringify(process.env['BUILD_NUMBER'] ?? 'dev'),
  },
  build: { target: 'safari16' },
  test: { include: ['tests/unit/**/*.test.ts'] },
});
