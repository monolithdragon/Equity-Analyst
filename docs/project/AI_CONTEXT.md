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
- **Phase 03: DONE** – design system, téma, AppShell, adatmegjelenítők, DEMO dashboard; verify / build / E2E PASS; commit: `1582f3d`.
- **Phase 04: DONE** – rétegek, domain-alaptípusok, portok, env, HTTP-kliens, Supabase + Auth + RLS; verify / build / pgTAP / E2E PASS; commit: `9270da6`.
- **Phase 05: DONE** – pénzügyi motor (106 képlet, DCF, portfólió, deviza, TTM, regiszter); verify / build PASS, 439 teszt, domain-lefedettség 99,7% / 98,51%; commit: `22eb54f` (kód), `246321c` (docs).
- Következő: **Phase 06** – csak a felhasználó kifejezett utasítására.

## Kulcsdöntések (ADR)

ADR-0001 moduláris monolit · ADR-0002 Next.js + Supabase + Vercel · ADR-0003 TypeScript 6.0.3 · ADR-0004 Decimal + `numeric` + szöveges szerializáció ·
ADR-0005 adapterek + fallback + DB-kvóta · ADR-0006 adatforrások (javasolt, Phase 06-ban véglegesül) · ADR-0007 AI-függetlenség + validátor + szabálymotor ·
ADR-0008 dokumentációs struktúra · ADR-0009 magyar UI i18n nélkül · ADR-0010 Instrument + Listing modell · ADR-0011 ESLint 9.39.5 + Tailwind Turbopack-loader · ADR-0012 Cache Components + Partial Prefetching bekapcsolva · ADR-0013 shadcn `radix-nova` + `cn` csomag + `shadcn` devDependency · ADR-0014 referenciaadat a migrációkban, a seed csak helyi tesztadat · ADR-0015 pénzügyi motor API: `Money`-bemenetek, zárt `FormulaId`, központi figyelmeztetéslista.

## Fontos tények, amelyeket nem szabad elfelejteni

- Az alkalmazás verziója **0.3.0** (`package.json`, a felhasználó döntése, 2026-12-19).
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
- A Claude Code nem olvashatja a `.env*` fájlokat (deny-szabály); a kulcsokat a felhasználó adja meg. A `.env.local` Supabase-értékei kitöltve (a felhasználó, 2026-12-19).
- **Helyi Supabase: 553xx portok** (API `http://127.0.0.1:55321`, DB 55322, Studio http://127.0.0.1:55323, Mailpit 55324), mert a gépen egy másik projekt („Aura”) az 543xx portokon fut – azt nem szabad leállítani. Konfiguráció: `supabase/config.jsonc` (CLI 3.7, nem `.toml`); `enable_signup: false`, jelszó ≥ 12; realtime/storage/edge_runtime/analytics kikapcsolva.
- Kulcsok a felhasználónak: `npx supabase status -o env` → `API_URL`, `PUBLISHABLE_KEY`, `SECRET_KEY`. A Claude csak a neveket/URL-eket jelenítse meg, az értékeket ne.
- npm-szkriptek: `db:start`, `db:stop`, `db:status`, `db:reset`, `db:types` (UTF-8, a CLI „unformatted” figyelmeztetése ártalmatlan), `test:db` (pgTAP; a `plan(N)` = állítások száma).
- Rétegek: a Server Actionök a `src/server/actions/`-ben (a `features` nem érheti el az infrastruktúrát); `src/server/auth.ts` → `getCurrentUser()` (`React.cache`) / `requireUser()`. A Proxy csak optimista ellenőrzés – minden Server Action maga is ellenőrizzen.
- `src/lib/auth/paths.ts`: `sanitizeNextPath` (nyílt átirányítás ellen), `isPublicPath` (`/login`, `/auth/*`).
- Cache Components: a sütit olvasó komponens (pl. `UserMenu`) `<Suspense>`-be kerül; a `/login` a `searchParams` miatt szintén.
- `@supabase/ssr` 0.12: `setAll(cookies, headers)` – a fejléceket (no-store) is a válaszba kell írni. Kijelentkezés: `signOut({ scope: 'local' })`.
- Vitest: a `server-only` alias a `node_modules/server-only/empty.js`-re mutat. Domainben a `fetch` és a `process` is lint-hiba.
- E2E: a `setup` projekt admin API-val létrehozza az `e2e-user@example.com` helyi tesztfelhasználót (csak `127.0.0.1`/`localhost` URL-lel fut), a munkamenet a `playwright/.auth/user.json`-ba kerül (gitignore). A Playwright a `.env.local`-t `process.loadEnvFile`-lal tölti be. Ha már fut `npm run dev`: `$env:E2E_BASE_URL='http://localhost:3000'; npm run test:e2e` (a Next.js 16 egy mappából nem indít két dev szervert).
- A Next.js útvonal-bejelentője `role="alert"`-et használ → E2E-ben ne `getByRole('alert')`, hanem szöveg alapján keress.
- `DomainValidationError` (a `RangeError` leszármazottja) csak határon várható; várt helyzetre `CalcResult` / `MoneyResult` (`ok: false`).
- **Pénzügyi motor (Phase 05):** `src/domain/formulas/{general,stock,etf,dcf,portfolio}`, `src/domain/fx/fx-conversion.ts`, `src/domain/financials/ttm.ts`. Pénzösszeg-bemenet mindig `Money | null` (a képlet `CURRENCY_MISMATCH`-et ad, nem vált át – átváltás előtte P-14-gyel); arány/darabszám `Dec | null`. A DCF `Dec` + egy `currency` mező, a módszer diszkriminált unió.
- Közös képletsegédek: `formulas/calc-helpers.ts` (`prepare`, `DENOMINATOR` nevezőszabályok, `moneyRatio`, `sumWithReported` – „a közölt érték az elsődleges”, 0,5% eltérés → figyelmeztetés). Új figyelmeztetés csak a `formulas/warnings.ts`-be kerülhet; új képlet: `formula-id.ts` + `registry.ts` (a regiszter-teszt a kódhelyet is ellenőrzi).
- Tesztsegédek: `formulas/test-helpers.ts` (`usd()`, `d()`, `okValue`, `expectClose` 1e-9 relatív tűréssel, `expectFailure`), `dcf/test-fixtures.ts` (`VERIFIED_FCFF` = a 199/7-es példa), `portfolio/test-fixtures.ts`; ezek a lefedettségből kimaradnak. Tesztfájlból tesztfájlt ne importálj (a Vitest újra lefuttatná); az `import.meta.glob` mintából a `*.test.ts`-t ki kell zárni.
- A lefedettségi küszöb a `vitest.config.mts`-ben: `src/domain/**` ≥ 95% sor, ≥ 90% ág (`npm run test:coverage`).
- Python-szkriptek Windowson: `open(…, newline='')`, különben CRLF sorvég kerül a fájlba (a repó LF-et vár).

## Ellenőrizendő pontok (ELLENŐRIZENDŐ a dokumentumokban)

FMP és Finnhub ingyenes keretének lefedettsége · Alpha Vantage fundamentumok/ETF_PROFILE ingyenes elérhetősége · filings.xbrl.org felhasználási feltételei ·
GLEIF licence · Gemini/Groq ingyenes feltételei és adatfelhasználása · Vercel Hobby cron-korlátai · Supabase Free mentései ·
a Zod 4 API-ja (`z.url()`, `z.email()`, `z.preprocess` – Phase 04-ben ellenőrizve, működik).
