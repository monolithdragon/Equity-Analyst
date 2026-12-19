# 03 – Technológiai stack

| Mező | Érték |
|---|---|
| Verzióellenőrzés dátuma | 2026-12-19 (npm registry, `npm view <csomag> version`) |
| Fejlesztői gép (tény) | Windows 11 Pro · Node.js 26.10.0 · npm 12.2.0 · Git 2.56.1 · VS Code · Docker Desktop · Claude Code |

> **Szabály:** a verziókat a Phase 01-ben **pontosan** rögzítjük (`save-exact`), hogy a projekt mindenhol ugyanúgy épüljön.
> Új csomag telepítése előtt mindig ellenőrizni kell az aktuális verziót és a kompatibilitást.

## 1. A stack áttekintése

```text
┌───────────────────────── Böngésző ─────────────────────────┐
│ React 19 · Tailwind CSS 4 · shadcn/ui · Recharts           │
│ TanStack Query (kliens-cache) · React Hook Form + Zod      │
└──────────────────────────┬─────────────────────────────────┘
                           │ HTTP (Server Components, Server Actions, Route Handlers)
┌──────────────────────────▼─────────────────────────────────┐
│ Next.js 16 (App Router) – Node.js futtatókörnyezet          │
│ TypeScript 6 (strict) · Zod · Decimal.js · server-only      │
│ domain / application / infrastructure rétegek               │
└──────────┬──────────────────────────────┬──────────────────┘
           │ @supabase/ssr, supabase-js   │ fetch (időkorláttal, újrapróbálással)
┌──────────▼──────────┐        ┌──────────▼───────────────────────────────┐
│ Supabase            │        │ Külső API-k: SEC EDGAR, filings.xbrl.org, │
│ PostgreSQL + Auth   │        │ OpenFIGI, Frankfurter, Alpha Vantage, FMP,│
│ + RLS               │        │ AI-szolgáltatók                          │
└─────────────────────┘        └──────────────────────────────────────────┘
```

## 2. Futtatókörnyezet és eszközök

| Eszköz | Verzió | Szerep | Megjegyzés |
|---|---|---|---|
| Node.js | 26.10.0 | JavaScript futtatókörnyezet a gépen és a szerveren | A Next.js 16.5.3 `node >=20.9.0`-t, a Vitest 5.1.2 `>=26.0.0`-t is elfogad – kompatibilis |
| npm | 12.2.0 | Csomagkezelő | A projekt az npm-et használja (nincs pnpm/yarn) |
| Git | 2.56.1 | Verziókezelés | |
| VS Code | aktuális | Kódszerkesztő | Ajánlott bővítmények: ESLint, Tailwind CSS IntelliSense, Prettier, Playwright Test |
| Docker Desktop | aktuális | A helyi Supabase futtatásához | A Phase 04-től szükséges |
| Supabase CLI | 3.7.0 (npm: `supabase`) | Helyi adatbázis, migrációk | Fejlesztői függőségként, `npx supabase …` paranccsal |
| Claude Code | aktuális | AI-fejlesztői asszisztens | |

## 3. Alkalmazás-függőségek (futásidő)

| Csomag | Verzió | Mire való? | Miért ez? |
|---|---|---|---|
| `next` | 16.5.3 | Webframework (szerver + routing + build) | Kötelező stack; App Router, Server Components, Server Actions |
| `react`, `react-dom` | 19.3.1 | Felhasználói felület komponensekből | A Next.js 16 peer-függősége (`^19.0.0`) |
| `tailwindcss` | 4.3.5 | Utility-first CSS | Kötelező stack; v4: CSS-alapú konfiguráció (`@theme`). Bekötés: `@tailwindcss/turbopack` loader a `next.config.ts`-ben ([ADR-0011](adr/ADR-0011-eslint-9-and-tailwind-turbopack.md)) |
| shadcn/ui (CLI: `shadcn`) | 4.24.1 | Kész, testreszabható UI-komponensek forráskódként | Nem futásidejű csomag: a komponensek a projektbe másolódnak (`src/components/ui`). **devDependency**: a CLI-n kívül csak a build közbeni `shadcn/tailwind.css` importhoz kell ([ADR-0013](adr/ADR-0013-shadcn-radix-nova-and-cn.md)) |
| `radix-ui` | 1.9.1 | Akadálymentes építőelemek (menü, párbeszédablak, panel) | A shadcn `radix-nova` stílusa erre épül (a shadcn telepíti) |
| `cn` | 0.5.2 | Tailwind-osztályok összefűzése, ütközésfeloldás (`cn()`) | A shadcn hivatalos csomagja, a `clsx` + `tailwind-merge` utódja ([ADR-0013](adr/ADR-0013-shadcn-radix-nova-and-cn.md)) |
| `class-variance-authority` | 0.7.1 | Komponensváltozatok (pl. gomb `variant`, `size`) | A shadcn telepíti |
| `lucide-react` | 1.94.0 | Ikonok | A shadcn telepíti |
| `tw-animate-css` | 1.5.0 | Megjelenési animációk (menü, panel) | A shadcn telepíti |
| `cmdk` | 1.1.1 | Parancspaletta (`Command`; a Phase 06 keresője) | A shadcn telepíti |
| `sonner` | 2.0.8 | Felugró értesítések (toast) | A shadcn telepíti |
| `recharts` | 3.11.3 | Grafikonok | Aktívan karbantartott, React 19-et támogat (peer: `^19.0.0`) |
| `react-hook-form` | 7.94.0 | Űrlapkezelés | Kötelező stack |
| `@hookform/resolvers` | 7.0.22 | Zod-séma bekötése az űrlapba | |
| `zod` | 4.6.7 | Futásidejű validálás (űrlap, API-válasz, környezeti változók) | Kötelező stack |
| `@tanstack/react-query` | 5.108.9 | Kliensoldali adat-cache és frissítés | Csak ott, ahol interaktív kliens-lekérés kell (keresés, frissítés) |
| `decimal.js` | 10.6.0 | Pontos decimális aritmetika | Lásd [ADR-0004](adr/ADR-0004-decimal-arithmetic-for-money.md) |
| `@supabase/supabase-js` | 2.120.1 | Supabase kliens | |
| `@supabase/ssr` | 0.12.7 | Sütialapú munkamenet Next.js-ben | A régi `auth-helpers` helyett ez a támogatott |
| `next-themes` | 0.4.6 | Sötét/világos mód váltása | |
| `server-only` | 0.0.1 | Build-hibát ad, ha szerverkód a kliensbe kerülne | Titokvédelem |

A Phase 06-ban, 09-ben és 10-ben további csomagok jöhetnek (pl. CSV/XLSX-feldolgozó, AI SDK). Ezeket a fázis elején
ellenőrizzük és ADR-ben rögzítjük.

## 4. Fejlesztői függőségek

| Csomag | Verzió | Mire való? |
|---|---|---|
| `typescript` | **6.0.3** | Típusellenőrzés – lásd lent, miért nem 7.x |
| `@types/node` | 26.6.12 | Node.js típusdefiníciók |
| `@types/react`, `@types/react-dom` | 19.3.4 / 19.3.0 | React típusdefiníciók |
| `@tailwindcss/turbopack` | 4.3.5 | A Tailwind CSS Turbopack-loadere ([ADR-0011](adr/ADR-0011-eslint-9-and-tailwind-turbopack.md)) |
| `eslint` | **9.39.5** | Kódhibák és szabálysértések keresése – a 10.x-et a Next.js-pluginok még nem támogatják ([ADR-0011](adr/ADR-0011-eslint-9-and-tailwind-turbopack.md)) |
| `eslint-config-next` | 16.5.3 | Next.js-specifikus ESLint-szabályok |
| `vitest` | 5.1.2 | Unit- és komponens-tesztfuttató |
| `@vitejs/plugin-react` | 6.3.1 | React-támogatás a Vitestben |
| `@testing-library/react` | 16.3.3 | Komponensek tesztelése felhasználói szemszögből |
| `@testing-library/jest-dom` | 8.0.0 | Olvasható DOM-ellenőrzések (`toBeInTheDocument`) |
| `jsdom` | 31.3.0 | Böngészőszimuláció a komponens-tesztekhez |
| `@playwright/test` | 1.66.1 | E2E (végponttól végpontig tartó) böngészőtesztek |
| `supabase` | 3.7.0 | Supabase CLI |
| `prettier` (+ `prettier-plugin-tailwindcss`) | 3.10.3 (+ 0.8.1) | Egységes kódformázás |

## 5. Fontos kompatibilitási döntés: TypeScript 6.0.3 (nem 7.x)

**Tény (2026-12-19):** az npm `latest` címkéje a TypeScript 7.1.2. A TypeScript 7 a fordító Go nyelvű, natív átírata
(a Microsoft 2026. július 8-án jelentette be), és még **nem tartalmazza a JavaScriptből hívható fordító-API-t**.

**Tény:** az `eslint-config-next@16.5.3` és a `typescript-eslint@8.76.0` peer-függősége: `typescript: >=4.8.4 <6.1.0`.

**Döntés:** a `typescript` csomag **6.0.3** verzión rögzül. A TS 7-re a későbbi átállást akkor vizsgáljuk újra, ha a
`typescript-eslint` és a Next.js hivatalosan támogatja. Részletek: [ADR-0003](adr/ADR-0003-typescript-6-pin.md).

## 6. Hosting és szolgáltatások

| Szolgáltatás | Csomag | Felhasználás | Korlát (ellenőrizve: 2026-12-19) |
|---|---|---|---|
| Vercel | Hobby (ingyenes) | Next.js hosting, napi cron-feladat | **Csak személyes, nem kereskedelmi használatra** (Vercel Fair Use / ToS) |
| Supabase | Free | PostgreSQL, Auth | 500 MB adatbázis/projekt; 2 aktív projekt; **1 hét alacsony aktivitás után a projekt szüneteltetésre kerül**; a szüneteltetett projekt 1 éven belül visszaállítható a Supabase Studióból |

> A Supabase szüneteltetési szabályáról és a mentési lehetőségekről a [12_DEPLOYMENT.md](12_DEPLOYMENT.md) ír részletesen.

## 7. Elvetett vagy tiltott alternatívák

| Alternatíva | Ok |
|---|---|
| React Native, Expo, Expo Router, natív mobil UI-könyvtárak | A felhasználó kifejezetten tiltotta; a termék webalkalmazás |
| Pages Router | Az App Router a kötelező, modernebb megoldás |
| `@supabase/auth-helpers-nextjs` | Elavult; helyette `@supabase/ssr` |
| Natív `number` pénzügyi számításra | Lebegőpontos hibák (pl. `0.1 + 0.2 !== 0.3`) |
| Prisma / Drizzle ORM | A Supabase kliens és SQL-migrációk elegendők; kevesebb függőség (KISS) |
| i18n-könyvtár (next-intl stb.) | Egynyelvű (magyar) felület; lásd [ADR-0009](adr/ADR-0009-hungarian-ui-without-i18n-library.md) |
| Redux / Zustand | A szerverállapotot a Server Components és a TanStack Query kezeli; a kevés kliensállapothoz elég a React állapot |
| Nem hivatalos Yahoo Finance végpontok, weboldal-scraping | Instabil, a felhasználási feltételek tiltják; kritikus funkció nem épülhet rá |

## 8. Hivatkozások (hivatalos dokumentáció)

- Next.js: https://nextjs.org/docs (Proxy: https://nextjs.org/docs/app/api-reference/file-conventions/proxy; TypeScript: https://nextjs.org/docs/app/api-reference/config/typescript)
- React: https://react.dev
- Tailwind CSS: https://tailwindcss.com/docs
- shadcn/ui: https://ui.shadcn.com/docs
- Supabase SSR + Next.js: https://supabase.com/docs/guides/auth/server-side/nextjs
- Supabase Free projekt szüneteltetése: https://supabase.com/docs/guides/platform/free-project-pausing
- Zod: https://zod.dev · TanStack Query: https://tanstack.com/query · Recharts: https://recharts.org
- Decimal.js: https://mikemcl.github.io/decimal.js/
- Vitest: https://vitest.dev · Playwright: https://playwright.dev
- TypeScript 7 bejelentés: https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/
- Vercel Fair Use: https://vercel.com/docs/limits/fair-use-guidelines
