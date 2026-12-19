import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

const srcPath = fileURLToPath(new URL('./src', import.meta.url));
// A `server-only` csomag a Next.js szerveroldali fordításán kívül kivételt dob. A tesztekben
// a csomag saját üres változatát töltjük be (ugyanezt teszi a Next.js a `react-server` feltétellel).
const serverOnlyStubPath = fileURLToPath(
  new URL('./node_modules/server-only/empty.js', import.meta.url),
);

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@': srcPath, 'server-only': serverOnlyStubPath } },
  test: {
    projects: [
      {
        extends: true,
        test: { name: 'unit', environment: 'node', include: ['src/**/*.test.ts'] },
      },
      {
        extends: true,
        test: {
          name: 'dom',
          environment: 'jsdom',
          include: ['src/**/*.test.tsx'],
          setupFiles: ['./vitest.setup.ts'],
        },
      },
    ],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: [
        'src/**/*.test.{ts,tsx}',
        'src/**/test-helpers.ts',
        'src/**/test-fixtures.ts',
        'src/app/**',
        'src/components/ui/**',
      ],
      // A pénzügyi motor küszöbei (docs/phases/PHASE_05_FINANCIAL_CALCULATIONS.md, T-05-12).
      thresholds: {
        'src/domain/**': { lines: 95, branches: 90 },
      },
    },
  },
});
