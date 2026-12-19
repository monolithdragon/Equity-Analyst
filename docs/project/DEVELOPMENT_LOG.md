# Fejlesztési napló

Időrendben rögzíti, mi történt, milyen ellenőrzés futott, és mi lett az eredménye. A státuszok: `PASS` · `FAIL` · `NOT RUN` · `BLOCKED` · `NEEDS REVIEW`.

---

## 2026-12-19 – Phase 00: tervezés és dokumentáció

**Elvégzett munka (tény):**
- A munkakönyvtár felmérése: üres → `NEW PROJECT` mód.
- Környezet: Node 26.10.0, npm 12.2.0, Git 2.56.1, VS Code, Docker, Claude Code telepítve; Supabase CLI és pnpm nincs.
- 4 tisztázó kérdés → döntések: személyes használat; globális piacok; UCITS holdings: hivatalos fájlimport; minden magyarul.
- Csomagverziók lekérdezése az npm-ről (`npm view`); peer-függőségek vizsgálata → TypeScript 6.0.3 rögzítése (ADR-0003); a `vite` mint Vitest-peer felismerése.
- Kutatás: SEC EDGAR, filings.xbrl.org, OpenFIGI, Frankfurter, Alpha Vantage, Twelve Data, FMP, Finnhub, EODHD, Stooq; Gemini, Groq, Mistral, Claude API; Next.js 16 Proxy; Supabase SSR; Supabase Free szüneteltetés; Vercel Hobby. Az FMP árazási oldala HTTP 403-at adott, a Finnhubé JavaScripttel renderelt – ezért ELLENŐRIZENDŐ.
- Dokumentumok: `docs/00…13`, `docs/adr/` (10 ADR + sablon + index), `docs/phases/` (14), `docs/project/` (7); `CLAUDE.md`, `.claude/settings.json`, `.claude/rules/*`, `README.md`, `.gitignore`.

**Ellenőrzések:**

| Ellenőrzés | Módszer | Eredmény |
|---|---|---|
| A képletek tesztértékeinek újraszámolása (25 érték) | PowerShell, double pontosság | **PASS** – 2 eltérés a 9. tizedesjegyben (S-47, S-48) javítva |
| Szövegszín-kontrasztok (WCAG-képlet) | PowerShell | **PASS** – `#c62828` 5,62:1; `#eb6263` 5,41:1; `#006c10` 6,66:1; `#53c556` 7,94:1; `#666666` 5,74:1; `#9c9c9c` 6,40:1. A korábbi `#dc3c3d` (4,41:1) cserélve |
| Kötelező dokumentumok (13 + 14) | Python-ellenőrző (scratch, csak olvas) | **PASS** |
| A fázisdokumentumok 21 fejezete (sorrend + pontos cím) | Python-ellenőrző + a Phase 00 PowerShell-parancsa | **PASS** – 14/14 fájl × 21 fejezet |
| A képletek száma, folytonossága | Python-ellenőrző + PowerShell | **PASS** – S 50, E 27, P 14, X 15 |
| Relatív linkek és horgonyok | Python-ellenőrző (GitHub-féle horgonyképzés) | **PASS** – 190 link, 0 törött (az első futásban egy hamis találat volt egy beágyazott kódrészletben; a szkript javítva) |
| Tiltott homályos megfogalmazás | Python-ellenőrző | **PASS** – csak idézetként (tiltó szabályban) szerepel |
| Titok- és személyesadat-minták | Python-ellenőrző | **PASS** – 0 találat |
| Verziók egyezése (03 ↔ Phase 01/02) | Python-ellenőrző | **PASS** |
| Fázissorrend (áttekintés, backlog) | Python-ellenőrző | **PASS** |
| ADR-index | Python-ellenőrző | **PASS** – 11 hivatkozás, mind létezik |
| `git init -b main` | Git | **PASS** – üres repository, 5 nem követett elem, commit nincs |

**Megjegyzés:** a T-05-01 (a tesztértékek független újraszámolása táblázatkezelővel) a Phase 05 elején kötelező; a PowerShell-ellenőrzés ezt nem helyettesíti teljesen.

---

## 2026-12-19 – Phase 01: fejlesztőkörnyezet és üres Next.js projekt

**Elvégzett munka (tény):**
- Eszközök: Node 26.10.0, npm 12.2.0, Git 2.56.1, VS Code 1.151.1, Docker 29.10.1 (a motor nem futott).
- Git: név, e-mail, `init.defaultBranch=main` már beállítva; `core.autocrlf=false` **repó-szinten** (a rendszer-szintű érték `true`).
- `npm view`: minden tervezett verzió elérhető; a `create-next-app@16.5.3 --help` minden tervezett kapcsolót tartalmaz.
- `.npmrc`, `.gitattributes`; váz a `stock-etf-analyzer` almappába, áthelyezés a gyökérbe. Kihagyva (már létezett): `.gitignore`, `README.md` – átnézve, a gyökérbeli változat szigorúbb / projekt-specifikus, nincs átvenni való. Az almappa törölve.
- Pontos verziók telepítve; ESLint 10 → 9.39.5 a peer-hiba miatt; `npm prune` két maradék csomagot eltávolított (ADR-0011).
- Szkriptek, `engines`, `version: 0.0.0`; Prettier + `.vscode/*`; `.env.example`. A Prettier a `.claude/rules/30…`, `40…` YAML-fejlécében `"` → `'` cserét végzett (jelentésben azonos).
- Dokumentáció: ADR-0011, `03_TECHNOLOGY_STACK.md`, `04_SYSTEM_ARCHITECTURE.md`, Phase 01 (végrehajtási eltérések), projektállapot-dokumentumok.

**Ellenőrzések:**

| # | Ellenőrzés | Módszer | Eredmény |
|---|---|---|---|
| 1 | Node-verzió | `node --version` | **PASS** – v26.10.0 |
| 2 | Pontos verziók, peer-hibák | `npm ls`, `grep '^\|~' package.json` | **PASS** – tiszta fa, nincs `^`/`~` (az első futás ESLint 10-zel **FAIL** volt) |
| 3 | Fejlesztői szerver | `npm run dev` + `curl http://localhost:3000/` | **PASS** – HTTP 200 |
| 4 | Lint | `npm run lint` | **PASS** – 0 hiba |
| 5 | Típusellenőrzés | `npm run typecheck` (tiszta `.next` után) | **PASS** (az első futás `tsc --noEmit`-tel **FAIL** volt: TS2304 `LayoutProps`) |
| 6 | Build | `npm run build` | **PASS** – „Compiled successfully” |
| 7 | Formázás | `npm run format:check` | **PASS** |
| 8 | Titokvédelem | `git check-ignore -v .env.local` | **PASS** – `.gitignore:26` |
| 9 | Docker | `docker info` | **FAIL** – a Docker Desktop motorja nem futott |
| – | `.env.local` létezik | `Test-Path` (tartalom nem olvasva) | **PASS** – a felhasználó hozta létre |
| – | Commit | `git commit` | **PASS** – a felhasználó jóváhagyásával |

---

## 2026-12-19 – A projekt átnevezése: Equity Analyst

**Elvégzett munka (tény):** a felhasználó döntése alapján a projekt neve mindenhol **Equity Analyst**. Leképezés: „Stock & ETF Analyzer” → „Equity Analyst”;
npm-csomagnév `stock-etf-analyzer` → `equity-analyst` (az npm nem enged szóközt és nagybetűt); SEC User-Agent-minta `StockEtfAnalyzer` → `EquityAnalyst`.
Érintett: `package.json`, `package-lock.json` (`npm install --package-lock-only`), `CLAUDE.md`, `README.md`, `.gitignore`, `.env.example`, `docs/04`, `docs/07`,
Phase 00/01/02/03/05/13, `AI_CONTEXT.md`. A fenti Phase 01-bejegyzés a régi almappanevet tényként, változatlanul őrzi.
A `.env.local` megjegyzéssoraiban a régi név maradt – a fájlt Claude Code nem módosíthatja (a felhasználó átírhatja; funkcionális hatása nincs).

---

## 2026-12-19 – Phase 01 lezárása

| Ellenőrzés | Módszer | Eredmény |
|---|---|---|
| Docker motor | `docker info` | **PASS** – Server 29.10.1, Docker Desktop (a felhasználó elindította) |
| Konténerfuttatás | `docker run --rm hello-world` | **PASS** |

A Phase 01 minden elfogadási kritériuma teljesült → **DONE**. Következő: Phase 02 (READY), a felhasználó utasítására.

---

## 2026-12-19 – Phase 02 végrehajtása (Next.js Foundation)

**Elvégzett munka (tény):** T-02-01…T-02-09 a fázisdokumentum szerint. A mintaoldal (`src/app/page.tsx`) törölve (`git rm`), rétegmappák `.gitkeep`-pel;
9 tesztcsomag pontos verzióval (a verziók `npm view`-val ellenőrizve, mind egyezett a tervvel); Playwright Chromium letöltve; gyökér-layout, `(app)` layout,
7 oldal, hibaoldalak, `DemoBadge`, `PagePlaceholder`, formázók, Vitest- és Playwright-konfiguráció, `package.json` szkriptek.

**Eltérések a tervtől** (részletesen: Phase 02, 18. fejezet): `retry` + `error: unknown` a hibahatárokban (Next.js 16.5 docs); `LayoutProps<'/'>` a gyökér-layoutban;
oldalsáv-felirat „Equity Analyst”; a hibás `1.005`-teszt cseréje (első futás **FAIL**, a mérés a tervet cáfolta); `formatDate` nem létező napra is hibát dob
(a Node `2026-02-30` → `2026-03-02`-t adott); `vitest.config.mts` (Vite-figyelmeztetés miatt); ADR-0012 (Cache Components marad).

**Ellenőrzések:**

| # | Ellenőrzés | Módszer | Eredmény |
|---|---|---|---|
| 1 | Függőségi fa | `npm ls` | **PASS** – nincs `invalid` / `missing`; 0 sérülékenység |
| 2 | Unit + komponens tesztek | `npm run test` | **PASS** – 17/17 (első futás: **FAIL** 1 – téves tervbeli elvárás, lásd fent) |
| 3 | Lint + típus + teszt | `npm run verify` | **PASS** |
| 4 | Formázás | `npm run format:check` | **PASS** |
| 5 | Build | `npm run build` | **PASS** – `/`, `/compare`, `/etfs`, `/portfolio`, `/settings`, `/stocks`, `/watchlist`, `/_not-found` statikus |
| 6 | E2E | `npm run test:e2e` | **PASS** – 8/8 (7 oldal címsor + DEMO jelvény + oldalcím; 404) |
| 7 | Lefedettség | `npm run test:coverage` | Tájékoztató: 93,87% sor / 92,1% ág (küszöb a Phase 05-ben) |
| 8 | Kézi böngészős kipróbálás | – | **NOT RUN** – az E2E automatikusan lefedi; a felhasználó ellenőrizheti |
| – | Commit | `git commit` | **PASS** – `d473864`, a felhasználó jóváhagyásával |

A Phase 02 minden elfogadási kritériuma teljesült → **DONE**. Következő: Phase 03 (READY), a felhasználó utasítására.

---

## 2026-12-19 – Phase 03 végrehajtása (UI/UX Foundation)

**Elvégzett munka (tény):** T-03-01…T-03-11 a fázisdokumentum szerint. `npm view`: `shadcn` 4.24.1, `next-themes` 0.4.6, `recharts` 3.11.3, `lucide-react` 1.94.0 – mind egyezett a tervvel.
`npx shadcn@4.24.1 init --help` átnézve; init Radix-alappal és Nova presettel; 18 komponens (21 fájl); design tokenek; téma; navigáció ikonokkal és `isActivePath`;
`SidebarNav`, `MobileNav`, `Topbar`, `AppShell`, `PageHeader`; 6 adatmegjelenítő; 4 visszajelző; DEMO dashboard (KPI-k, grafikon/táblázat, pozíciók, figyelmeztetések); beállítások oldal témaválasztóval.

**Eltérések a tervtől** (részletesen: Phase 03, 18. fejezet; [ADR-0013](../adr/ADR-0013-shadcn-radix-nova-and-cn.md)): nem interaktív init kapcsolókkal (a CLI alapértelmezése Base UI, és egy
dokumentálatlan preset-kérdés jött); `cn@0.5.2` a `clsx` + `tailwind-merge` helyett; `shadcn` → devDependency; a Geist webfont eltávolítva; a `.dark` blokkban a `--chart-*`
felülírása (a terv hibája: sötét módban szürke lett volna); `TooltipProvider`; márkanév „Equity Analyst”; figyelmeztetés-blokk és minden kártyán DEMO-jelvény; Y-tengely
automatikus tartománnyal és 2 tizedessel (képernyőkép alapján: 0-tól lapos, 1 tizedesnél félrevezető osztás); a Phase 02 oldalain a `neutral-*` színek tokenre cserélve;
`.prettierrc.json` → `tailwindStylesheet`; `navigation.spec.ts` → `.first()`.

**Ellenőrzések:**

| # | Ellenőrzés | Módszer | Eredmény |
|---|---|---|---|
| 1 | Függőségi fa | `npm ls`, `npm ls next-themes recharts lucide-react` | **PASS** – nincs `invalid` / `missing` / peer-hiba; 0 sérülékenység |
| 2 | Lint + típus + unit/komponens | `npm run verify` | **PASS** – 0 lint-hiba (2 figyelmeztetés a nem verziókezelt `coverage/` riportfájlokban, nem a forráskódban); 29/29 teszt |
| 3 | Formázás | `npm run format:check` | **PASS** |
| 4 | Build | `npm run build` | **PASS** – mind a 8 útvonal statikus |
| 5 | E2E | `npm run test:e2e` | **PASS** – 11/11 (7 oldal + 404, sötét téma megmarad újratöltés után, világos téma kiválasztása, mobilmenü 375 px-en) |
| 6 | Szövegkontraszt a renderelt oldalon | Playwright-szkript (scratch): `getComputedStyle` + WCAG-képlet, `bg-surface` / `bg-page` háttéren | **PASS** – világos: `text-gain` 6,66 / 6,33; `text-loss` 5,62 / 5,34; `text-ink-muted` 5,74 / 5,45; `text-ink` 17,58 / 16,70. Sötét: `text-gain` 7,94 / 8,89; `text-loss` 5,41 / 6,05; `text-ink-muted` 6,40 / 7,17; `text-ink` 15,29 / 17,12 (mind ≥ 4,5:1) |
| 7 | Vizuális ellenőrzés | Playwright-képernyőképek (1440 px világos + sötét, 375 px mobilmenü), átnézve | **PASS** – a Y-tengely két hibáját ez tárta fel, javítva |
| 8 | Grafikon ↔ táblázat váltó | Playwright-szkript | **PASS** – a táblázat 6 sort mutat magyar dátum- és pénzformátummal |
| 9 | „Ugrás a tartalomra” | Playwright: első Tab a `/stocks` oldalon | **PASS** – a link kapja a fókuszt |
| 10 | Kézi böngészős kontrasztmérés (DevTools) és teljes billentyűzetes bejárás | – | **NOT RUN** – a 6. és 9. pont automatikusan lefedi; a felhasználó ellenőrizheti |
| – | Commit | `git commit` | **PASS** – `1582f3d`, a felhasználó jóváhagyásával |

A Phase 03 minden elfogadási kritériuma teljesült → **DONE**. Következő: Phase 04 (READY), a felhasználó utasítására.

---

## 2026-12-19 – Phase 04 végrehajtása (Core Architecture)

**Elvégzett munka (tény):** T-04-01…T-04-11 a fázisdokumentum szerint. Előfeltételek: Phase 03 DONE, tiszta munkafa, `docker info` PASS.
`npm view`: `decimal.js` 10.6.0, `zod` 4.6.7, `@supabase/supabase-js` 2.120.1, `@supabase/ssr` 0.12.7, `server-only` 0.0.1, `supabase` 3.7.0 – mind egyezett a tervvel.
Átnézve: a Next.js 16.5 saját dokumentációja (`node_modules/next/dist/docs`: Proxy, adatbiztonság, Cache Components + `cookies()`), a `@supabase/ssr` 0.12 típusdokumentációja (`setAll` fejlécei), a Zod 4 API-ja.
Domain-típusok TDD-vel (először piros tesztek), application-hibák és portok, env, `fetchJson`, rétegszabályok, kompozíciós gyökér, Supabase init/start, M01 migráció, pgTAP-teszt, SSR-kliensek, Proxy, `/login`, felhasználói menü, E2E-setup.

**Akadályok és megoldásuk:**
- Az első `supabase start` 10 percig állt: a gépen egy másik helyi Supabase-projekt („Aura”, nem e munkamenet indította) foglalja az 543xx portokat. Az általam indított folyamat leállítva, az „Aura” érintetlen; a projekt a 553xx portokra került.
- A CLI 3.7 `config.jsonc`-t generál; felajánl egy kísérleti „új helyi stacket” is – nem kapcsoltam be (kísérleti; a felhasználó döntése).
- A pgTAP első futása „Bad plan” (14 tervezett, 13 állítás) → `plan(13)`.
- A `fetchJson` megszakítás-tesztje elsőre időtúllépett: a tesztsegédlet nem kezelte a már megszakított jelet (a valódi `fetch` igen) → a segédlet javítva.
- Az E2E nem tudott dev szervert indítani, mert a felhasználó dev szervere futott (a Next.js 16 egy mappából egyet enged) → `E2E_BASE_URL` opció a `playwright.config.ts`-ben; a felhasználó szerverét nem állítottam le.

**Eltérések a tervtől:** 21 pont, részletesen a Phase 04 dokumentum 18. fejezetében; döntés: [ADR-0014](../adr/ADR-0014-reference-data-in-migrations.md).

**Ellenőrzések:**

| # | Ellenőrzés | Módszer | Eredmény |
|---|---|---|---|
| 1 | Függőségek | `npm install --save-exact`, `npm ls` | **PASS** – pontos verziók, 0 sérülékenység |
| 2 | Domain unit tesztek (TDD) | `vitest run --project unit src/domain` | előbb **FAIL** (a modulok hiányoztak – szándékos piros fázis), majd **PASS** – 44/44 (köztük `dec('1.005').toFixed(2)` = `1.00`, `dec('abc')` hibát dob, `addMoney` → `CURRENCY_MISMATCH`) |
| 3 | Rétegszabály | Szándékosan rossz importok 3 próbafájlban, `npx eslint`, majd a fájlok törlése | **PASS** – 10/10 tiltott import / globális hibát adott; a megengedettek nem |
| 4 | Lint + típus + unit/komponens | `npm run verify` | **PASS** – 0 hiba, 0 figyelmeztetés; 113/113 teszt (env 5, HTTP 11, auth-útvonalak 21, AppError 2) |
| 5 | Formázás | `npm run format:check` | **PASS** |
| 6 | Helyi Supabase | `npx supabase start`, `docker ps` | **PASS** – 7 konténer healthy; a migráció és a seed lefutott |
| 7 | Típusgenerálás | `npm run db:types` | **PASS** – `currencies`, `profiles`; UTF-8 |
| 8 | RLS | `npm run test:db` (pgTAP) | **PASS** – 13/13 (első futás **FAIL**: hibás `plan`-szám) |
| 9 | Build | `npm run build` (a végleges kódon újrafuttatva) | **PASS** – a `/login` részleges előrenderelés, Proxy aktív |
| 10 | E2E | `$env:E2E_BASE_URL='http://localhost:3000'; npx playwright test` | **PASS** – 18/18 (setup; 6 auth-teszt: átirányítás `next`-tel, hibás jelszó, dashboard, visszatérés, nyílt átirányítás elleni védelem, kijelentkezés; 11 korábbi teszt bejelentkezett munkamenettel) |
| 11 | E2E a Playwright saját szerverével (3100-as port) | `npm run test:e2e` | **NOT RUN** – a felhasználó dev szervere futott; a 10. pont ugyanazt a kódot tesztelte |
| 12 | Kézi bejelentkezés a felhasználó saját fiókjával | böngésző | **NOT RUN** (a felhasználó végzi; a Studióban létrehozott fiókkal) |
| – | Commit | `git commit` | **PASS** – `9270da6`, a felhasználó jóváhagyásával |

A Phase 04 minden elfogadási kritériuma teljesült → **DONE**. Következő: Phase 05 (READY), a felhasználó utasítására.

---

## 2026-12-19 – Phase 05 végrehajtása (Financial Calculations)

**Elvégzett munka (tény):** T-05-01…T-05-12 a fázisdokumentum szerint. Előfeltételek: Phase 04 DONE, tiszta munkafa
(`git status`), a `06_FINANCIAL_FORMULAS.md` és a Phase 04 domain-típusai átnézve. Új függőség nem kellett.
- T-05-01: a képletgyűjtemény mind a 138 „Teszt” értékének független újraszámolása Python 3.12-vel (`fractions` pontos
  törtekkel, 50 jegyű `decimal`), a munkamenet ideiglenes mappájában (nem része a projektnek).
- Modulok: `formulas/general` (4), `stock` (8), `etf` (5), `dcf` (6), `portfolio` (6), `fx/fx-conversion.ts`, `financials/ttm.ts`;
  közös segédek (`calc-helpers.ts`), figyelmeztetéslista (`warnings.ts`, 26 kód), `formula-id.ts`, `registry.ts` (106 bejegyzés).
- `shared/calc-result.ts`: a `FormulaId` a zárt listából származik (típusszintű változás, viselkedés nem változott).
- `vitest.config.mts`: lefedettségi küszöb a `src/domain/**`-re; a tesztsegédek kimaradnak a mérésből.
- Dokumentáció: ADR-0015, `06_FINANCIAL_FORMULAS.md` 1.1 (T-05-01 eredménye, 2 pontos tört, 6 pontosítás), `13_GLOSSARY.md` (7 fogalom),
  Phase 05 dokumentum (státusz, 15 végrehajtási eltérés, ellenőrzőlista), projektállapot-dokumentumok.

**Akadályok és megoldásuk (tény):**
- 5 saját kiegészítő tesztelvárásom (pl. `(1 + 0.05/365)^(10950)`, egy 3 éves évesítés, negatív EBIT-es FCFF) elsőre hibás volt:
  a kód eredményét Pythonnal (40 jegy) függetlenül visszaellenőriztem, és az elvárást javítottam – a kód helyes volt.
- A tesztek 2 valódi hibát találtak, mindkettő javítva: (1) a `sumWithReported` hiányzó részadatnál nem ellenőrizte a közölt
  érték pénznemét; (2) a fordított irányú devizaátváltás `1 / rate` szorzással köztes kerekítést okozott (`99.999…98` a `100` helyett)
  → közvetlen osztás.
- A regiszter-teszt `import.meta.glob` mintája a `*.test.ts` fájlokat is betöltötte, így minden domain-teszt kétszer futott
  (733 a 370 helyett) → a tesztfájlok kizárva; a lefedettség újramérve.
- A tesztek szétbontását végző saját szkript egyszer felülírta a `roic.test.ts`-t (a kimenet és a bemenet neve egyezett) →
  a fájl a saját korábbi tartalmamból helyreállítva, a tesztszám (213) egyezett előtte és utána.
- Windowson a Python szöveges írása CRLF sorvéget tett 3 dokumentumba → LF-re visszaalakítva, ellenőrizve (0 CRLF a módosított fájlokban).
- Észrevétel: a `package.json` `version` mezője a munkamenet közben `0.0.0` → `0.3.0`-ra változott; ezt nem én módosítottam,
  érintetlenül hagytam (a felhasználó döntése) – `NEEDS REVIEW`. **Lezárva:** a felhasználó megerősítette, hogy a `0.3.0` a helyes verzió;
  a `PROJECT_STATUS.md` ehhez igazítva.

**Eltérések a tervtől:** 15 pont, részletesen a Phase 05 dokumentum 18. fejezetében; döntés: [ADR-0015](../adr/ADR-0015-financial-engine-api.md).

**Ellenőrzések:**

| # | Ellenőrzés | Módszer | Eredmény |
|---|---|---|---|
| 1 | A dokumentált tesztértékek (T-05-01) | Python `fractions` + `decimal` (50 jegy), 138 érték | **PASS** – 136 pontos egyezés; 2 `…`-tal csonkolt érték (P-14 `4000/11`, X-06 `200/11`) – valódi eltérés 0; a dokumentum kiegészítve |
| 2 | Domain unit tesztek | `npx vitest run src/domain` | **PASS** – 370/370 (ebből 326 új; az első futásokban 5 hibás saját elvárás és 2 valódi kódhiba **FAIL**, javítva) |
| 3 | Kötelező esetek | DCF `199/7`, `r ≤ g`, szenzitivitás monotonitása (tulajdonságteszt, > 60 összehasonlítás), P-03 = 535 mindkét módszerrel, XIRR (Newton, felezés, előjelváltás hiánya, `NO_CONVERGENCE`) | **PASS** |
| 4 | Regiszter | `registry.test.ts`: 106 bejegyzés, csoportonkénti szám, sorrend = `FORMULA_IDS`, minden kódhely létező exportált függvény | **PASS** |
| 5 | Lefedettség | `npm run test:coverage` (küszöb a konfigurációban) | **PASS** – domain: 99,7% sor, 98,51% ág, 100% függvény (küszöb 95 / 90). A küszöb bukó esetét nem próbáltam ki |
| 6 | Lint + típus + összes unit/komponens teszt | `npm run verify` | **PASS** – 0 hiba, 0 figyelmeztetés; 439/439 teszt |
| 7 | Formázás | `npm run format:check` | **PASS** |
| 8 | Build | `npm run build` | **PASS** |
| 9 | E2E | `npm run test:e2e` | **NOT RUN** – a fázis csak a `src/domain`-t érinti (nincs felületi vagy szerveroldali változás) |
| 10 | Kézi ellenőrzés táblázatkezelőben | Excel / LibreOffice | **NOT RUN** – az 1. pont független géppel ellenőrzött; a felhasználó opcionálisan pótolhatja |
| – | Commit | `git commit` | **PASS** – `22eb54f` (kód) és `246321c` (docs), a felhasználó jóváhagyásával |

A Phase 05 minden elfogadási kritériuma teljesült → **DONE**. Következő: Phase 06 (READY), a felhasználó utasítására.
