// Külön helyi Supabase-példány CSAK az E2E-tesztekhez (T-06-19, ADR-0018).
//
//   node scripts/e2e-db.mjs start   – előkészít, elindít, tiszta állapotra állít (az `npm run test:e2e` hívja)
//   node scripts/e2e-db.mjs stop    – leállítja a teszt-példányt (npm run e2e:db:stop)
//
// A példány a fő `supabase/config.jsonc`-ből generálódik a git-ignorált `.e2e-db/` mappába:
// saját projektnév (`…_E2E`), 554xx portok (a fejlesztői példány 553xx), a migrációk és a seed másolata.
// Így az E2E soha nem ér a fejlesztői adatbázis élő adataihoz. A kapcsolódási adatok a `.e2e-db/env.json`-ba
// kerülnek (helyi, nem titkos alapkulcsok; a konzolra nem írjuk ki őket).
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const WORKDIR = join(ROOT, '.e2e-db');
const TARGET = join(WORKDIR, 'supabase');
const ENV_FILE = join(WORKDIR, 'env.json');
const PROJECT_SUFFIX = '_E2E';
const API_PORT = 55421;
/** A teszthez nem kellő szolgáltatások (memória és indulási idő): csak adatbázis, auth, REST és API-átjáró fut. */
const EXCLUDED_SERVICES = [
  'studio',
  'postgres-meta',
  'mailpit',
  'realtime',
  'storage-api',
  'imgproxy',
  'edge-runtime',
  'logflare',
  'vector',
  'supavisor',
];

/** A projekt saját Supabase CLI-je (devDependency), shell nélkül: az argumentumok változatlanul jutnak át. */
const SUPABASE_CLI = join(ROOT, 'node_modules', 'supabase', 'dist', 'supabase.js');

function supabase(args, { capture = false } = {}) {
  return spawnSync(process.execPath, [SUPABASE_CLI, ...args, '--workdir', WORKDIR], {
    cwd: ROOT,
    encoding: 'utf8',
    stdio: capture ? ['ignore', 'pipe', 'pipe'] : 'inherit',
  });
}

/** A fő konfiguráció másolata: más projektnév és 553xx → 554xx portok. */
function e2eConfig(source) {
  const config = source
    .replace(/"project_id":\s*"([^"]+)"/, (_match, id) => `"project_id": "${id}${PROJECT_SUFFIX}"`)
    .replace(/\b553(\d\d)\b/g, '554$1');
  if (!new RegExp(`"project_id":\\s*"[^"]+${PROJECT_SUFFIX}"`).test(config))
    throw new Error('A teszt-példány projektneve nem állítható be.');
  if (!config.includes(`"port": ${API_PORT}`))
    throw new Error(`A teszt-példány API-portja nem ${API_PORT}.`);
  return config;
}

function prepare() {
  rmSync(TARGET, { recursive: true, force: true });
  mkdirSync(TARGET, { recursive: true });
  const source = readFileSync(join(ROOT, 'supabase', 'config.jsonc'), 'utf8');
  writeFileSync(join(TARGET, 'config.jsonc'), e2eConfig(source));
  cpSync(join(ROOT, 'supabase', 'migrations'), join(TARGET, 'migrations'), { recursive: true });
  cpSync(join(ROOT, 'supabase', 'seed.sql'), join(TARGET, 'seed.sql'));
}

/** Csak a generált teszt-példányon fut: projektnév `…_E2E`, API-port 55421. */
function assertTestInstance() {
  const config = readFileSync(join(TARGET, 'config.jsonc'), 'utf8');
  if (!config.includes(PROJECT_SUFFIX) || !config.includes(`"port": ${API_PORT}`)) {
    throw new Error(
      'Biztonsági leállás: a .e2e-db nem a teszt-példány konfigurációját tartalmazza.',
    );
  }
}

function writeConnectionFile() {
  const status = supabase(['status', '-o', 'json'], { capture: true });
  if (status.status !== 0) throw new Error('A teszt-példány állapota nem kérdezhető le.');
  const values = JSON.parse(status.stdout.slice(status.stdout.indexOf('{')));
  const url = new URL(values.API_URL);
  if (!['127.0.0.1', 'localhost'].includes(url.hostname) || url.port !== String(API_PORT)) {
    throw new Error('A teszt-példány címe nem a várt helyi cím.');
  }
  if (!values.PUBLISHABLE_KEY || !values.SECRET_KEY) {
    throw new Error('A teszt-példány nem adta meg a kulcsokat.');
  }
  writeFileSync(
    ENV_FILE,
    JSON.stringify({
      NEXT_PUBLIC_SUPABASE_URL: values.API_URL,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: values.PUBLISHABLE_KEY,
      SUPABASE_SECRET_KEY: values.SECRET_KEY,
    }),
  );
}

function start() {
  prepare();
  assertTestInstance();
  console.log('E2E teszt-adatbázis indítása (554xx portok)…');
  const started = supabase(['start', '-x', EXCLUDED_SERVICES.join(',')]);
  if (started.status !== 0) throw new Error('A teszt-példány nem indult el (fut a Docker?).');
  // Minden futás tiszta állapotból: a legfrissebb migrációk, üres tesztadat. Csak a teszt-példányon.
  assertTestInstance();
  const reset = supabase(['db', 'reset']);
  if (reset.status !== 0) throw new Error('A teszt-adatbázis visszaállítása nem sikerült.');
  writeConnectionFile();
  console.log('E2E teszt-adatbázis kész.');
}

function stop() {
  if (!existsSync(TARGET)) {
    console.log('Nincs E2E teszt-példány.');
    return;
  }
  assertTestInstance();
  const stopped = supabase(['stop']);
  if (stopped.status !== 0) throw new Error('A teszt-példány leállítása nem sikerült.');
  rmSync(ENV_FILE, { force: true });
}

const command = process.argv[2];
try {
  if (command === 'start') start();
  else if (command === 'stop') stop();
  else {
    console.error('Használat: node scripts/e2e-db.mjs start|stop');
    process.exit(2);
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}
