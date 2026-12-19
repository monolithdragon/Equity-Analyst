# PHASE 03 – UI/UX Foundation (design system, sötét/világos mód, alapkomponensek)

| Mező | Érték |
|---|---|
| Fázis | 03 |
| Státusz | **REVIEW** (2026-12-19: minden ellenőrzés PASS; a commit a felhasználó jóváhagyására vár) |
| Becsült idő | 5–8 óra |
| Dokumentum állapota | Végrehajtva és a tényleges, lefuttatott kódhoz igazítva (2026-12-19). Eltérések: 18. fejezet „Végrehajtási eltérések”, [ADR-0013](../adr/ADR-0013-shadcn-radix-nova-and-cn.md). Igazságforrás: a `src/` tényleges fájljai |
| Backlog | T-03-01 … T-03-12 |
| Kapcsolódó | [09_UI_UX_DESIGN.md](../09_UI_UX_DESIGN.md) |

## 1. Fázis célja

Egységes, professzionális **design system**: színtokenek (UI, állapot, nyereség/veszteség, grafikonpaletta), sötét/világos/rendszer téma,
AppShell (oldalsáv, felső sáv, mobilmenü), valamint újrahasznosítható adatmegjelenítő és visszajelző komponensek, és egy DEMO-adatos dashboard-elrendezés.

## 2. Mit fogunk elkészíteni?

- shadcn/ui inicializálása és az alapkomponensek (Button, Card, Badge, Input, Label, Select, Tabs, Table, Tooltip, Popover, Dialog, Sheet, DropdownMenu, Separator, Skeleton, Command, Sonner, ToggleGroup).
- Tokenek a `globals.css`-ben, Tailwind-osztályként is (`bg-surface`, `text-ink-muted`, `text-gain`, `text-loss`, `bg-series-1` …).
- `ThemeProvider` + `ThemeToggle` (Világos / Sötét / Rendszer).
- `AppShell`, `SidebarNav` (aktív menüpont jelöléssel), `Topbar`, `MobileNav`, „Ugrás a tartalomra” link.
- Adatmegjelenítők: `MissingValue`, `DeltaValue`, `ValueWithStatus`, `ProvenanceBadge`, `StatTile`, `PageHeader`, `ChartContainer` (grafikon/táblázat váltóval).
- Visszajelzők: `DemoBadge` (tokenekkel), `EmptyState`, `ErrorState`, `LoadingSkeleton`.
- DEMO dashboard: hero-érték, KPI-sor, demó portfólió-értékgrafikon (Recharts) táblázatnézettel, legjobb/legrosszabb pozíciók, figyelmeztetések.

## 3. Miért van szükség erre?

A későbbi elemzőoldalak (Phase 07–11) rengeteg adatot mutatnak. Ha minden oldal saját színeket és saját „hiányzó adat” megoldást használna,
az alkalmazás következetlen és félrevezető lenne. A közös komponensek biztosítják az adatőszinteségi szabályokat
(hiányzó ≠ 0, becslés jelölése, DEMO-jelölés, a szín soha nem az egyetlen jel).

## 4. Előfeltételek

- A Phase 02 DONE (`npm run verify` és `npm run test:e2e` zöld).
- Elolvastad a [09_UI_UX_DESIGN.md](../09_UI_UX_DESIGN.md) 2–8. fejezetét.

## 5. Szükséges programok és eszközök

| Csomag / eszköz | Verzió | Megjegyzés |
|---|---|---|
| `shadcn` CLI | 4.24.1 | `npx`-szel; a komponenseket **forráskódként** másolja a `src/components/ui` mappába |
| `next-themes` | 0.4.6 | Témaváltás |
| `recharts` | 3.11.3 | Grafikonok |
| `lucide-react` | 1.94.0 | Ikonok (a shadcn telepíti; ellenőrizd a verziót) |
| A shadcn függőségei (pl. `clsx`, `tailwind-merge`, `class-variance-authority`, `tw-animate-css`, Radix-csomagok, `cmdk`, `sonner`) | amit a CLI telepít | A `.npmrc` miatt pontos verzióval kerülnek be; az `npm ls` legyen hibamentes |

## 6. Új fogalmak magyarázata

| Fogalom | Magyarázat |
|---|---|
| **Design token** | Névvel ellátott tervezési érték (szín, méret), pl. `--gain`. A komponensek a nevet használják, nem a nyers színkódot, így a téma egy helyen változtatható |
| **CSS-változó** | `--név: érték;` formájú változó a CSS-ben; `var(--név)` olvassa ki |
| **`@theme inline`** | Tailwind v4: a CSS-változókból Tailwind-osztály lesz (pl. `--color-gain` → `text-gain`) |
| **shadcn/ui** | Nem hagyományos csomag: a parancs a komponens forráskódját bemásolja a projektbe, így szabadon módosítható |
| **Radix UI** | Akadálymentes, stílus nélküli építőelemek (menü, párbeszédablak), amelyekre a shadcn épül |
| **`cn()`** | Segédfüggvény, amely Tailwind-osztályokat fűz össze, és feloldja az ütközéseket |
| **Hidratálás** | Amikor a szerveren előállított HTML-t a böngészőben a React „életre kelti”. A téma miatt kell a `suppressHydrationWarning` |
| **`aria-current`, `sr-only`** | Akadálymentesítési jelölések: aktív menüpont, illetve csak képernyőolvasónak szóló szöveg |

## 7. A létrehozandó fájlok listája

| Fájl | Új / módosított |
|---|---|
| `components.json`, `src/lib/utils.ts`, `src/components/ui/*` | shadcn generálja |
| `src/app/globals.css` | shadcn módosítja + mi kiegészítjük (12.1) |
| `src/app/layout.tsx` | Módosított (ThemeProvider, Toaster) |
| `src/app/(app)/layout.tsx` | Módosított (AppShell) |
| `src/app/(app)/page.tsx` | Módosított (DEMO dashboard) |
| `src/app/(app)/settings/page.tsx` | Módosított (témaválasztó kártya) |
| `src/components/layout/navigation.ts` | Módosított (ikonok, `isActivePath`) |
| `src/components/layout/theme-provider.tsx`, `theme-toggle.tsx`, `sidebar-nav.tsx`, `mobile-nav.tsx`, `topbar.tsx`, `app-shell.tsx`, `page-header.tsx` | Új |
| `src/components/data-display/missing-value.tsx`, `delta-value.tsx`, `value-with-status.tsx`, `provenance-badge.tsx`, `stat-tile.tsx`, `chart-container.tsx` | Új |
| `src/components/feedback/demo-badge.tsx` | Módosított |
| `src/components/feedback/empty-state.tsx`, `error-state.tsx`, `loading-skeleton.tsx` | Új |
| `src/features/dashboard/demo-data.ts`, `components/demo-portfolio-chart.tsx` | Új |
| Tesztek: `navigation.test.ts`, `delta-value.test.tsx`, `value-with-status.test.tsx`, `e2e/theme.spec.ts`, `e2e/mobile-nav.spec.ts` | Új |

## 8. A fájlok és mappák pontos helye

```text
src\
├── app\layout.tsx · globals.css · (app)\layout.tsx · (app)\page.tsx · (app)\settings\page.tsx
├── components\
│   ├── ui\                       (shadcn – generált)
│   ├── layout\navigation.ts · navigation.test.ts · theme-provider.tsx · theme-toggle.tsx
│   │          sidebar-nav.tsx · mobile-nav.tsx · topbar.tsx · app-shell.tsx · page-header.tsx
│   ├── data-display\missing-value.tsx · delta-value.tsx · delta-value.test.tsx · value-with-status.tsx
│   │                value-with-status.test.tsx · provenance-badge.tsx · stat-tile.tsx · chart-container.tsx
│   └── feedback\demo-badge.tsx · empty-state.tsx · error-state.tsx · loading-skeleton.tsx
├── features\dashboard\demo-data.ts · components\demo-portfolio-chart.tsx
└── lib\utils.ts                  (shadcn – generált)
e2e\theme.spec.ts · mobile-nav.spec.ts
```

## 9. Részletes, lépésenkénti útmutató

1. **Tiszta munkakönyvtár:** `git status` → nincs commitolatlan változás (a shadcn sok fájlt módosít; így könnyű visszalépni).
2. **shadcn init:** „A” blokk. A kapcsolók kérdés nélkül megadják a választ: komponensalap **Radix UI** (`-b radix`), preset **Nova** (`-p nova`, Lucide ikonok), alapszín Neutral, CSS-változók. Az init a Geist webfontot is beköti a `layout.tsx`-be – ezt a 12.3-as teljes csere eltávolítja ([ADR-0013](../adr/ADR-0013-shadcn-radix-nova-and-cn.md)).
3. **Komponensek hozzáadása:** „B” blokk. Ellenőrizd: `src/components/ui/button.tsx` stb. létrejött.
4. **Tokenek:** a `src/app/globals.css` fájl **végére** másold a 12.1 blokkot. A shadcn által generált részt (`:root`, `.dark`, `@theme inline`) ne töröld; a mi blokkunk a `--chart-1…5` értékeket is felülírja a validált palettára.
5. **További csomagok:** „C” blokk, majd `npm ls` – nincs peer-hiba.
6. **Fájlok** a 12. fejezet szerint, a felsorolás sorrendjében.
7. **Kézi ellenőrzés:** `npm run dev`. Nézd meg: az oldalsáv aktív jelölését, a témaváltót (mindhárom mód), a 375 px-es nézetet (böngésző fejlesztői eszközök → eszközszimuláció → a menügomb kihúzza a menüt), a DEMO-jelvényeket és a grafikon/táblázat váltót.
8. **Kontrasztmérés:** a böngésző fejlesztői eszközeiben (Elements → a szöveg színénél a kontrasztarány) ellenőrizd a `text-loss` és a `text-gain` színt mindkét módban; ≥ 4,5:1 legyen. Az eredményt írd be a `DEVELOPMENT_LOG.md`-be.
9. **Tesztek:** „D” blokk.
10. **Commit:** „E” blokk.

## 10. Minden szükséges terminálparancs

```powershell
# --- A) shadcn inicializálás ---
npx shadcn@4.24.1 init --help
npx shadcn@4.24.1 init -b radix -p nova --no-monorepo --no-rtl -y

# --- B) Alapkomponensek ---
npx shadcn@4.24.1 add button card badge input label select tabs table tooltip popover dialog sheet dropdown-menu separator skeleton command sonner toggle-group -y

# --- C) További csomagok ---
npm install --save-exact next-themes@0.4.6 recharts@3.11.3
npm install --save-dev --save-exact shadcn@4.24.1   # a CLI fejlesztői függőség legyen (ADR-0013)
npm run format                                         # a generált kód a projekt Prettier-stílusára
npm ls next-themes recharts lucide-react

# --- D) Ellenőrzés ---
npm run verify
npm run test:e2e
npm run build

# --- E) Commit ---
git add .
git commit -m "feat: design system, theming, app shell and data display components"
```

## 11. A terminálparancsok részletes magyarázata

| Parancs | Magyarázat |
|---|---|
| `npx shadcn@4.24.1 init` | Létrehozza a `components.json` konfigurációt és a `cn()` segédfüggvényt, kiegészíti a `globals.css`-t, és telepíti az alapfüggőségeket |
| `npx shadcn@4.24.1 add …` | A felsorolt komponensek forráskódját bemásolja a `src/components/ui` mappába, és telepíti a függőségeiket |
| `npm ls …` | Ellenőrzi, hogy a csomagok pontos verzióval, peer-hiba nélkül települtek |

## 12. A szükséges kód

### 12.1. `src/app/globals.css` – kiegészítés a fájl VÉGÉRE

> A shadcn által generált `@theme inline` blokkban a `--font-sans: var(--font-sans);` sort cseréld erre: `--font-sans: system-ui, -apple-system, 'Segoe UI', sans-serif;`, és töröld a `:root` elejéről a régi `font-family` deklarációt.

```css
/* ---------------------------------------------------------------------------
   Equity Analyst – design tokenek (docs/09_UI_UX_DESIGN.md, 2. fejezet)
   A grafikonpaletta sorrendje kötött (CVD-biztonság) – ne rendezd át!
   --------------------------------------------------------------------------- */
:root {
  --page: #f9f9f9;
  --surface: #ffffff;
  --ink-primary: #191919;
  --ink-secondary: #666666;
  --hairline: #e7e7e7;
  --baseline: #c2c2c2;

  --gain: #006c10;
  --loss: #c62828;

  --status-good: #0aac23;
  --status-warning: #fbb315;
  --status-serious: #f18a59;
  --status-critical: #dc3c3d;

  --series-1: #257de0;
  --series-2: #f47230;
  --series-3: #00b894;
  --series-4: #f2a600;
  --series-5: #ee7fac;
  --series-6: #008a17;
  --series-7: #6a4ce2;
  --series-8: #ec4647;

  --diverging-positive: #257de0;
  --diverging-negative: #ec4647;
  --diverging-mid: #efefef;

  --chart-1: var(--series-1);
  --chart-2: var(--series-2);
  --chart-3: var(--series-3);
  --chart-4: var(--series-4);
  --chart-5: var(--series-5);
}

.dark {
  --page: #0b0b0b;
  --surface: #191919;
  --ink-primary: #efefef;
  --ink-secondary: #9c9c9c;
  --hairline: #303030;
  --baseline: #474747;

  --gain: #53c556;
  --loss: #eb6263;

  --series-1: #338ced;
  --series-2: #e76624;
  --series-3: #00a888;
  --series-4: #d28e05;
  --series-5: #e24d8b;
  --series-6: #0aac23;
  --series-7: #9887ef;
  --series-8: #eb6263;

  --diverging-positive: #338ced;
  --diverging-negative: #eb6263;
  --diverging-mid: #383838;

  /* A shadcn .dark blokkja szürkére állítja a --chart-* értékeket – itt felülírjuk. */
  --chart-1: var(--series-1);
  --chart-2: var(--series-2);
  --chart-3: var(--series-3);
  --chart-4: var(--series-4);
  --chart-5: var(--series-5);
}

@theme inline {
  --color-page: var(--page);
  --color-surface: var(--surface);
  --color-ink: var(--ink-primary);
  --color-ink-muted: var(--ink-secondary);
  --color-hairline: var(--hairline);
  --color-baseline: var(--baseline);
  --color-gain: var(--gain);
  --color-loss: var(--loss);
  --color-status-good: var(--status-good);
  --color-status-warning: var(--status-warning);
  --color-status-serious: var(--status-serious);
  --color-status-critical: var(--status-critical);
  --color-series-1: var(--series-1);
  --color-series-2: var(--series-2);
  --color-series-3: var(--series-3);
  --color-series-4: var(--series-4);
  --color-series-5: var(--series-5);
  --color-series-6: var(--series-6);
  --color-series-7: var(--series-7);
  --color-series-8: var(--series-8);
}

@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 0.01ms !important;
    transition-duration: 0.01ms !important;
  }
}
```

### 12.2. `src/components/layout/theme-provider.tsx`

```tsx
'use client';

import { ThemeProvider as NextThemesProvider } from 'next-themes';
import type { ComponentProps } from 'react';

export function ThemeProvider(props: ComponentProps<typeof NextThemesProvider>) {
  return <NextThemesProvider {...props} />;
}
```

### 12.3. `src/app/layout.tsx` (teljes csere)

```tsx
import type { Metadata } from 'next';
import { ThemeProvider } from '@/components/layout/theme-provider';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'Equity Analyst', template: '%s · Equity Analyst' },
  description: 'Személyes részvény-, ETF- és portfólióelemző',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="hu" suppressHydrationWarning>
      <body className="min-h-dvh bg-page text-ink antialiased">
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          <TooltipProvider>
            {children}
            <Toaster richColors closeButton />
          </TooltipProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
```

### 12.4. `src/components/layout/navigation.ts` (teljes csere)

```ts
import { Briefcase, Eye, Layers, LayoutDashboard, type LucideIcon, Scale, Settings, TrendingUp } from 'lucide-react';

export interface NavigationItem {
  href: string;
  label: string;
  description: string;
  icon: LucideIcon;
}

export const MAIN_NAVIGATION: readonly NavigationItem[] = [
  { href: '/', label: 'Áttekintés', description: 'Portfólió, figyelmeztetések és piaci összefoglaló.', icon: LayoutDashboard },
  { href: '/stocks', label: 'Részvények', description: 'Részvények keresése és részletes elemzése.', icon: TrendingUp },
  { href: '/etfs', label: 'ETF-ek', description: 'ETF-ek összetétele, költségei és teljesítménye.', icon: Layers },
  { href: '/portfolio', label: 'Portfólió', description: 'Saját befektetések, tranzakciók és hozamok.', icon: Briefcase },
  { href: '/watchlist', label: 'Figyelőlista', description: 'Követett részvények és ETF-ek.', icon: Eye },
  { href: '/compare', label: 'Összehasonlítás', description: 'Instrumentumok egymás mellett.', icon: Scale },
  { href: '/settings', label: 'Beállítások', description: 'Alapdeviza, téma, adatforrások.', icon: Settings },
];

/** Aktív-e a menüpont az adott útvonalon? A '/' csak pontos egyezésre aktív. */
export function isActivePath(pathname: string, href: string): boolean {
  if (href === '/') {
    return pathname === '/';
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}
```

### 12.5. `src/components/layout/sidebar-nav.tsx`

```tsx
'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { isActivePath, MAIN_NAVIGATION } from './navigation';

interface SidebarNavProps {
  onNavigate?: () => void;
}

export function SidebarNav({ onNavigate }: SidebarNavProps) {
  const pathname = usePathname();
  return (
    <nav aria-label="Főmenü">
      <ul className="space-y-1">
        {MAIN_NAVIGATION.map(({ href, label, icon: Icon }) => {
          const active = isActivePath(pathname, href);
          return (
            <li key={href}>
              <Link
                href={href}
                onClick={onNavigate}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                  active ? 'bg-accent text-accent-foreground' : 'text-ink-muted hover:bg-accent hover:text-accent-foreground',
                )}
              >
                <Icon className="size-4" aria-hidden="true" />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
```

### 12.6. `src/components/layout/theme-toggle.tsx`

```tsx
'use client';

import { Monitor, Moon, Sun } from 'lucide-react';
import { useTheme } from 'next-themes';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Téma váltása">
          <Sun className="size-5 dark:hidden" aria-hidden="true" />
          <Moon className="hidden size-5 dark:block" aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuRadioGroup value={theme ?? 'system'} onValueChange={setTheme}>
          <DropdownMenuRadioItem value="light">
            <Sun className="mr-2 size-4" aria-hidden="true" /> Világos
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="dark">
            <Moon className="mr-2 size-4" aria-hidden="true" /> Sötét
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="system">
            <Monitor className="mr-2 size-4" aria-hidden="true" /> Rendszer
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
```

> Ha a shadcn init **Base UI** alapú komponenseket generált (nem Radix), az `asChild` helyett a `render` prop használandó. Ezt a fázis elején kell ellenőrizni.

### 12.7. `src/components/layout/mobile-nav.tsx`

```tsx
'use client';

import { Menu } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { SidebarNav } from './sidebar-nav';

export function MobileNav() {
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Menü megnyitása">
          <Menu className="size-5" aria-hidden="true" />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="w-72">
        <SheetHeader>
          <SheetTitle>Equity Analyst</SheetTitle>
        </SheetHeader>
        <div className="px-4">
          <SidebarNav onNavigate={() => setOpen(false)} />
        </div>
      </SheetContent>
    </Sheet>
  );
}
```

### 12.8. `src/components/layout/topbar.tsx`

```tsx
import { Search } from 'lucide-react';
import { MobileNav } from './mobile-nav';
import { ThemeToggle } from './theme-toggle';

export function Topbar() {
  return (
    <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-hairline bg-surface/95 px-4 backdrop-blur">
      <MobileNav />
      {/* A globális kereső a Phase 06-ban kap működést (Command párbeszédablak, Ctrl+K). */}
      <button
        type="button"
        disabled
        title="A keresés a Phase 06-ban készül el"
        className="flex h-9 w-full max-w-md items-center gap-2 rounded-lg border border-hairline px-3 text-sm text-ink-muted"
      >
        <Search className="size-4" aria-hidden="true" />
        Keresés ticker vagy név…
        <span className="ml-auto text-xs">(Phase 06)</span>
      </button>
      <div className="ml-auto flex items-center gap-1">
        <ThemeToggle />
      </div>
    </header>
  );
}
```

### 12.9. `src/components/layout/app-shell.tsx` és `src/app/(app)/layout.tsx`

```tsx
// src/components/layout/app-shell.tsx
import type { ReactNode } from 'react';
import { SidebarNav } from './sidebar-nav';
import { Topbar } from './topbar';

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh bg-page">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:rounded-md focus:bg-surface focus:px-4 focus:py-2"
      >
        Ugrás a tartalomra
      </a>
      <aside className="hidden w-60 shrink-0 border-r border-hairline bg-surface p-4 lg:block">
        <p className="mb-6 px-3 text-base font-semibold text-ink">Equity Analyst</p>
        <SidebarNav />
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar />
        <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-[1440px] flex-1 p-4 md:p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
```

```tsx
// src/app/(app)/layout.tsx (teljes csere)
import type { ReactNode } from 'react';
import { AppShell } from '@/components/layout/app-shell';

export default function AppLayout({ children }: Readonly<{ children: ReactNode }>) {
  return <AppShell>{children}</AppShell>;
}
```

### 12.10. `src/components/layout/page-header.tsx`

```tsx
import type { ReactNode } from 'react';

interface PageHeaderProps {
  title: string;
  description?: string;
  badges?: ReactNode;
  actions?: ReactNode;
}

export function PageHeader({ title, description, badges, actions }: PageHeaderProps) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-[28px] leading-tight font-semibold text-ink">{title}</h1>
          {badges}
        </div>
        {description ? <p className="text-sm text-ink-muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
    </div>
  );
}
```

### 12.11. Adatmegjelenítők – `src/components/data-display/`

```tsx
// missing-value.tsx
interface MissingValueProps {
  reason?: string;
}

/** Hiányzó adat: „—”, a képernyőolvasónak és egérrámutatásra az ok. SOHA nem 0. */
export function MissingValue({ reason = 'Nincs adat' }: MissingValueProps) {
  return (
    <span className="text-ink-muted" title={reason}>
      <span aria-hidden="true">—</span>
      <span className="sr-only">{reason}</span>
    </span>
  );
}
```

```tsx
// delta-value.tsx
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import { cn } from '@/lib/utils';

export type DeltaDirection = 'up' | 'down' | 'flat';

const STYLES: Record<DeltaDirection, { className: string; srLabel: string; Icon: typeof Minus }> = {
  up: { className: 'text-gain', srLabel: 'emelkedés', Icon: ArrowUpRight },
  down: { className: 'text-loss', srLabel: 'csökkenés', Icon: ArrowDownRight },
  flat: { className: 'text-ink-muted', srLabel: 'változatlan', Icon: Minus },
};

interface DeltaValueProps {
  /** A már formázott, előjeles szöveg (pl. "+1,25%" vagy "−3 200 Ft"). */
  text: string;
  direction: DeltaDirection;
}

/** Változás: előjel + ikon + szín együtt – a szín sosem az egyetlen jel. */
export function DeltaValue({ text, direction }: DeltaValueProps) {
  const { className, srLabel, Icon } = STYLES[direction];
  return (
    <span className={cn('inline-flex items-center gap-1 font-medium tabular-nums', className)}>
      <Icon className="size-4" aria-hidden="true" />
      <span>{text}</span>
      <span className="sr-only">({srLabel})</span>
    </span>
  );
}
```

```tsx
// value-with-status.tsx
import { Badge } from '@/components/ui/badge';
import { MissingValue } from './missing-value';

export type DisplayStatus = 'actual' | 'estimate' | 'derived' | 'user_input' | 'missing' | 'not_meaningful';

const STATUS_BADGES: Partial<Record<DisplayStatus, string>> = {
  estimate: 'Becslés',
  derived: 'Számított',
  user_input: 'Saját adat',
};

interface ValueWithStatusProps {
  /** Formázott érték; null = hiányzó adat. */
  value: string | null;
  status: DisplayStatus;
  /** Hiányzó / nem értelmezhető állapot oka (súgóként jelenik meg). */
  reason?: string;
}

export function ValueWithStatus({ value, status, reason }: ValueWithStatusProps) {
  if (status === 'missing' || value === null) {
    return <MissingValue reason={reason ?? 'Nincs adat'} />;
  }
  if (status === 'not_meaningful') {
    return (
      <span className="text-ink-muted" title={reason ?? 'Nem értelmezhető'}>
        N/É<span className="sr-only"> – {reason ?? 'Nem értelmezhető'}</span>
      </span>
    );
  }
  const badge = STATUS_BADGES[status];
  return (
    <span className="inline-flex items-center gap-2">
      <span className="tabular-nums">{value}</span>
      {badge ? (
        <Badge variant="outline" className="text-xs font-normal">
          {badge}
        </Badge>
      ) : null}
    </span>
  );
}
```

```tsx
// provenance-badge.tsx
interface ProvenanceBadgeProps {
  /** Szolgáltató megjelenített neve, pl. "SEC EDGAR". */
  source: string;
  /** Már formázott dátum, pl. "2026. 12. 18." */
  asOf: string;
  detail?: string;
}

export function ProvenanceBadge({ source, asOf, detail }: ProvenanceBadgeProps) {
  return (
    <span className="text-xs text-ink-muted" title={detail}>
      Forrás: {source} · {asOf}
    </span>
  );
}
```

```tsx
// stat-tile.tsx
import type { ReactNode } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';

interface StatTileProps {
  label: string;
  value: ReactNode;
  delta?: ReactNode;
  footnote?: ReactNode;
  size?: 'default' | 'hero';
}

export function StatTile({ label, value, delta, footnote, size = 'default' }: StatTileProps) {
  return (
    <Card className="bg-surface">
      <CardContent className="space-y-1 p-4">
        <p className="text-sm font-medium text-ink-muted">{label}</p>
        <p className={cn('font-semibold text-ink', size === 'hero' ? 'text-5xl' : 'text-2xl')}>{value}</p>
        {delta ? <div className="text-sm">{delta}</div> : null}
        {footnote ? <div className="pt-1">{footnote}</div> : null}
      </CardContent>
    </Card>
  );
}
```

```tsx
// chart-container.tsx
'use client';

import { type ReactNode, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface ChartContainerProps {
  title: string;
  /** A grafikon szöveges összefoglalója képernyőolvasóknak. */
  summary: string;
  chart: ReactNode;
  table: ReactNode;
  filters?: ReactNode;
  badges?: ReactNode;
}

/** Egységes grafikonkeret: cím, szűrősor, és grafikon ↔ táblázat váltó (akadálymentességi alternatíva). */
export function ChartContainer({ title, summary, chart, table, filters, badges }: ChartContainerProps) {
  const [view, setView] = useState<'chart' | 'table'>('chart');
  return (
    <Card className="bg-surface">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CardTitle className="text-sm font-medium text-ink-muted">{title}</CardTitle>
          {badges}
        </div>
        <div className="flex items-center gap-2">
          {filters}
          <Button
            variant="outline"
            size="sm"
            onClick={() => setView(view === 'chart' ? 'table' : 'chart')}
            aria-pressed={view === 'table'}
          >
            {view === 'chart' ? 'Táblázat' : 'Grafikon'}
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <p className="sr-only">{summary}</p>
        {view === 'chart' ? chart : table}
      </CardContent>
    </Card>
  );
}
```

### 12.12. Visszajelzők – `src/components/feedback/`

```tsx
// demo-badge.tsx (teljes csere)
import { TriangleAlert } from 'lucide-react';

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
      className="inline-flex items-center gap-1 rounded-md border border-status-warning px-2 py-0.5 text-xs font-semibold text-ink"
    >
      <TriangleAlert className="size-3.5 text-status-warning" aria-hidden="true" />
      {LABELS[kind]}
    </span>
  );
}
```

```tsx
// empty-state.tsx
import type { ReactNode } from 'react';

interface EmptyStateProps {
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-hairline p-8 text-center">
      <p className="font-medium text-ink">{title}</p>
      <p className="max-w-md text-sm text-ink-muted">{description}</p>
      {action ? <div className="pt-2">{action}</div> : null}
    </div>
  );
}
```

```tsx
// error-state.tsx
import { CircleX } from 'lucide-react';
import type { ReactNode } from 'react';

interface ErrorStateProps {
  title: string;
  description: string;
  action?: ReactNode;
  technicalDetails?: string;
}

export function ErrorState({ title, description, action, technicalDetails }: ErrorStateProps) {
  return (
    <div role="alert" className="space-y-2 rounded-xl border border-status-critical/40 p-4">
      <p className="flex items-center gap-2 font-medium text-ink">
        <CircleX className="size-4 text-status-critical" aria-hidden="true" /> {title}
      </p>
      <p className="text-sm text-ink-muted">{description}</p>
      {action}
      {technicalDetails ? (
        <details className="text-xs text-ink-muted">
          <summary>Technikai részletek</summary>
          <pre className="mt-1 whitespace-pre-wrap">{technicalDetails}</pre>
        </details>
      ) : null}
    </div>
  );
}
```

```tsx
// loading-skeleton.tsx
import { Skeleton } from '@/components/ui/skeleton';

export function LoadingSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div role="status" aria-live="polite" className="space-y-3">
      {Array.from({ length: rows }, (_, index) => (
        <Skeleton key={index} className="h-6 w-full" />
      ))}
      <span className="sr-only">Betöltés…</span>
    </div>
  );
}
```

### 12.13. DEMO dashboard

```ts
// src/features/dashboard/demo-data.ts
/**
 * DEMO ADAT – kizárólag a felület bemutatására (Phase 03–10).
 * A Phase 11 a valós portfólióadatra cseréli. Minden felhasználási helyen DemoBadge kötelező.
 */
export const DEMO_BASE_CURRENCY = 'HUF';

export const DEMO_PORTFOLIO_SERIES: ReadonlyArray<{ date: string; value: number }> = [
  { date: '2026-07-31', value: 10_000_000 },
  { date: '2026-08-31', value: 10_240_000 },
  { date: '2026-09-30', value: 9_980_000 },
  { date: '2026-10-31', value: 10_410_000 },
  { date: '2026-11-30', value: 10_655_000 },
  { date: '2026-12-18', value: 10_720_000 },
];

export const DEMO_KPIS = {
  totalValue: 10_720_000,
  dailyChange: 52_300,
  dailyChangePct: 0.00490,
  twr: 0.0720,
  realizedGain: 145_000,
  unrealizedGain: 575_000,
} as const;

export const DEMO_TOP_POSITIONS = [
  { name: 'DEMO Világ ETF', returnPct: 0.124 },
  { name: 'DEMO Tech Rt.', returnPct: 0.087 },
] as const;

export const DEMO_BOTTOM_POSITIONS = [
  { name: 'DEMO Energia Nyrt.', returnPct: -0.061 },
  { name: 'DEMO Feltörekvő ETF', returnPct: -0.023 },
] as const;
```

```tsx
// src/features/dashboard/components/demo-portfolio-chart.tsx
'use client';

import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatCompact, formatDate, formatMoney } from '@/lib/format';
import { DEMO_BASE_CURRENCY, DEMO_PORTFOLIO_SERIES } from '../demo-data';

export function DemoPortfolioChart() {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={[...DEMO_PORTFOLIO_SERIES]} margin={{ top: 8, right: 16, bottom: 0, left: 8 }}>
          <CartesianGrid stroke="var(--hairline)" vertical={false} />
          <XAxis
            dataKey="date"
            tickFormatter={(value: string) => formatDate(value).slice(6)}
            stroke="var(--ink-secondary)"
            tickLine={false}
            className="tabular-nums text-xs"
          />
          <YAxis
            tickFormatter={(value: number) => formatCompact(value, 1)}
            stroke="var(--ink-secondary)"
            tickLine={false}
            axisLine={false}
            width={64}
            className="tabular-nums text-xs"
          />
          <Tooltip
            formatter={(value: number) => [formatMoney(value, DEMO_BASE_CURRENCY), 'Érték']}
            labelFormatter={(label: string) => formatDate(label)}
          />
          <Line type="monotone" dataKey="value" stroke="var(--series-1)" strokeWidth={2} dot={{ r: 4 }} activeDot={{ r: 6 }} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
```

```tsx
// src/app/(app)/page.tsx (teljes csere)
import type { Metadata } from 'next';
import { ChartContainer } from '@/components/data-display/chart-container';
import { DeltaValue } from '@/components/data-display/delta-value';
import { StatTile } from '@/components/data-display/stat-tile';
import { DemoBadge } from '@/components/feedback/demo-badge';
import { PageHeader } from '@/components/layout/page-header';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { DemoPortfolioChart } from '@/features/dashboard/components/demo-portfolio-chart';
import {
  DEMO_BASE_CURRENCY,
  DEMO_BOTTOM_POSITIONS,
  DEMO_KPIS,
  DEMO_PORTFOLIO_SERIES,
  DEMO_TOP_POSITIONS,
} from '@/features/dashboard/demo-data';
import { formatDate, formatMoney, formatPercent } from '@/lib/format';

export const metadata: Metadata = { title: 'Áttekintés' };

function directionOf(value: number) {
  return value > 0 ? 'up' : value < 0 ? 'down' : 'flat';
}

export default function DashboardPage() {
  return (
    <>
      <PageHeader title="Áttekintés" description="Portfólió, figyelmeztetések és piaci összefoglaló." badges={<DemoBadge />} />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <div className="md:col-span-2">
          <StatTile
            size="hero"
            label="Portfólió értéke"
            value={formatMoney(DEMO_KPIS.totalValue, DEMO_BASE_CURRENCY)}
            delta={
              <DeltaValue
                direction={directionOf(DEMO_KPIS.dailyChange)}
                text={`${formatMoney(DEMO_KPIS.dailyChange, DEMO_BASE_CURRENCY)} (${formatPercent(DEMO_KPIS.dailyChangePct, { signDisplay: 'exceptZero' })})`}
              />
            }
          />
        </div>
        <StatTile label="Teljes hozam (TWR)" value={formatPercent(DEMO_KPIS.twr)} />
        <StatTile label="Nem realizált nyereség" value={formatMoney(DEMO_KPIS.unrealizedGain, DEMO_BASE_CURRENCY)} />
      </div>

      <div className="mt-4">
        <ChartContainer
          title="Portfólió értéke (DEMO)"
          summary="Demó portfólió havi értéke 2026 júliusa és decembere között."
          badges={<DemoBadge />}
          chart={<DemoPortfolioChart />}
          table={
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Dátum</TableHead>
                  <TableHead className="text-right">Érték</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {DEMO_PORTFOLIO_SERIES.map((point) => (
                  <TableRow key={point.date}>
                    <TableCell>{formatDate(point.date)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMoney(point.value, DEMO_BASE_CURRENCY)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          }
        />
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        {[
          { title: 'Legjobban teljesítő pozíciók', rows: DEMO_TOP_POSITIONS },
          { title: 'Legrosszabbul teljesítő pozíciók', rows: DEMO_BOTTOM_POSITIONS },
        ].map((block) => (
          <section key={block.title} className="rounded-xl border border-hairline bg-surface p-4" aria-label={block.title}>
            <h2 className="mb-2 text-sm font-medium text-ink-muted">{block.title}</h2>
            <Table>
              <TableBody>
                {block.rows.map((row) => (
                  <TableRow key={row.name}>
                    <TableCell>{row.name}</TableCell>
                    <TableCell className="text-right">
                      <DeltaValue direction={directionOf(row.returnPct)} text={formatPercent(row.returnPct, { signDisplay: 'exceptZero' })} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </section>
        ))}
      </div>
    </>
  );
}
```

> A `directionOf` itt csak a DEMO-számokhoz kell. A Phase 05-től a változás iránya a `Decimal` előjeléből jön (`domain`), nem a megjelenítésből.

### 12.14. `src/app/(app)/settings/page.tsx` (teljes csere)

```tsx
import type { Metadata } from 'next';
import { PageHeader } from '@/components/layout/page-header';
import { ThemeToggle } from '@/components/layout/theme-toggle';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export const metadata: Metadata = { title: 'Beállítások' };

export default function SettingsPage() {
  return (
    <>
      <PageHeader title="Beállítások" description="Alapdeviza, téma, adatforrások." />
      <Card className="max-w-xl bg-surface">
        <CardHeader>
          <CardTitle className="text-base">Megjelenés</CardTitle>
        </CardHeader>
        <CardContent className="flex items-center justify-between">
          <p className="text-sm text-ink-muted">Téma: világos, sötét vagy a rendszer beállítása szerint.</p>
          <ThemeToggle />
        </CardContent>
      </Card>
      <p className="mt-6 text-sm text-ink-muted">Az alapdeviza (Phase 11) és az adatforrások állapota (Phase 06) később kerül ide.</p>
    </>
  );
}
```

### 12.15. Tesztek

```ts
// src/components/layout/navigation.test.ts
import { describe, expect, it } from 'vitest';
import { isActivePath, MAIN_NAVIGATION } from './navigation';

describe('isActivePath', () => {
  it('a gyökér csak pontos egyezésre aktív', () => {
    expect(isActivePath('/', '/')).toBe(true);
    expect(isActivePath('/stocks', '/')).toBe(false);
  });
  it('aloldalon a szülő menüpont aktív', () => {
    expect(isActivePath('/stocks/123/dcf', '/stocks')).toBe(true);
  });
  it('hasonló előtag nem téveszt meg', () => {
    expect(isActivePath('/stocksX', '/stocks')).toBe(false);
  });
});

describe('MAIN_NAVIGATION', () => {
  it('7 menüpont, egyedi útvonalakkal', () => {
    expect(MAIN_NAVIGATION).toHaveLength(7);
    expect(new Set(MAIN_NAVIGATION.map((item) => item.href)).size).toBe(7);
  });
});
```

```tsx
// src/components/data-display/delta-value.test.tsx
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DeltaValue } from './delta-value';

describe('DeltaValue', () => {
  it('emelkedés: szöveg, képernyőolvasó-címke és nyereségszín', () => {
    render(<DeltaValue direction="up" text="+1,25%" />);
    expect(screen.getByText('+1,25%')).toBeInTheDocument();
    expect(screen.getByText('(emelkedés)')).toBeInTheDocument();
    expect(screen.getByText('+1,25%').parentElement).toHaveClass('text-gain');
  });
  it('csökkenés: veszteségszín', () => {
    render(<DeltaValue direction="down" text="−3,10%" />);
    expect(screen.getByText('(csökkenés)')).toBeInTheDocument();
    expect(screen.getByText('−3,10%').parentElement).toHaveClass('text-loss');
  });
});
```

```tsx
// src/components/data-display/value-with-status.test.tsx
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ValueWithStatus } from './value-with-status';

describe('ValueWithStatus', () => {
  it('hiányzó adatnál „—” és az ok, nem 0', () => {
    render(<ValueWithStatus value={null} status="missing" reason="Nincs adat (forrás: SEC)" />);
    expect(screen.getByText('Nincs adat (forrás: SEC)')).toBeInTheDocument();
    expect(screen.queryByText('0')).not.toBeInTheDocument();
  });
  it('nem értelmezhető érték: N/É', () => {
    render(<ValueWithStatus value="−12,3" status="not_meaningful" reason="Negatív EPS mellett a P/E nem értelmezhető" />);
    expect(screen.getByText(/N\/É/)).toBeInTheDocument();
    expect(screen.queryByText('−12,3')).not.toBeInTheDocument();
  });
  it('becslés jelvénnyel', () => {
    render(<ValueWithStatus value="18,2×" status="estimate" />);
    expect(screen.getByText('18,2×')).toBeInTheDocument();
    expect(screen.getByText('Becslés')).toBeInTheDocument();
  });
});
```

```ts
// e2e/theme.spec.ts
import { expect, test } from '@playwright/test';

test('sötét téma bekapcsolása és megmaradása újratöltés után', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Téma váltása' }).click();
  await page.getByRole('menuitemradio', { name: 'Sötét' }).click();
  await expect(page.locator('html')).toHaveClass(/dark/);
  await page.reload();
  await expect(page.locator('html')).toHaveClass(/dark/);
});
```

```ts
// e2e/mobile-nav.spec.ts
import { expect, test } from '@playwright/test';

test.use({ viewport: { width: 375, height: 812 } });

test('mobilmenü: megnyitás és navigálás', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Menü megnyitása' }).click();
  await page.getByRole('dialog').getByRole('link', { name: 'Részvények' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Részvények' })).toBeVisible();
});
```

## 13. A kód részletes, kezdőknek szóló magyarázata

- **Tokenek (`globals.css`):** a `:root` a világos, a `.dark` a sötét értékeket adja. A `next-themes` a `<html>` elemre teszi a `dark` osztályt, ezért sötét módban a `.dark` blokk értékei érvényesek. Az `@theme inline` a változókból Tailwind-osztályokat készít: a `text-gain` például a `--gain` színt használja, így módváltáskor automatikusan változik.
- **`ThemeProvider`:** a `next-themes` szolgáltatója. Megjegyzi a választást (localStorage), és kezeli a „Rendszer” módot. Az `<html suppressHydrationWarning>` azért kell, mert a téma osztálya csak a böngészőben derül ki, és a React ezt egyébként eltérésként jelezné.
- **`SidebarNav`:** a `usePathname()` adja az aktuális útvonalat; az `isActivePath` dönti el, melyik menüpont aktív (ez tisztán tesztelhető függvény). Az `aria-current="page"` a képernyőolvasónak jelzi az aktív oldalt.
- **`MobileNav`:** a `Sheet` egy oldalról becsúszó panel. Kis képernyőn (`lg:hidden`) jelenik meg; navigáláskor bezárul (`onNavigate`).
- **`AppShell`:** a teljes oldalkeret. Az „Ugrás a tartalomra” link csak billentyűzetes fókuszra látszik (`sr-only` + `focus:not-sr-only`).
- **`DeltaValue`:** a nyereség/veszteség **három jellel** jelenik meg (előjel a szövegben, nyíl ikon, szín), plusz egy rejtett szöveggel a képernyőolvasónak.
- **`ValueWithStatus`:** az adatőszinteségi szabály központi megvalósítása: hiányzó → „—”, nem értelmezhető → „N/É”, becsült/számított/saját adat → jelvény.
- **`ChartContainer`:** minden grafikonhoz tartozik egy táblázatnézet. Ez a hozzáférhetőség miatt is kötelező, és a kontrasztszabály miatt is (a világos módban gyengébb kontrasztú sorozatszínek esetén).
- **DEMO dashboard:** minden érték a `demo-data.ts`-ből jön, a kártyák `DemoBadge`-et kapnak. A grafikon a validált paletta 1. színét (`var(--series-1)`) és a tokenizált rács-/tengelyszíneket használja.

## 14. A komponensek közötti kapcsolat

```text
layout.tsx ── ThemeProvider ── (app)/layout.tsx ── AppShell
                                                 ├── SidebarNav ── navigation.ts (MAIN_NAVIGATION, isActivePath)
                                                 └── Topbar ── MobileNav ── SidebarNav
                                                          └── ThemeToggle ── next-themes
(app)/page.tsx ── PageHeader, StatTile, DeltaValue, ChartContainer ── DemoPortfolioChart (Recharts) ── lib/format
               └── demo-data.ts (DEMO)
ValueWithStatus ── MissingValue ; Badge (shadcn)
globals.css tokenek ──► minden komponens Tailwind-osztályain keresztül
```

## 15. A hibakezelés

- A Recharts csak a böngészőben fut: ezért a grafikonkomponens `'use client'`. Szerverkomponensben közvetlenül nem használható.
- Hiányzó vagy érvénytelen adat soha nem jut el a formázóig: a `ValueWithStatus` előbb kezeli.
- A témaváltó a `theme` értéket `undefined`-ként kaphatja az első megjelenéskor; ezért van a `?? 'system'` alapérték.

## 16. Tesztelési útmutató

| # | Teszt | Parancs | Elvárt |
|---|---|---|---|
| 1 | `isActivePath`, menüpontok | `npm run test` | PASS |
| 2 | `DeltaValue`, `ValueWithStatus` | `npm run test` | PASS |
| 3 | Témaváltás megmaradása | `npm run test:e2e` | PASS |
| 4 | Mobilmenü 375 px-en | `npm run test:e2e` | PASS |
| 5 | Navigáció (Phase 02) | `npm run test:e2e` | PASS (nincs regresszió) |
| 6 | Kontraszt (kézi) | fejlesztői eszközök | `text-gain`, `text-loss`, `text-ink-muted` ≥ 4,5:1 mindkét módban |
| 7 | Billentyűzet (kézi) | Tab billentyű | „Ugrás a tartalomra” megjelenik; minden menüpont elérhető; látható fókuszgyűrű |

## 17. A várt eredmény

- Professzionális keret: oldalsáv aktív jelöléssel, felső sáv, mobilmenü, működő sötét/világos/rendszer téma.
- A dashboard DEMO-adatokkal mutatja a végleges elrendezést, jól látható DEMO-jelöléssel.
- Az adatmegjelenítő komponensek a Phase 07-től közvetlenül használhatók.

## 18. Gyakori hibák és megoldásuk

| Hiba | Ok | Megoldás |
|---|---|---|
| A sötét mód nem vált | A `ThemeProvider` hiányzik, vagy nem `attribute="class"` | Ellenőrizd a `layout.tsx`-et (12.3) |
| `Hydration failed` figyelmeztetés a `<html>`-en | Hiányzik a `suppressHydrationWarning` | Add hozzá az `<html>` elemhez |
| `text-gain` osztály hatástalan | A tokenblokk nem került be, vagy elírás van az `@theme inline`-ban | Ellenőrizd a `globals.css` végét |
| `asChild` típushiba | A shadcn Base UI változatot generált | A `render` prop használata (12.6 megjegyzés), vagy az init megismétlése Radix-szal |
| A grafikon nem jelenik meg (0 magas) | A `ResponsiveContainer` szülőjének nincs magassága | A `h-64` osztály a burkoló `div`-en kötelező |
| `Module not found: lucide-react` ikonnév | Az ikon neve eltér a telepített verzióban | Keresd meg a helyes nevet a https://lucide.dev oldalon |
| A Prettier a saját osztályokat (`bg-surface`, `text-ink`) a lista elejére rendezi | A Tailwind-plugin nem ismeri a tokeneket | `.prettierrc.json`: `"tailwindStylesheet": "./src/app/globals.css"` |
| `strict mode violation: getByTestId('demo-badge') resolved to N elements` | Egy oldalon több DEMO-jelvény van | `.first()` az E2E tesztben |

**Végrehajtási eltérések (2026-12-19, tény):**

| # | Terv | Tényleges | Ok |
|---|---|---|---|
| 1 | `npx shadcn@4.24.1 init` interaktív kérdésekkel | `init -b radix -p nova --no-monorepo --no-rtl -y` | A CLI 4.24.1 alapértelmezése a Base UI; egy dokumentálatlan preset-kérdés jött; a terminál nem interaktív ([ADR-0013](../adr/ADR-0013-shadcn-radix-nova-and-cn.md)) |
| 2 | `clsx` + `tailwind-merge` | `cn@0.5.2` (a shadcn hivatalos csomagja) | Ezt telepítette az init ([ADR-0013](../adr/ADR-0013-shadcn-radix-nova-and-cn.md)) |
| 3 | `shadcn` – nem futásidejű | Az init `dependencies`-be tette → áthelyezve a `devDependencies`-be | Csak build-időben kell ([ADR-0013](../adr/ADR-0013-shadcn-radix-nova-and-cn.md)) |
| 4 | – | Az init Geist webfontot kötött be → eltávolítva; `--font-sans` a rendszerbetűtípus | `09_UI_UX_DESIGN.md`: nincs webfont |
| 5 | 18 komponens | 21 fájl (+ `textarea`, `toggle`, `input-group` mint függőség) | A `toggle-group` és a `command` igényli |
| 6 | 12.1: a `.dark` blokk nem írja felül a `--chart-*` értékeket | Felülírja | Különben sötét módban a shadcn szürke grafikonszínei győznek |
| 7 | 12.3: nincs `TooltipProvider` | `TooltipProvider` a gyökér-layoutban | A shadcn `tooltip` komponens kötelezően igényli (CLI-üzenet) |
| 8 | Márkanév „Stock &amp; ETF Analyzer” (12.7, 12.9) | „Equity Analyst” | A projekt neve (Phase 01) |
| 9 | 12.13: a dashboardon nincs figyelmeztetés-blokk | `DEMO_ALERTS` + „Figyelmeztetések” szekció | A 2. fejezet előírja |
| 10 | 12.13: DEMO-jelvény csak a fejlécen és a grafikonon | Minden kártyán és szekcióban | 19. fejezet: „minden kártyán látható a DEMO-jelölés” |
| 11 | 12.13: Y-tengely 0-tól, 1 tizedes | `domain={['auto','auto']}`, 2 tizedes | 0-tól a 10,0–10,7 M Ft-os változás lapos volt; 1 tizedesnél a 10,25 M „10,3 M”-nek látszott (képernyőkép alapján) |
| 12 | 12.13: Tooltip `formatter={(value: number) => …}` | `Number(value)`, `String(label)` + tokenszínű háttér | A Recharts 3 típusai `ValueType`-ot adnak; sötét módban fehér maradt volna a buborék |
| 13 | 12.14: a beállítások oldalon nincs DEMO-jelvény | A még el nem készült részek mellett DEMO-jelvény | A Phase 02 E2E tesztje minden oldalon elvárja; a helyőrző rész valóban nem valós |
| 14 | – | A Phase 02 hiba-, 404-, betöltési oldalán és a `PagePlaceholder`-ben a `neutral-*` színek tokenre cserélve | Sötét módban rossz kontraszt lett volna |
| 15 | – | `e2e/navigation.spec.ts`: `getByTestId('demo-badge').first()` | A dashboardon több DEMO-jelvény van (szigorú mód) |
| 16 | – | `.prettierrc.json`: `tailwindStylesheet`, `tailwindFunctions` | Lásd a fenti hibatáblát |
| 17 | 2 E2E + 5 komponensteszt | +1 E2E (világos téma), +3 komponensteszt (`flat`, `null`+`actual`, tényleges érték) | Teljesebb lefedés |

## 19. Ellenőrzőlista

- [x] A shadcn init és a komponensek telepítése sikeres; az `npm ls` hibamentes.
- [x] A tokenek a `globals.css`-ben; a `--chart-1…5` a validált palettára mutat.
- [x] Világos, sötét és rendszer téma működik, és újratöltés után megmarad.
- [x] AppShell + mobilmenü + „Ugrás a tartalomra”.
- [x] Minden 7. fejezet szerinti komponens elkészült.
- [x] A DEMO dashboard minden kártyáján látható a DEMO-jelölés.
- [x] A kontrasztmérés eredménye dokumentálva.
- [x] `npm run verify`, `npm run test:e2e`, `npm run build`: PASS.
- [ ] Commit (a felhasználó jóváhagyására vár).

## 20. Definition of Done

A 19. fejezet minden pontja teljesül, a tesztek ténylegesen PASS státuszúak, a `09_UI_UX_DESIGN.md` eltérései (ha voltak) frissítve, a `docs/project/` dokumentumok frissítve, fáziszáró összefoglaló elkészült.

## 21. A következő fázis előkészítése

- Olvasd el: [PHASE_04_CORE_ARCHITECTURE.md](PHASE_04_CORE_ARCHITECTURE.md), [04_SYSTEM_ARCHITECTURE.md](../04_SYSTEM_ARCHITECTURE.md), [05_DATABASE_DESIGN.md](../05_DATABASE_DESIGN.md) 1–8. fejezet.
- A Docker Desktop legyen telepítve és indítható (a Phase 04 elindítja a helyi Supabase-t).
