import { defineConfig, devices } from '@playwright/test';

const iphone = { ...devices['iPhone 15'], baseURL: 'http://127.0.0.1:4173', deviceScaleFactor: 1 }; // sharp pixels only slow the tests down

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  workers: 3,
  reporter: process.env['CI'] ? [['list'], ['github']] : 'list', // on GitHub, failures also show on the run's page
  projects: [
    { name: 'iphone', use: { ...iphone, viewport: { width: 393, height: 852 } } },
    { name: 'iphone-small', use: { ...iphone, viewport: { width: 375, height: 667 } } },
  ],
  webServer: {
    command: 'pnpm build && pnpm preview --host 127.0.0.1',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
