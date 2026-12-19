import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

/**
 * Rétegszabályok (docs/04_SYSTEM_ARCHITECTURE.md 2. fejezet). A rétegek közötti importot az `@/` aliasszal kell írni,
 * így a szabály minden rétegátlépést felismer.
 */
const layerRule = (patterns, message) => ({
  'no-restricted-imports': ['error', { patterns: [{ group: patterns, message }] }],
});

const REACT_AND_NEXT = ['react', 'react/*', 'react-dom', 'react-dom/*', 'next', 'next/*'];
const PRESENTATION = ['@/app/*', '@/features/*', '@/components/*'];

const layerBoundaries = [
  {
    files: ['src/domain/**/*.ts'],
    rules: {
      ...layerRule(
        [
          '@/application/*',
          '@/infrastructure/*',
          '@/server/*',
          '@/lib/*',
          ...PRESENTATION,
          ...REACT_AND_NEXT,
          '@supabase/*',
          'zod',
          'server-only',
        ],
        'A domain réteg tiszta TypeScript: csak decimal.js-t és más domain-fájlt importálhat.',
      ),
      'no-restricted-globals': [
        'error',
        {
          name: 'fetch',
          message: 'A domain nem hívhat hálózatot – az adat a use case-en át érkezik.',
        },
        { name: 'process', message: 'A domain nem olvashat környezeti változót.' },
      ],
    },
  },
  {
    files: ['src/application/**/*.ts'],
    rules: layerRule(
      ['@/infrastructure/*', '@/server/*', ...PRESENTATION, ...REACT_AND_NEXT, '@supabase/*'],
      'Az application réteg nem függhet az infrastruktúrától és a megjelenítéstől (csak domain, portok, zod).',
    ),
  },
  {
    files: ['src/infrastructure/**/*.ts'],
    rules: layerRule(
      ['@/server/*', ...PRESENTATION],
      'Az infrastruktúra nem függhet a megjelenítéstől és a kompozíciós gyökértől.',
    ),
  },
  {
    files: ['src/server/**/*.ts'],
    rules: layerRule(
      ['@/features/*', '@/components/*'],
      'A kompozíciós gyökér (src/server) nem függhet a megjelenítési komponensektől.',
    ),
  },
  {
    // A src/proxy.ts szándékosan nincs itt: a Next.js-konvenció a src gyökerében várja, és közvetlenül
    // az infrastruktúra munkamenet-frissítőjét hívja (docs/phases/PHASE_04_CORE_ARCHITECTURE.md 12.8).
    files: ['src/app/**/*.{ts,tsx}', 'src/features/**/*.{ts,tsx}', 'src/components/**/*.{ts,tsx}'],
    rules: layerRule(
      ['@/infrastructure/*'],
      'A megjelenítés a src/server rétegen (container.ts, actions, auth) keresztül ér el adatot.',
    ),
  },
];

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  ...layerBoundaries,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    '.next/**',
    'out/**',
    'build/**',
    'next-env.d.ts',
    // Generált kimenetek: tesztlefedettség, Playwright-jelentés, adatbázistípusok (`npm run db:types`).
    'coverage/**',
    'playwright-report/**',
    'test-results/**',
    'src/infrastructure/db/database.types.ts',
  ]),
]);

export default eslintConfig;
