# AI-kontextus (átadó a következő munkamenetnek)

> Ezt a fájlt minden munkamenet elején olvasd el a `CLAUDE.md` után. Rövid, tényszerű állapotleírás; a részletek a hivatkozott dokumentumokban vannak.

## Projekt egy bekezdésben

Equity Analyst: személyes használatú Next.js 16 + Supabase webalkalmazás részvény-, ETF- és portfólióelemzésre, magyar felülettel.
A számításokat egy determinisztikus, Decimal.js-alapú domain-motor végzi; az AI csak értelmez, validált strukturált kimenettel és szabályalapú tartalékkal.
Az adatforrások adapterekkel, fallback-lánccal és Postgres-alapú kvótával csatlakoznak.

## Aktuális állapot (2026-12-19)

- **Phase 00: DONE**; commit: `cab0b07`.
- **Phase 01: DONE** – üres Next.js 16.5.3 váz a gyökérben, minden ellenőrzés PASS (Docker is); commit: `9132f77`. A `.env.local` létezik (üres értékekkel).
- **Phase 02: DONE** – váz, formázók, tesztkeret; verify / build / E2E PASS; commit: `d473864`.
- **Phase 03: REVIEW** – design system, téma, AppShell, adatmegjelenítők, DEMO dashboard; verify / build / E2E PASS; a commit a felhasználó jóváhagyására vár.
- Következő: **Phase 04** – csak a Phase 03 commitja és a felhasználó kifejezett utasítása után.

## Kulcsdöntések (ADR)

ADR-0001 moduláris monolit · ADR-0002 Next.js + Supabase + Vercel · ADR-0003 TypeScript 6.0.3 · ADR-0004 Decimal + `numeric` + szöveges szerializáció ·
ADR-0005 adapterek + fallback + DB-kvóta · ADR-0006 adatforrások (javasolt, Phase 06-ban véglegesül) · ADR-0007 AI-függetlenség + validátor + szabálymotor ·
ADR-0008 dokumentációs struktúra · ADR-0009 magyar UI i18n nélkül · ADR-0010 Instrument + Listing modell · ADR-0011 ESLint 9.39.5 + Tailwind Turbopack-loader · ADR-0012 Cache Components + Partial Prefetching bekapcsolva · ADR-0013 shadcn `radix-nova` + `cn` csomag + `shadcn` devDependency.

## Fontos tények, amelyeket nem szabad elfelejteni

- Node 26.10.0 / npm 12.2.0 a fejlesztői gépen; Docker telepítve; a Supabase CLI devDependencyként, `npx`-szel fut.
- A `vite` a Vitest 5 **peer-függősége** – külön kell telepíteni (`vite@8.4.4`).
- Az `eslint-config-next@16.5.3` és a `typescript-eslint` csak a `typescript <6.1.0` verziót támogatja.
- Az ESLint 10-et a Next.js-pluginok még nem támogatják → `eslint@9.39.5` (ADR-0011).
- A Tailwind a `@tailwindcss/turbopack` loaderrel, a `next.config.ts`-ben van bekötve; `postcss.config.mjs` nincs.
- A `next.config.ts`-ben `cacheComponents: true` és `partialPrefetching: true` marad (ADR-0012): gyorsítótárazás csak `'use cache'`-sel; `runtime` export tilos; navigáláskor az `<Activity>` megőrzi az oldalállapotot.
- Next.js 16.5 hibahatár: `error.tsx` / `global-error.tsx` propjai `error: unknown` és `retry` (nem `reset`).
- A Vitest konfigurációja `vitest.config.mts` (nem `.ts`); projektek: `unit` (`*.test.ts`, Node) és `dom` (`*.test.tsx`, jsdom). Az E2E a 3100-as porton saját dev-szervert indít.
- Az `Intl.NumberFormat` a `1.005` számot is helyesen kerekíti; a decimális szöveg előnye a ~17 értékes jegy feletti pontosság. A `new Date('2026-02-30…')` csendben továbbgörget – dátumot mindig visszaellenőrizni.
- A `public/` mappa Next.js-mintaképei (`next.svg` stb.) már nincsenek használatban – takarításuk külön feladat.
- A `typecheck` szkript `next typegen && tsc --noEmit` (a `LayoutProps` generált típus miatt).
- Az `AGENTS.md`-t a `next dev` újragenerálja; verziókezelt fájl.
- A PostgREST a `numeric` értéket JSON-számként adja → `::text` castolás kell.
- A veszteség szövegszíne `#c62828` / sötétben `#eb6263` (kontraszt ≥ 4,5:1); a grafikonpaletta sorrendje kötött.
- shadcn: Radix-alapú (`asChild` működik); új komponens: `npx shadcn@4.24.1 add <név> -y`, utána `npm run format`. A `cn()` a `cn` csomagból jön (`src/lib/utils.ts`), nem `clsx`/`tailwind-merge`.
- A `globals.css` végén vannak a saját tokenek; a `.dark` blokk a `--chart-1…5`-öt is felülírja (különben szürke). Saját osztályok: `bg-page`, `bg-surface`, `text-ink`, `text-ink-muted`, `border-hairline`, `text-gain`, `text-loss`, `*-status-*`, `*-series-1…8`.
- A Prettier Tailwind-pluginja a `tailwindStylesheet` beállítással ismeri a tokeneket (`.prettierrc.json`).
- A `TooltipProvider` a gyökér-layoutban van; a `Toaster` (Sonner) is.
- A dashboard minden kártyáján `DemoBadge` van → E2E-ben `getByTestId('demo-badge').first()`.
- A Claude Code nem olvashatja a `.env*` fájlokat (deny-szabály); a kulcsokat a felhasználó adja meg.

## Ellenőrizendő pontok (ELLENŐRIZENDŐ a dokumentumokban)

FMP és Finnhub ingyenes keretének lefedettsége · Alpha Vantage fundamentumok/ETF_PROFILE ingyenes elérhetősége · filings.xbrl.org felhasználási feltételei ·
GLEIF licence · Gemini/Groq ingyenes feltételei és adatfelhasználása · Vercel Hobby cron-korlátai · Supabase Free mentései ·
a Zod 4 API-ja.
