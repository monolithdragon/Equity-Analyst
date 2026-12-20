// Integrációs tesztek futtatása a HELYI Supabase ellen (npm run test:int).
// A címet és a helyi fejlesztői secret kulcsot a `supabase status -o env` adja; az értékek nem kerülnek kiírásra.
// Csak 127.0.0.1 / localhost címen fut, éles adatbázisra soha.
import { execSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

let statusOutput;
try {
  statusOutput = execSync('npx supabase status -o env', {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  });
} catch {
  console.error('A helyi Supabase nem fut. Indítsd el: npx supabase start');
  process.exit(1);
}

const values = Object.fromEntries(
  statusOutput
    .split(/\r?\n/)
    .map((line) => /^([A-Z_]+)="?(.*?)"?$/.exec(line.trim()))
    .filter(Boolean)
    .map((match) => [match[1], match[2]]),
);

const url = values.API_URL;
const secretKey = values.SECRET_KEY;
if (!url || !secretKey) {
  console.error('A `supabase status` nem adta meg az API_URL / SECRET_KEY értéket.');
  process.exit(1);
}
const { hostname } = new URL(url);
if (hostname !== '127.0.0.1' && hostname !== 'localhost') {
  console.error('Az integrációs teszt csak helyi Supabase ellen futhat.');
  process.exit(1);
}

const vitest = fileURLToPath(new URL('../node_modules/vitest/vitest.mjs', import.meta.url));
const result = spawnSync(
  process.execPath,
  [vitest, 'run', '--project', 'integration', ...process.argv.slice(2)],
  {
    stdio: 'inherit',
    env: {
      ...process.env,
      INTEGRATION_SUPABASE_URL: url,
      INTEGRATION_SUPABASE_SECRET_KEY: secretKey,
    },
  },
);
process.exit(result.status ?? 1);
