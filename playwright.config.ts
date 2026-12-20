import { existsSync, readFileSync } from 'node:fs';
import { defineConfig, devices } from '@playwright/test';

const PORT = 3100;
// Ha már fut egy dev szerver (pl. npm run dev a 3000-es porton), az E2E_BASE_URL-lel azt használjuk:
// $env:E2E_BASE_URL='http://localhost:3000'; npm run test:e2e
const externalBaseUrl = process.env.E2E_BASE_URL;
const baseURL = externalBaseUrl ?? `http://localhost:${PORT}`;
const AUTH_STATE_PATH = 'playwright/.auth/user.json';

// Külön E2E teszt-adatbázis (T-06-19, ADR-0018): a saját dev szerverrel futó E2E a `scripts/e2e-db.mjs` által
// indított, minden futás előtt tiszta 554xx-es Supabase-példányt használja – a fejlesztői adatbázis élő adatát soha.
// A kapcsolódási adatok a `.e2e-db/env.json`-ból jönnek, és ELŐBB állítódnak be, mint a .env.local betöltése
// (a Node betöltője nem írja felül a már beállított változót; a Next.js dev szerver sem).
const E2E_DB_ENV_FILE = '.e2e-db/env.json';
const SUPABASE_ENV_NAMES = [
  'NEXT_PUBLIC_SUPABASE_URL',
  'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY',
  'SUPABASE_SECRET_KEY',
] as const;
const e2eDatabaseEnv: Record<string, string> = {};
if (!externalBaseUrl) {
  if (!existsSync(E2E_DB_ENV_FILE)) {
    throw new Error(
      'Nincs E2E teszt-adatbázis. Futtasd így: npm run test:e2e (ez előbb elindítja: node scripts/e2e-db.mjs start).',
    );
  }
  const values = JSON.parse(readFileSync(E2E_DB_ENV_FILE, 'utf8')) as Record<string, unknown>;
  for (const name of SUPABASE_ENV_NAMES) {
    const value = values[name];
    if (typeof value !== 'string' || value.length === 0)
      throw new Error(`Hiányzó ${name} a ${E2E_DB_ENV_FILE} fájlban.`);
    e2eDatabaseEnv[name] = value;
    process.env[name] = value;
  }
  // Jelzés az E2E-segédeknek: csak ehhez a címhez szabad tesztadatot törölni.
  process.env.E2E_ISOLATED_SUPABASE_URL = e2eDatabaseEnv.NEXT_PUBLIC_SUPABASE_URL;
}

// Külső szervernél (E2E_BASE_URL) a .env.local adja a fejlesztői adatbázist – ott a tesztek nem törölhetnek adatot.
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
        // Nem használunk újra már futó szervert: az lehet, hogy a fejlesztői adatbázishoz kapcsolódik.
        reuseExistingServer: false,
        timeout: 120_000,
        // Fixture mód (T-06-14): a saját dev szerver a rögzített szolgáltatói válaszokkal fut – nincs külső hívás,
        // nincs kvótafogyasztás – és a teszt-adatbázishoz kapcsolódik (a .env.local értékeit ezek felülírják).
        env: { ...e2eDatabaseEnv, DATA_PROVIDER_MODE: 'fixture' },
      },
});
