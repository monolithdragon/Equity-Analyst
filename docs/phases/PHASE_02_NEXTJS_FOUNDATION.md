# PHASE 02 – Next.js Foundation (mappastruktúra, layout, routing, hibaoldalak, tesztkeret)

| Mező | Érték |
|---|---|
| Fázis | 02 |
| Státusz | **REVIEW** (2026-12-19: minden ellenőrzés PASS; a commit a felhasználó jóváhagyására vár) |
| Becsült idő | 3–5 óra |
| Dokumentum állapota | Végrehajtva és a tényleges, lefuttatott kódhoz igazítva (2026-12-19). Eltérések: 18. fejezet „Végrehajtási eltérések”, [ADR-0012](../adr/ADR-0012-cache-components-enabled.md) |
| Backlog | T-02-01 … T-02-10 |

## 1. Fázis célja

Az alkalmazás **váza**: a rétegzett mappastruktúra, a gyökér-layout magyar nyelvvel, a főmenü minden oldala (helyőrzővel, DEMO-jelöléssel),
egységes hiba-, 404- és betöltési oldalak, a magyar formázó segédfüggvények, valamint a **tesztkeret** (Vitest + Testing Library + Playwright) az első tesztekkel.

## 2. Mit fogunk elkészíteni?

1. A célmappák: `src/domain`, `src/application`, `src/infrastructure`, `src/server`, `src/features`, `src/components/*`, `src/lib/format`, `e2e`.
2. Gyökér-layout (`lang="hu"`, metaadatok, rendszer-betűkészlet).
3. Útvonalcsoport `(app)` egyszerű oldalsávval és 7 oldallal: Áttekintés, Részvények, ETF-ek, Portfólió, Figyelőlista, Összehasonlítás, Beállítások.
4. `not-found.tsx`, `global-error.tsx`, `(app)/error.tsx`, `(app)/loading.tsx`.
5. `DemoBadge` és `PagePlaceholder` komponens.
6. Formázók: szám, százalék, pénz, rövidített nagy szám, dátum, időbélyeg (`hu-HU`).
7. Vitest (két projekt: `unit` – Node; `dom` – jsdom), Testing Library, Playwright; az első unit-, komponens- és E2E-tesztek.

## 3. Miért van szükség erre?

A navigáció és az oldalvázak révén már az elején látszik az alkalmazás szerkezete. A formázók minden későbbi fázisban kellenek: a magyar
számformátumot egy helyen kell megoldani, nem oldalanként. A tesztkeret nélkül a Phase 05 pénzügyi képletei nem ellenőrizhetők.

## 4. Előfeltételek

- A Phase 01 DONE: a `npm run dev`, `lint`, `typecheck` és `build` hibátlanul fut.
- A Git munkakönyvtár tiszta (`git status`: „nothing to commit”).

## 5. Szükséges programok és eszközök

Ugyanazok, mint a Phase 01-ben. Új csomagok (pontos verzióval, 2026-12-19):

| Csomag | Verzió | Szerep |
|---|---|---|
| `vitest` | 5.1.2 | Tesztfuttató |
| `vite` | 8.4.4 | A Vitest **peer-függősége** (külön telepíteni kell) |
| `@vitest/coverage-v8` | 5.1.2 | Lefedettségmérés |
| `@vitejs/plugin-react` | 6.3.1 | React/TSX a Vitestben |
| `jsdom` | 31.3.0 | Böngészőszimuláció |
| `@testing-library/react` | 16.3.3 | Komponenstesztek |
| `@testing-library/dom` | 10.4.2 | A Testing Library peer-függősége |
| `@testing-library/jest-dom` | 8.0.0 | DOM-ellenőrző függvények (`./vitest` belépési ponttal) |
| `@playwright/test` | 1.66.1 | E2E tesztek |

## 6. Új fogalmak magyarázata

| Fogalom | Magyarázat |
|---|---|
| **Layout** | Közös keret több oldal körül (pl. oldalsáv). A `layout.tsx` a mappájában és alatta minden oldalt körbevesz |
| **Útvonalcsoport `(app)`** | Zárójeles mappanév: rendszerezésre szolgál, az URL-ben **nem** jelenik meg (`src/app/(app)/stocks/page.tsx` → `/stocks`) |
| **`page.tsx`** | Egy URL tartalma |
| **`error.tsx` / `loading.tsx` / `not-found.tsx`** | Next.js-konvenciók: hiba esetén, betöltés közben, illetve nem létező oldalnál megjelenő tartalom |
| **`'use client'`** | A fájl Client Component: a böngészőben fut (pl. kattintást kezel). Az `error.tsx` mindig ilyen |
| **Metadata** | Az oldal címe és leírása (a böngészőfülön ez jelenik meg) |
| **`Intl.NumberFormat`** | A JavaScript beépített, nyelvfüggő számformázója |
| **NBSP** | Nem törhető szóköz (U+00A0): a magyar ezres tagolás ezt használja, hogy egy szám ne törjön két sorba |
| **Vitest-projekt** | A tesztek csoportja saját környezettel (Node vagy jsdom) |
| **E2E** | A Playwright egy valódi böngészőt vezérel, és végigkattintja az oldalakat |

## 7. A létrehozandó fájlok listája

| Fájl | Új / módosított |
|---|---|
| `src/app/layout.tsx`, `src/app/globals.css` | Módosított (teljes csere) |
| `src/app/page.tsx` | **Törlendő** (a `(app)/page.tsx` veszi át a `/` útvonalat; két `page.tsx` ugyanarra az URL-re buildhibát okozna) |
| `src/app/not-found.tsx`, `src/app/global-error.tsx` | Új |
| `src/app/(app)/layout.tsx`, `loading.tsx`, `error.tsx`, `page.tsx` | Új |
| `src/app/(app)/{stocks,etfs,portfolio,watchlist,compare,settings}/page.tsx` | Új (6 fájl) |
| `src/components/layout/navigation.ts` | Új |
| `src/components/feedback/demo-badge.tsx`, `page-placeholder.tsx`, `page-placeholder.test.tsx` | Új |
| `src/lib/format/constants.ts`, `numeric-input.ts`, `number.ts`, `percent.ts`, `money.ts`, `compact.ts`, `date.ts`, `index.ts`, `format.test.ts` | Új |
| `vitest.config.mts`, `vitest.setup.ts`, `playwright.config.ts` | Új |
| `e2e/navigation.spec.ts` | Új |
| `.gitkeep` fájlok az üres rétegmappákban | Új |
| `package.json` (`scripts`) | Módosított |

## 8. A fájlok és mappák pontos helye

```text
Equity Analyst\
├── e2e\navigation.spec.ts
├── playwright.config.ts · vitest.config.mts · vitest.setup.ts
└── src\
    ├── app\
    │   ├── layout.tsx · globals.css · not-found.tsx · global-error.tsx
    │   └── (app)\
    │       ├── layout.tsx · loading.tsx · error.tsx · page.tsx
    │       ├── stocks\page.tsx · etfs\page.tsx · portfolio\page.tsx
    │       └── watchlist\page.tsx · compare\page.tsx · settings\page.tsx
    ├── components\
    │   ├── layout\navigation.ts
    │   ├── feedback\demo-badge.tsx · page-placeholder.tsx · page-placeholder.test.tsx
    │   └── data-display\.gitkeep
    ├── lib\format\constants.ts · numeric-input.ts · number.ts · percent.ts · money.ts · compact.ts · date.ts · index.ts · format.test.ts
    ├── domain\.gitkeep · application\.gitkeep · infrastructure\.gitkeep
    └── server\.gitkeep · features\.gitkeep
```

## 9. Részletes, lépésenkénti útmutató

1. **Ellenőrizd a generált fájlokat:** nyisd meg a `src/app/page.tsx` fájlt. Ez a Next.js mintaoldala; ha nem módosítottad, törölhető („A” blokk). Ha módosítottad, előbb mentsd el máshová.
2. **Mappák létrehozása:** „A” blokk.
3. **Csomagok telepítése:** „B” blokk, majd `npm ls vitest vite @testing-library/react` – nincs peer-hiba.
4. **Playwright-böngésző letöltése:** „C” blokk (egyszeri, kb. 150 MB).
5. **Fájlok létrehozása** a 12. fejezet szerint, a felsorolás sorrendjében. Minden fájl teljes tartalmát másold be, és mentsd el pontosan a megadott útvonalra.
6. **`package.json` szkriptek** kiegészítése (12.15).
7. **Indítás:** `npm run dev` → kattints végig a bal oldali menün; minden oldalon a címsor és a „DEMO – nem valós adat” jelvény látszik. Írj be egy nem létező címet (pl. http://localhost:3000/nincs-ilyen): a magyar 404-oldal jelenik meg.
8. **Tesztek:** „D” blokk. Ha egy formázóteszt elbukik, először nézd meg a 18. fejezetet (ICU-eltérés).
9. **Commit:** „E” blokk.

## 10. Minden szükséges terminálparancs

Futtatási hely: a projekt gyökérmappája.

```powershell
# --- A) Mintaoldal törlése és mappák létrehozása ---
Remove-Item -LiteralPath ".\src\app\page.tsx"
$dirs = 'src\domain','src\application','src\infrastructure','src\server','src\features',
        'src\components\layout','src\components\data-display','src\components\feedback',
        'src\lib\format','src\app\(app)\stocks','src\app\(app)\etfs','src\app\(app)\portfolio',
        'src\app\(app)\watchlist','src\app\(app)\compare','src\app\(app)\settings','e2e'
foreach ($d in $dirs) { New-Item -ItemType Directory -Force -Path $d | Out-Null }
foreach ($d in 'src\domain','src\application','src\infrastructure','src\server','src\features','src\components\data-display') {
  New-Item -ItemType File -Force -Path (Join-Path $d '.gitkeep') | Out-Null
}

# --- B) Tesztcsomagok ---
npm install --save-dev --save-exact vitest@5.1.2 vite@8.4.4 @vitest/coverage-v8@5.1.2 @vitejs/plugin-react@6.3.1 jsdom@31.3.0 @testing-library/react@16.3.3 @testing-library/dom@10.4.2 @testing-library/jest-dom@8.0.0 @playwright/test@1.66.1
npm ls vitest vite @testing-library/react @playwright/test

# --- C) Playwright Chromium böngésző ---
npx playwright install chromium

# --- D) Ellenőrzés ---
npm run dev            # kézi kipróbálás, majd Ctrl + C
npm run test
npm run test:coverage
npm run test:e2e
npm run verify
npm run build

# --- E) Commit ---
git add .
git commit -m "feat: app skeleton, Hungarian formatters and test setup"
```

**CMD:** a mappák létrehozása: `mkdir src\domain` stb.; a `Remove-Item` helyett `del src\app\page.tsx`. **Bash:** `rm src/app/page.tsx`, `mkdir -p src/domain …`, `touch src/domain/.gitkeep`.

## 11. A terminálparancsok részletes magyarázata

| Parancs | Magyarázat |
|---|---|
| `New-Item -ItemType Directory -Force` | Mappát hoz létre; a `-Force` miatt nem hibázik, ha már létezik |
| `.gitkeep` | Üres fájl: a Git üres mappát nem tárol, így a mappa „láthatóvá” válik |
| `npm install --save-dev --save-exact …` | Fejlesztői függőségként, pontos verzióval telepít (élesben nem kell) |
| `npx playwright install chromium` | Letölti a Playwright által vezérelt Chromium böngészőt |
| `npm run test` | `vitest run`: minden unit- és komponensteszt egyszer lefut |
| `npm run test:coverage` | Lefedettségi riport a `coverage/` mappába (megnyitás: `coverage\index.html`) |
| `npm run test:e2e` | Elindítja a fejlesztői szervert a 3100-as porton, és lefuttatja a böngészőteszteket |
| `npm run verify` | lint + typecheck + unit tesztek egyben – minden fázis végén kötelező |

## 12. A szükséges kód

### 12.1. `src/app/globals.css` (teljes csere)

```css
@import 'tailwindcss';

:root {
  font-family:
    system-ui,
    -apple-system,
    'Segoe UI',
    sans-serif;
}

/* Táblázatokban és tengelyeken a számjegyek azonos szélességűek, így pontosan egymás alá kerülnek. */
.tabular-nums {
  font-variant-numeric: tabular-nums;
}
```

### 12.2. `src/app/layout.tsx` (teljes csere)

```tsx
import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'Equity Analyst', template: '%s · Equity Analyst' },
  description: 'Személyes részvény-, ETF- és portfólióelemző',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="hu">
      <body className="min-h-dvh bg-neutral-50 text-neutral-900 antialiased">{children}</body>
    </html>
  );
}
```

### 12.3. `src/components/layout/navigation.ts`

```ts
export interface NavigationItem {
  href: string;
  label: string;
  description: string;
}

/** A főmenü egyetlen forrása: az oldalsáv, a mobilmenü és az E2E teszt is ezt használja. */
export const MAIN_NAVIGATION: readonly NavigationItem[] = [
  {
    href: '/',
    label: 'Áttekintés',
    description: 'Portfólió, figyelmeztetések és piaci összefoglaló.',
  },
  {
    href: '/stocks',
    label: 'Részvények',
    description: 'Részvények keresése és részletes elemzése.',
  },
  {
    href: '/etfs',
    label: 'ETF-ek',
    description: 'ETF-ek összetétele, költségei és teljesítménye.',
  },
  {
    href: '/portfolio',
    label: 'Portfólió',
    description: 'Saját befektetések, tranzakciók és hozamok.',
  },
  { href: '/watchlist', label: 'Figyelőlista', description: 'Követett részvények és ETF-ek.' },
  { href: '/compare', label: 'Összehasonlítás', description: 'Instrumentumok egymás mellett.' },
  { href: '/settings', label: 'Beállítások', description: 'Alapdeviza, téma, adatforrások.' },
];
```

### 12.4. `src/components/feedback/demo-badge.tsx`

```tsx
interface DemoBadgeProps {
  kind?: 'DEMO' | 'MOCK';
}

const LABELS: Record<NonNullable<DemoBadgeProps['kind']>, string> = {
  DEMO: 'DEMO – nem valós adat',
  MOCK: 'MOCK – tesztadat',
};

export function DemoBadge({ kind = 'DEMO' }: DemoBadgeProps) {
  return (
    <span
      data-testid="demo-badge"
      className="inline-flex items-center rounded-md border border-amber-500 bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-900"
    >
      {LABELS[kind]}
    </span>
  );
}
```

### 12.5. `src/components/feedback/page-placeholder.tsx`

```tsx
import { DemoBadge } from './demo-badge';

interface PagePlaceholderProps {
  title: string;
  description: string;
  plannedPhase: string;
}

export function PagePlaceholder({ title, description, plannedPhase }: PagePlaceholderProps) {
  return (
    <section aria-labelledby="page-title" className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 id="page-title" className="text-2xl font-semibold">
          {title}
        </h1>
        <DemoBadge />
      </div>
      <p className="text-neutral-600">{description}</p>
      <p className="text-sm text-neutral-500">
        Ez az oldal a Phase {plannedPhase} során készül el. Jelenleg csak a váz látható.
      </p>
    </section>
  );
}
```

### 12.6. `src/app/(app)/layout.tsx` (ideiglenes váz – a Phase 03 AppShellre cseréli)

```tsx
import Link from 'next/link';
import type { ReactNode } from 'react';
import { MAIN_NAVIGATION } from '@/components/layout/navigation';

interface AppLayoutProps {
  children: ReactNode;
}

/** Ideiglenes váz: a Phase 03 AppShell komponensre cseréli. */
export default function AppLayout({ children }: Readonly<AppLayoutProps>) {
  return (
    <div className="flex min-h-dvh">
      <nav aria-label="Főmenü" className="w-60 shrink-0 border-r border-neutral-200 bg-white p-4">
        <p className="mb-6 text-lg font-semibold">Equity Analyst</p>
        <ul className="space-y-1">
          {MAIN_NAVIGATION.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                className="block rounded-md px-3 py-2 text-sm hover:bg-neutral-100"
              >
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <main id="main-content" className="flex-1 p-8">
        {children}
      </main>
    </div>
  );
}
```

### 12.7. Oldalak

`src/app/(app)/page.tsx`:
```tsx
import type { Metadata } from 'next';
import { PagePlaceholder } from '@/components/feedback/page-placeholder';

export const metadata: Metadata = { title: 'Áttekintés' };

export default function DashboardPage() {
  return (
    <PagePlaceholder
      title="Áttekintés"
      description="Portfólió, figyelmeztetések és piaci összefoglaló."
      plannedPhase="11"
    />
  );
}
```

A másik hat oldal **ugyanezt a mintát** követi; csak a komponens neve, a `title` és a `plannedPhase` változik:

| Fájl | Komponensnév | `title` | `description` | `plannedPhase` |
|---|---|---|---|---|
| `src/app/(app)/stocks/page.tsx` | `StocksPage` | Részvények | Részvények keresése és részletes elemzése. | 07 |
| `src/app/(app)/etfs/page.tsx` | `EtfsPage` | ETF-ek | ETF-ek összetétele, költségei és teljesítménye. | 09 |
| `src/app/(app)/portfolio/page.tsx` | `PortfolioPage` | Portfólió | Saját befektetések, tranzakciók és hozamok. | 11 |
| `src/app/(app)/watchlist/page.tsx` | `WatchlistPage` | Figyelőlista | Követett részvények és ETF-ek. | 11 |
| `src/app/(app)/compare/page.tsx` | `ComparePage` | Összehasonlítás | Instrumentumok egymás mellett. | 09 |
| `src/app/(app)/settings/page.tsx` | `SettingsPage` | Beállítások | Alapdeviza, téma, adatforrások. | 03 |

Példa – `src/app/(app)/stocks/page.tsx`:
```tsx
import type { Metadata } from 'next';
import { PagePlaceholder } from '@/components/feedback/page-placeholder';

export const metadata: Metadata = { title: 'Részvények' };

export default function StocksPage() {
  return (
    <PagePlaceholder
      title="Részvények"
      description="Részvények keresése és részletes elemzése."
      plannedPhase="07"
    />
  );
}
```

### 12.8. `src/app/(app)/loading.tsx`

```tsx
export default function AppLoading() {
  return (
    <div role="status" aria-live="polite" className="space-y-3">
      <div className="h-8 w-48 animate-pulse rounded bg-neutral-200" />
      <div className="h-4 w-96 max-w-full animate-pulse rounded bg-neutral-200" />
      <span className="sr-only">Betöltés…</span>
    </div>
  );
}
```

### 12.9. `src/app/(app)/error.tsx`

```tsx
'use client';

import { useEffect } from 'react';

/**
 * Next.js 16.5: a hibahatár propjai `error` (típusa `unknown`) és `retry`.
 * A `retry()` újra lekéri és újra megjeleníti a szegmenst (a régebbi `reset()` ezt nem teszi meg).
 */
interface AppErrorProps {
  error: unknown;
  retry: () => void;
}

function getDigest(error: unknown): string | null {
  if (error instanceof Error && 'digest' in error && typeof error.digest === 'string') {
    return error.digest;
  }
  return null;
}

export default function AppError({ error, retry }: AppErrorProps) {
  useEffect(() => {
    // A részletes hiba a böngésző konzoljába kerül; a felhasználó csak érthető üzenetet lát.
    console.error(error);
  }, [error]);

  const digest = getDigest(error);

  return (
    <section role="alert" className="space-y-4">
      <h1 className="text-xl font-semibold">Hiba történt az oldal betöltése közben</h1>
      <p className="text-neutral-600">
        Próbáld újra. Ha a hiba ismétlődik, nézd meg a terminál naplóját.
      </p>
      {digest ? <p className="text-xs text-neutral-500">Hibakód: {digest}</p> : null}
      <button
        type="button"
        onClick={() => retry()}
        className="rounded-md bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-700"
      >
        Újrapróbálás
      </button>
    </section>
  );
}
```

> Ellenőrizve (2026-12-19, `node_modules/next/dist/docs/app/api-reference/file-conventions/error.md`): a Next.js 16.5-ben a javasolt prop a **`retry`** (újra lekéri és megjeleníti a szegmenst); a `reset` csak a hibaállapotot törli. Az `error` típusa `unknown`, ezért a `digest` olvasása előtt szűkíteni kell.

### 12.10. `src/app/global-error.tsx`

```tsx
'use client';

interface GlobalErrorProps {
  error: unknown;
  retry: () => void;
}

function getDigest(error: unknown): string | null {
  if (error instanceof Error && 'digest' in error && typeof error.digest === 'string') {
    return error.digest;
  }
  return null;
}

/**
 * Akkor jelenik meg, ha maga a gyökér-layout hibázik – ezért saját <html> és <body> kell,
 * és a globals.css stílusai itt nem érvényesek (ezért inline stílus).
 * A `metadata` export itt nem támogatott, ezért a React <title> elemét használjuk.
 */
export default function GlobalError({ error, retry }: GlobalErrorProps) {
  const digest = getDigest(error);

  return (
    <html lang="hu">
      <body style={{ fontFamily: 'system-ui, sans-serif', padding: 32 }}>
        <title>Váratlan hiba · Equity Analyst</title>
        <h1>Váratlan hiba történt</h1>
        <p>Az alkalmazás nem tudta megjeleníteni az oldalt.</p>
        {digest ? <p>Hibakód: {digest}</p> : null}
        <button type="button" onClick={() => retry()}>
          Újrapróbálás
        </button>
      </body>
    </html>
  );
}
```

### 12.11. `src/app/not-found.tsx`

```tsx
import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="mx-auto max-w-xl p-8 text-center">
      <h1 className="text-2xl font-semibold">Az oldal nem található (404)</h1>
      <p className="mt-2 text-neutral-600">A keresett oldal nem létezik, vagy áthelyezték.</p>
      <Link href="/" className="mt-6 inline-block underline">
        Vissza az áttekintéshez
      </Link>
    </main>
  );
}
```

### 12.12. Formázók – `src/lib/format/`

`constants.ts`:
```ts
export const LOCALE = 'hu-HU';
/** Valódi tipográfiai mínuszjel (U+2212) – jobban olvasható, mint a kötőjel. */
export const MINUS_SIGN = '\u2212';
export const NBSP = '\u00a0';
```

`numeric-input.ts`:
```ts
import { MINUS_SIGN } from './constants';

/**
 * A formázók számot vagy decimális SZÖVEGET fogadnak (pl. "1234.5678").
 * A szöveg pontosan formázódik (nincs lebegőpontos kerekítési hiba) – a Decimal értékek így érkeznek majd.
 * FIGYELEM: a formázók csak megjelenítésre valók, számításra soha.
 */
export type NumericInput = number | string;

const DECIMAL_STRING = /^-?\d+(\.\d+)?$/;

export function toFormattable(value: NumericInput): number | Intl.StringNumericLiteral {
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      throw new RangeError('A formázandó szám nem véges (NaN vagy végtelen).');
    }
    return value;
  }
  if (!DECIMAL_STRING.test(value)) {
    throw new RangeError(`Érvénytelen decimális szöveg: "${value}"`);
  }
  return value as Intl.StringNumericLiteral;
}

export function withTypographicMinus(text: string): string {
  return text.replaceAll('-', MINUS_SIGN);
}
```

`number.ts`:
```ts
import { LOCALE } from './constants';
import { type NumericInput, toFormattable, withTypographicMinus } from './numeric-input';

export interface FormatNumberOptions {
  decimals?: number;
  signDisplay?: 'auto' | 'exceptZero' | 'never';
}

export function formatNumber(value: NumericInput, options: FormatNumberOptions = {}): string {
  const { decimals = 2, signDisplay = 'auto' } = options;
  const formatter = new Intl.NumberFormat(LOCALE, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
    useGrouping: 'always',
    signDisplay,
  });
  return withTypographicMinus(formatter.format(toFormattable(value)));
}
```

`percent.ts`:
```ts
import { LOCALE } from './constants';
import type { FormatNumberOptions } from './number';
import { type NumericInput, toFormattable, withTypographicMinus } from './numeric-input';

/** A bemenet TÖRT (0.1234 = 12,34%). */
export function formatPercent(fraction: NumericInput, options: FormatNumberOptions = {}): string {
  const { decimals = 2, signDisplay = 'auto' } = options;
  const formatter = new Intl.NumberFormat(LOCALE, {
    style: 'percent',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
    useGrouping: 'always',
    signDisplay,
  });
  return withTypographicMinus(formatter.format(toFormattable(fraction)));
}
```

`money.ts`:
```ts
import { LOCALE } from './constants';
import { type NumericInput, toFormattable, withTypographicMinus } from './numeric-input';

/** Megjelenítési tizedesjegyek; ami nincs a listában, az 2 tizedest kap. */
const CURRENCY_DECIMALS: Readonly<Record<string, number>> = { HUF: 0, JPY: 0, KRW: 0 };

export function currencyDecimals(currency: string): number {
  return CURRENCY_DECIMALS[currency] ?? 2;
}

export function formatMoney(
  value: NumericInput,
  currency: string,
  options: { decimals?: number } = {},
): string {
  const code = currency.toUpperCase();
  if (!/^[A-Z]{3}$/.test(code)) {
    throw new RangeError(`Érvénytelen pénznemkód: "${currency}"`);
  }
  const decimals = options.decimals ?? currencyDecimals(code);
  const formatter = new Intl.NumberFormat(LOCALE, {
    style: 'currency',
    currency: code,
    currencyDisplay: code === 'HUF' ? 'symbol' : 'code',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
    useGrouping: 'always',
  });
  return withTypographicMinus(formatter.format(toFormattable(value)));
}
```

`compact.ts`:
```ts
import { NBSP } from './constants';
import { formatNumber } from './number';
import type { NumericInput } from './numeric-input';

const SCALES = [
  { divisor: 1e12, suffix: 'e Mrd' },
  { divisor: 1e9, suffix: 'Mrd' },
  { divisor: 1e6, suffix: 'M' },
  { divisor: 1e3, suffix: 'e' },
] as const;

/** Rövidített nagy szám (pl. 1,23 Mrd). Csak megjelenítésre: a skála kiválasztása számmal történik. */
export function formatCompact(value: NumericInput, decimals = 2): string {
  const numeric = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(numeric)) {
    throw new RangeError('A formázandó szám nem véges.');
  }
  const scale = SCALES.find((s) => Math.abs(numeric) >= s.divisor);
  if (!scale) {
    return formatNumber(value, { decimals: 0 });
  }
  return `${formatNumber(numeric / scale.divisor, { decimals })}${NBSP}${scale.suffix}`;
}
```

`date.ts`:
```ts
import { LOCALE } from './constants';

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/** "2026-12-19" → "2026. 12. 19." (időzóna-eltolás nélkül) */
export function formatDate(isoDate: string): string {
  if (!DATE_ONLY.test(isoDate)) {
    throw new RangeError(`Érvénytelen dátum (ÉÉÉÉ-HH-NN kell): "${isoDate}"`);
  }
  const date = new Date(`${isoDate}T00:00:00Z`);
  // A JavaScript a nem létező napot (pl. 2026-02-30) csendben továbbgörgeti (→ 03-02), ezért
  // a visszaalakított dátumnak pontosan egyeznie kell a bemenettel.
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== isoDate) {
    throw new RangeError(`Nem létező dátum: "${isoDate}"`);
  }
  return new Intl.DateTimeFormat(LOCALE, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone: 'UTC',
  }).format(date);
}

/** ISO időbélyeg → helyi (alapértelmezés: budapesti) dátum és idő. */
export function formatDateTime(isoTimestamp: string, timeZone = 'Europe/Budapest'): string {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) {
    throw new RangeError(`Érvénytelen időbélyeg: "${isoTimestamp}"`);
  }
  return new Intl.DateTimeFormat(LOCALE, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    timeZone,
  }).format(date);
}
```

`index.ts`:
```ts
export { formatCompact } from './compact';
export { formatDate, formatDateTime } from './date';
export { currencyDecimals, formatMoney } from './money';
export { formatNumber, type FormatNumberOptions } from './number';
export type { NumericInput } from './numeric-input';
export { formatPercent } from './percent';
```

### 12.13. Tesztek

`src/lib/format/format.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { NBSP } from './constants';
import {
  formatCompact,
  formatDate,
  formatDateTime,
  formatMoney,
  formatNumber,
  formatPercent,
} from './index';

describe('formatNumber', () => {
  it('ezres tagolás nem törhető szóközzel, tizedesvessző', () => {
    expect(formatNumber(1234567.891)).toBe(`1${NBSP}234${NBSP}567,89`);
  });
  it('négyjegyű számot is tagol', () => {
    expect(formatNumber(1234, { decimals: 0 })).toBe(`1${NBSP}234`);
  });
  it('félúton felfelé kerekít', () => {
    expect(formatNumber('1.005', { decimals: 2 })).toBe('1,01');
  });
  it('a decimális szöveg 17 értékes jegy felett is pontos (a szám nem!)', () => {
    const g = NBSP;
    expect(formatNumber('12345678901234567.89')).toBe(`12${g}345${g}678${g}901${g}234${g}567,89`);
    // A JavaScript-szám (double) csak ~17 értékes jegyet tárol, ezért a vége elveszik:
    expect(formatNumber(12345678901234567.89)).toBe(`12${g}345${g}678${g}901${g}234${g}568,00`);
  });
  it('negatív számnál valódi mínuszjel', () => {
    expect(formatNumber(-5.2, { decimals: 1 })).toBe('\u22125,2');
  });
  it('érvénytelen bemenetre hibát dob', () => {
    expect(() => formatNumber('abc')).toThrow(RangeError);
    expect(() => formatNumber(Number.NaN)).toThrow(RangeError);
  });
});

describe('formatPercent', () => {
  it('tört → százalék', () => {
    expect(formatPercent(0.1234)).toBe('12,34%');
  });
  it('negatív és előjeles', () => {
    expect(formatPercent(-0.052)).toBe('\u22125,20%');
    expect(formatPercent(0.05, { signDisplay: 'exceptZero' })).toBe('+5,00%');
  });
});

describe('formatMoney', () => {
  it('HUF tizedes nélkül, Ft jellel', () => {
    expect(formatMoney(1234567, 'HUF')).toBe(`1${NBSP}234${NBSP}567${NBSP}Ft`);
  });
  it('USD kóddal, két tizedessel', () => {
    expect(formatMoney(1234.5, 'USD')).toBe(`1${NBSP}234,50${NBSP}USD`);
  });
  it('kisbetűs kódot elfogad, érvénytelent elutasít', () => {
    expect(formatMoney('10', 'eur')).toBe(`10,00${NBSP}EUR`);
    expect(() => formatMoney(1, 'US')).toThrow(RangeError);
  });
});

describe('formatCompact', () => {
  it('milliárd és ezer', () => {
    expect(formatCompact(1234567890)).toBe(`1,23${NBSP}Mrd`);
    expect(formatCompact(999)).toBe('999');
  });
});

describe('formatDate / formatDateTime', () => {
  it('dátum magyar formátumban', () => {
    expect(formatDate('2026-12-19')).toBe('2026. 12. 19.');
  });
  it('időbélyeg budapesti idő szerint (télen UTC+1)', () => {
    expect(formatDateTime('2026-12-19T15:04:00Z')).toBe('2026. 12. 19. 16:04');
  });
  it('érvénytelen dátum', () => {
    expect(() => formatDate('2026-13-45')).toThrow(RangeError);
    expect(() => formatDate('19/12/2026')).toThrow(RangeError);
  });
  it('nem létező nap (a JavaScript továbbgörgetné március 2-ra)', () => {
    expect(() => formatDate('2026-02-30')).toThrow(RangeError);
  });
});
```

`src/components/feedback/page-placeholder.test.tsx`:
```tsx
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PagePlaceholder } from './page-placeholder';

describe('PagePlaceholder', () => {
  it('megjeleníti a címet, a leírást és a DEMO jelvényt', () => {
    render(<PagePlaceholder title="Részvények" description="Leírás" plannedPhase="07" />);
    expect(screen.getByRole('heading', { level: 1, name: 'Részvények' })).toBeInTheDocument();
    expect(screen.getByText('Leírás')).toBeInTheDocument();
    expect(screen.getByTestId('demo-badge')).toHaveTextContent('DEMO');
  });
});
```

`e2e/navigation.spec.ts`:
```ts
import { expect, test } from '@playwright/test';

const PAGES = [
  { path: '/', heading: 'Áttekintés' },
  { path: '/stocks', heading: 'Részvények' },
  { path: '/etfs', heading: 'ETF-ek' },
  { path: '/portfolio', heading: 'Portfólió' },
  { path: '/watchlist', heading: 'Figyelőlista' },
  { path: '/compare', heading: 'Összehasonlítás' },
  { path: '/settings', heading: 'Beállítások' },
] as const;

for (const target of PAGES) {
  test(`betölt: ${target.heading}`, async ({ page }) => {
    await page.goto(target.path);
    await expect(page.getByRole('heading', { level: 1, name: target.heading })).toBeVisible();
    await expect(page.getByTestId('demo-badge')).toBeVisible();
    await expect(page).toHaveTitle(new RegExp(target.heading));
  });
}

test('ismeretlen útvonal → magyar 404 oldal', async ({ page }) => {
  await page.goto('/nincs-ilyen-oldal');
  await expect(page.getByRole('heading', { name: /nem található/ })).toBeVisible();
});
```

### 12.14. Tesztkonfiguráció

`vitest.config.mts`:
```ts
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

const srcPath = fileURLToPath(new URL('./src', import.meta.url));

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@': srcPath } },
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
      exclude: ['src/**/*.test.{ts,tsx}', 'src/app/**', 'src/components/ui/**'],
    },
  },
});
```

`vitest.setup.ts`:
```ts
import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// Minden teszt után eltávolítjuk a megjelenített komponenseket, hogy a tesztek ne zavarják egymást.
afterEach(() => {
  cleanup();
});
```

`playwright.config.ts`:
```ts
import { defineConfig, devices } from '@playwright/test';

const PORT = 3100;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    locale: 'hu-HU',
    timezoneId: 'Europe/Budapest',
    trace: 'on-first-retry',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `npm run dev -- --port ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
```

### 12.15. `package.json` – kiegészített `"scripts"`

```json
{
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "eslint .",
    "typecheck": "next typegen && tsc --noEmit",
    "format": "prettier --write .",
    "format:check": "prettier --check .",
    "test": "vitest run",
    "test:watch": "vitest",
    "test:coverage": "vitest run --coverage",
    "test:e2e": "playwright test",
    "verify": "npm run lint && npm run typecheck && npm run test"
  }
}
```

## 13. A kód részletes, kezdőknek szóló magyarázata

- **`layout.tsx` (gyökér):** minden oldal közös HTML-kerete. A `lang="hu"` jelzi a böngészőnek és a képernyőolvasónak, hogy magyar a szöveg. A `metadata.title.template` miatt a böngészőfül így jelenik meg: „Részvények · Equity Analyst”.
- **`(app)/layout.tsx`:** az oldalsáv. A `MAIN_NAVIGATION.map(...)` a menülista minden eleméből egy linket (`<Link>`) készít. A `Link` oldalfrissítés nélkül navigál.
- **`navigation.ts`:** egyetlen hely a menüpontoknak (DRY). Ha új menüpont kell, csak itt módosítunk.
- **`PagePlaceholder` és `DemoBadge`:** ideiglenes oldaltartalom, amely jól láthatóan jelzi, hogy még nincs valós adat (a követelmény szerint a mock adatot DEMO/MOCK jelöléssel kell mutatni).
- **`error.tsx`:** ha egy oldal hibát dob, ez jelenik meg helyette. A `retry()` újra lekéri és újra megjeleníti az oldalt. Azért `'use client'`, mert gombkattintást kezel.
- **`global-error.tsx`:** a legvégső tartalék; saját `<html>`-t ad, mert ilyenkor a gyökér-layout sem működik.
- **Formázók:** a `toFormattable` ellenőrzi a bemenetet (szám vagy decimális szöveg), és hibát dob, ha érvénytelen. Így egy hibás adat nem jelenik meg csendben „NaN”-ként. A `useGrouping: 'always'` miatt a négyjegyű számok is tagolódnak, így a táblázat egységes. A teszt megmutatja, miért adjuk át a pénzügyi értéket **szövegként**: a JavaScript-szám csak kb. 17 értékes jegyet tárol, így a `12345678901234567.89` számként `…568,00`-ra torzul, szövegként pontosan `…567,89` marad. (A korábbi terv a `1.005` példát hozta, de a mérés szerint az `Intl` azt számként is helyesen `1,01`-re kerekíti.) A `formatDate` a nem létező napot (pl. `2026-02-30`) is elutasítja – a JavaScript ezt különben csendben március 2-ra görgetné.
- **`vitest.config.mts`:** két tesztcsoport (az `.mts` kiterjesztés jelzi, hogy ES-modul – a Vite így nem ad figyelmeztetést). A `.test.ts` fájlok Node-ban futnak (gyors, böngésző nélkül), a `.test.tsx` fájlok szimulált böngészőben (jsdom). A `@` alias ugyanaz, mint a Next.js-ben (`@/lib/format`).
- **`playwright.config.ts`:** a tesztek előtt elindítja a fejlesztői szervert a 3100-as porton, majd egy valódi Chromiummal végigmegy az oldalakon, magyar nyelvi és budapesti időzóna-beállítással.

## 14. A komponensek közötti kapcsolat

```text
src/app/layout.tsx (html lang="hu")
  └── src/app/(app)/layout.tsx ── használja ──► components/layout/navigation.ts
        ├── (app)/page.tsx, stocks/page.tsx, … ── használja ──► components/feedback/page-placeholder.tsx ──► demo-badge.tsx
        ├── (app)/loading.tsx  (betöltés közben)
        └── (app)/error.tsx    (hiba esetén)
src/lib/format/* ── a Phase 03-tól minden adatmegjelenítő komponens használja
vitest.config.mts ──► src/**/*.test.ts(x) ; playwright.config.ts ──► e2e/*.spec.ts
```

## 15. A hibakezelés

- Az oldalak hibáit az `error.tsx` fogja meg, a gyökérszintű hibákat a `global-error.tsx`.
- A nem létező útvonalat a `not-found.tsx` kezeli.
- A formázók érvénytelen bemenetre `RangeError`-t dobnak. A hívó (komponens) a Phase 03-tól a hiányzó adatot **nem** küldi a formázónak, hanem a `MissingValue` komponenst jeleníti meg.

## 16. Tesztelési útmutató

| # | Teszt | Parancs | Elvárt |
|---|---|---|---|
| 1 | Formázók (16 eset) | `npm run test` | `unit` projekt: PASS |
| 2 | PagePlaceholder | `npm run test` | `dom` projekt: PASS |
| 3 | Navigáció + 404 (8 eset) | `npm run test:e2e` | 8 passed |
| 4 | Lint + típus + unit | `npm run verify` | hiba nélkül |
| 5 | Build | `npm run build` | sikeres; a listában szerepel a `/`, `/stocks` … `/settings` |
| 6 | Kézi | böngésző | minden menüpont működik, a DEMO jelvény látszik |

## 17. A várt eredmény

- Hét működő oldal közös oldalsávval, magyar címekkel és DEMO-jelöléssel; magyar 404- és hibaoldal.
- A `npm run verify` és a `npm run test:e2e` zöld.
- A formázók a teljes alkalmazásban használhatók.

## 18. Gyakori hibák és megoldásuk

| Hiba | Ok | Megoldás |
|---|---|---|
| `You cannot have two parallel pages that resolve to the same path` | A `src/app/page.tsx` nem lett törölve | Töröld (9. fejezet, 1. lépés) |
| `Cannot find module '@/components/…'` | Hibás útvonal vagy fájlnév | Ellenőrizd a fájl helyét és nevét (kis-/nagybetű!) |
| Formázóteszt-eltérés pl. a szóköz típusában | A Node.js ICU-adatai eltérhetnek | Írasd ki a tényleges értéket: `console.log(JSON.stringify(formatMoney(1234.5,'USD')))`, majd **jelezd**; a tesztet csak indoklással lehet módosítani |
| `Error: Cannot find package 'vite'` | A Vitest peer-függősége hiányzik | `npm install -D --save-exact vite@8.4.4` |
| `browserType.launch: Executable doesn't exist` | A Playwright böngésző nincs letöltve | `npx playwright install chromium` |
| `toBeInTheDocument is not a function` | A `vitest.setup.ts` nem töltődik be | Ellenőrizd a `setupFiles` beállítást a `dom` projektben |
| E2E időtúllépés az indulásnál | Lassú első fordítás | Futtasd újra; a `timeout` 120 s |

**Végrehajtási eltérések (2026-12-19, tény):**

| # | Terv | Tényleges | Ok |
|---|---|---|---|
| 1 | `error.tsx` / `global-error.tsx`: `reset`, `error: Error & { digest?: string }` | `retry`, `error: unknown` + `getDigest()` szűkítés | A Next.js 16.5 helyi dokumentációja (`error.md`) |
| 2 | Gyökér-layout saját `RootLayoutProps` interfésszel | A generált `LayoutProps<'/'>` típus | A Phase 01 óta így használt, `next typegen` által ellenőrzött minta |
| 3 | Oldalsáv felirata „Stock &amp; ETF Analyzer” | „Equity Analyst” | A projekt átnevezése (lásd DEVELOPMENT_LOG) kimaradt ebből a kódrészletből |
| 4 | `formatNumber(1.005)` → `'1,00'` teszt | Helyette a 17 értékes jegy feletti pontosság tesztje | Mérés: az `Intl` a `1.005` számot is `1,01`-re kerekíti; a teszt első futása **FAIL** volt |
| 5 | `formatDate` csak `NaN`-t ellenőriz | Visszaalakítási ellenőrzés + új teszt (`2026-02-30`) | Mérés: a Node `2026-03-02`-t adott – csendes adathiba lett volna |
| 6 | `vitest.config.ts` | `vitest.config.mts` | A Vite 8 figyelmeztetett: ESM-szintaxis CommonJS-ként betöltött fájlban |
| 7 | `typecheck`: `tsc --noEmit` | `next typegen && tsc --noEmit` (változatlan) | A Phase 01 óta ez a működő szkript |
| 8 | – | Az E2E teszt a DEMO jelvényt is ellenőrzi minden oldalon | A 16. fejezet 6. pontjának automatizálása |
| 9 | `cacheComponents` / `partialPrefetching` átnézése | Bekapcsolva marad | [ADR-0012](../adr/ADR-0012-cache-components-enabled.md) |


## 19. Ellenőrzőlista

- [x] A `src/app/page.tsx` törölve, a `(app)/page.tsx` adja a `/` oldalt.
- [x] Mind a 7 menüpont és a 404-oldal működik.
- [x] A rétegmappák léteznek (`.gitkeep`).
- [x] A formázók és a tesztjeik elkészültek.
- [x] `npm run verify`, `npm run test:e2e`, `npm run build`: PASS.
- [ ] Commit elkészült.

## 20. Definition of Done

A 19. fejezet minden pontja teljesül; a tesztek ténylegesen lefutottak és PASS státuszúak; a `docs/project/` állapotdokumentumok frissültek; a felhasználó megkapta a fáziszáró összefoglalót.

## 21. A következő fázis előkészítése

- Olvasd el: [PHASE_03_UI_UX_FOUNDATION.md](PHASE_03_UI_UX_FOUNDATION.md) és a [09_UI_UX_DESIGN.md](../09_UI_UX_DESIGN.md) 2. fejezetét (tokenek).
- A Phase 03 a `(app)/layout.tsx` ideiglenes oldalsávját AppShellre cseréli.
