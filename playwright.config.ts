import { existsSync } from 'node:fs';
import { defineConfig, devices } from '@playwright/test';

const PORT = 3100;
// Ha már fut egy dev szerver (pl. npm run dev a 3000-es porton), az E2E_BASE_URL-lel azt használjuk:
// $env:E2E_BASE_URL='http://localhost:3000'; npm run test:e2e
const externalBaseUrl = process.env.E2E_BASE_URL;
const baseURL = externalBaseUrl ?? `http://localhost:${PORT}`;
const AUTH_STATE_PATH = 'playwright/.auth/user.json';

// A Playwright-folyamat is a .env.local beállításait használja (mint a dev szerver), hogy a tesztfelhasználót
// létre tudja hozni a helyi Supabase-ben. A Node beépített betöltője nem írja felül a már beállított változókat.
if (existsSync('.env.local')) {
  process.loadEnvFile('.env.local');
}

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL,
    locale: 'hu-HU',
    timezoneId: 'Europe/Budapest',
    trace: 'on-first-retry',
  },
  projects: [
    // 1. lépés: tesztfelhasználó + bejelentkezés; a munkamenet a többi teszthez mentődik.
    { name: 'setup', testMatch: /.*\.setup\.ts/ },
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], storageState: AUTH_STATE_PATH },
      dependencies: ['setup'],
    },
  ],
  webServer: externalBaseUrl
    ? undefined
    : {
        command: `npm run dev -- --port ${PORT}`,
        url: `http://localhost:${PORT}/login`,
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
        // Fixture mód (T-06-14): a saját dev szerver a rögzített szolgáltatói válaszokkal fut – nincs külső hívás,
        // nincs kvótafogyasztás. (A .env.local DATA_PROVIDER_MODE értékét ez felülírja.)
        env: { DATA_PROVIDER_MODE: 'fixture' },
      },
});
