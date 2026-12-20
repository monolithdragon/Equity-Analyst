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

---

## 2026-12-19 – Phase 06 indítása, T-06-01: szolgáltató-ellenőrzés

**Elvégzett munka (tény):**
- A munkamenet-indító ellenőrzések: `git status` tiszta; a helyi Supabase fut (553xx).
- Kulcs nélküli próbák (curl, scratch mappa): Frankfurter v2, OpenFIGI, GLEIF, filings.xbrl.org (országonkénti darabszám, OTP xBRL-JSON).
- A felhasználási feltételek elolvasása: filings.xbrl.org, Frankfurter, OpenFIGI, GLEIF, ECB, Alpha Vantage (support + docs), Twelve Data (pricing + terms). Az FMP oldalai HTTP 403, az Alpha Vantage ToS PDF nem volt kiolvasható → ELLENŐRIZENDŐ.
- Kulcsos próbák a felhasználó jóváhagyásával: ideiglenes Node-szkript (scratch mappa), a `.env.local`-t futásidőben tölti be, a kulcsokat kitakarja. SEC 5, FMP 18, Alpha Vantage 18 (ebből 6 a túl sűrű hívás miatt `Information` választ kapott, ezért 2 s szünettel megismételve), Twelve Data 3, OpenFIGI 1 kérés.
- Eredmény: lefedettségi mátrix (`docs/07_DATA_SOURCES.md` 6.1–6.2), 4. fejezet frissítve, ADR-0006 → **Elfogadva**.
- Felhasználói döntések: (1) a láncok elfogadva; (2) budapesti/tokiói árfolyam: kézi záróár a Phase 11-ben (FR-PF-11, T-11-15), fizetős szolgáltató később lehetséges (post-MVP).

**Ellenőrzések:**

| Ellenőrzés | Módszer | Eredmény |
|---|---|---|
| Próbakészlet (8 instrumentum) lekérése | curl + Node-szkript | **PASS** – a mátrix szerint; VWCE/IWDA árfolyam **NOT RUN** (Alpha Vantage-kvóta kímélése) |
| Kulcs nem került kimenetbe / repóba | kitakarás a szkriptben; a válaszok csak a scratch mappában | **PASS** |
| Kód, lint, teszt | – | **NOT RUN** – a T-06-01 csak dokumentációt érint |

---

## 2026-12-19 – Phase 06, T-06-02: M02 migráció

**Elvégzett munka (tény):**
- `supabase/migrations/20261219175555_market_data.sql`: 7 enum; 20 tábla (referencia-, instrumentum-, kimutatás-, árfolyam-, üzemeltetési táblák és `instrument_views`); RLS mindenhol; az `authenticated` a megosztott táblákat csak olvassa, az üzemeltetési táblákhoz nem fér hozzá; `instrument_views` csak a saját sorokra.
- Referenciaadat a migrációban (ADR-0014): 27 tőzsde, 8 szolgáltató (ADR-0006), 78 szolgáltatói tőzsdekód → MIC (csak a T-06-01-ben látott vagy dokumentált kódok).
- `supabase/tests/rls_market_data.test.sql` (26 állítás); a `seed.sql` megjegyzése frissítve; `database.types.ts` újragenerálva (formázatlan; a Prettier és az ESLint szándékosan kihagyja).
- Eltérések: a Phase 06 dokumentum 18. fejezete.

**Ellenőrzések:**

| Ellenőrzés | Parancs | Eredmény |
|---|---|---|
| Adatbázis újraépítése | `npx supabase db reset` | **PASS** |
| pgTAP (RLS, integritás, referenciaadat) | `npm run test:db` | **PASS** – 39/39 (új 26 + régi 13) |
| Típusgenerálás | `npm run db:types` | **PASS** |
| Lint + típusellenőrzés + unit tesztek | `npm run verify` | **PASS** – 439 teszt |
| Formázás | `npm run format:check` | **PASS** (a `docs/` és a generált típusfájl a `.prettierignore` szerint kimarad) |
| E2E | `npm run test:e2e` | **NOT RUN** – felületi változás nincs; a fázis végén fut |

---

## 2026-12-19 – Phase 06, T-06-03: kvótafüggvény

**Elvégzett munka (tény):**
- `supabase/migrations/20261219180324_provider_quota.sql`: `consume_provider_quota(text, integer) → boolean`; napi és percenkénti ablak egy alblokkban, feltételes upsert-tel; túllépéskor `false` és visszagördítés; csak a `service_role` hívhatja.
- Hibát találtunk a terv vázlatában: a `date_trunc('day', now() at time zone 'utc')` Budapest időzónájú munkamenetben 23:00 UTC-s napkezdetet ad (`psql`-lel ellenőrizve) → `date_trunc('day', now(), 'UTC')`.
- `supabase/tests/quota.test.sql` (24 állítás); a `database.types.ts` újragenerálva (a függvény megjelent benne); a `05_DATABASE_DESIGN.md` 8. fejezete kiegészítve a végleges formával.

**Ellenőrzések:**

| Ellenőrzés | Parancs | Eredmény |
|---|---|---|
| Migráció tiszta lapról | `npx supabase db reset` | **PASS** – 3 migráció |
| pgTAP | `npm run test:db` | **PASS** – 63/63 (kvóta 24 + M02 26 + profiles 13) |
| Párhuzamos hívás | 30 egyidejű `docker exec psql` hívás ideiglenes tesztszolgáltatóra (napi keret 5), utána a tesztsorok törölve | **PASS** – 5 engedélyezett, 25 elutasított, számláló = 5 |
| Típusgenerálás | `npm run db:types` | **PASS** |
| Lint + típusellenőrzés + unit tesztek | `npm run verify` | **PASS** – 439 teszt |
| E2E | `npm run test:e2e` | **NOT RUN** – felületi változás nincs |

---

## 2026-12-19 – Phase 06, T-06-04: provider registry, kvótakapu, napló

**Elvégzett munka (tény):**
- `src/infrastructure/providers/provider-catalog.ts`: a 8 szolgáltató és a 9 képesség zárt listája; a teszt az M02 SQL-jével veti össze.
- `src/infrastructure/providers/registry.ts`: `runChain()`, vagyis a fallback-lánc. Kihagyási okok: `NOT_CONFIGURED`, `UNSUPPORTED`, `QUOTA_EXHAUSTED`, `QUOTA_CHECK_FAILED`. Mezőnkénti pótlás. Naplósor minden hívásról; tisztított üzenet. Nem dob kivételt.
- `src/infrastructure/quota/provider-quota.ts` (`consume_provider_quota` RPC) és `src/infrastructure/db/repositories/update-log-repository.ts` (`data_update_logs` insert).
- Tervtől való eltérések: a Phase 06 dokumentum 18. fejezete (13–15.). Az architektúra 8. fejezete kiegészítve a megvalósítással.

**Ellenőrzések:**

| Ellenőrzés | Parancs | Eredmény |
|---|---|---|
| Lint + típusellenőrzés + unit tesztek | `npm run verify` | **PASS** – 468 teszt (29 új: registry 20, katalógus 3, kvótakapu 3, napló 3) |
| Lefedettség (új infrastruktúra-fájlok) | `npx vitest run src/infrastructure --coverage …` | Tájékoztató: registry 97,5% sor / 92,7% ág az első mérésnél; a lefedetlen alapértelmezett hibakezelőhöz utána teszt készült |
| Formázás | `npm run format:check` | **PASS** |
| Élő próba a helyi REST API-n | `curl` a `rpc/consume_provider_quota`-ra és a `data_update_logs`-ra; a próba sorai törölve | **PASS** – secret kulcs: HTTP 200 `true`; publishable kulcs: HTTP 401 `42501`; napló: HTTP 201 |
| E2E | `npm run test:e2e` | **NOT RUN** – felületi változás nincs |

---

## 2026-12-19 – Phase 06, T-06-05: Frankfurter-adapter

**Elvégzett munka (tény):**
- `src/infrastructure/providers/frankfurter/`: `client.ts` (URL, kötelező `providers=ECB|MNB`), `schemas.ts` (Zod), `normalize.ts` (szigorú: más bázis, nem kért pénznem, duplikátum, jövőbeli dátum, nem pozitív árfolyam → `INVALID_RESPONSE`; üres → `NOT_FOUND`), `adapter.ts` (`CurrencyExchangeProvider`; alegység, jövőbeli vagy érvénytelen dátum → `UNSUPPORTED` HTTP-hívás nélkül; 422 → `UNSUPPORTED`).
- 5 valódi válasz fixture-ként (`__fixtures__/`, 2026-12-19): ECB legfrissebb, ECB hétvége, MNB, nem közölt pénznem, 1999 előtti nap. Kulcs- és személyesadat-ellenőrzés: 0 találat.
- Közös segédek: `providers/shared/decimal-input.ts`, `providers/shared/provider-errors.ts`.
- Új tény: a nem közölt pénznemre és a forrás kezdete előtti napra HTTP 200 + `[]` jön (a `07_DATA_SOURCES.md` 3.2 kiegészítve).

**Ellenőrzések:**

| Ellenőrzés | Parancs | Eredmény |
|---|---|---|
| Lint + típusellenőrzés + unit tesztek | `npm run verify` | **PASS** – 531 teszt (63 új). Az első futásban 1 lint-figyelmeztetés (nem használt tesztparaméter) volt, javítva |
| Lefedettség (`src/infrastructure/providers/**`) | `npx vitest run … --coverage` | Tájékoztató: 100% sor, 96,5% ág |
| Formázás | `npm run format:check` | **PASS** |
| Élő hívás az adapterrel | – | **NOT RUN** – a fixture-ök ugyanazon a napon rögzített valódi válaszok; az élő próba a fázis végén (16. fejezet, 7. teszt) |
| E2E | `npm run test:e2e` | **NOT RUN** – felületi változás nincs |

---

## 2026-12-19 – Phase 06, T-06-06: OpenFIGI-adapter

**Elvégzett munka (tény):**
- 7 valódi válasz fixture-ként (kulcs nélkül lekérve): ISIN-mapping AAPL / SAP / VWCE, nem talált ISIN, hibás tétel, „SAP” keresés, találat nélküli keresés. Az első két keresés kérésre a kulcs nélküli limit miatt HTTP 429 jött; egy perc múlva újrakérve sikerült. Kulcs- és személyesadat-ellenőrzés: 0 találat.
- `providers/openfigi/{schemas,client,normalize,adapter}.ts`; `domain/shared/isin.ts`; `db/repositories/exchange-code-repository.ts`; a port `InstrumentCandidate` típusa bővült (`figi`, `shareClassFigi`).
- A tesztelvárásokat a fixture-ökből és a migráció kódtáblájából **független Python-számítás** adta (SAP 8, AAPL 14, VWCE 6, „SAP” keresés 11 jelölt).
- Új tény: a VWCE xetrás jegyzése az OpenFIGI-ben csak összevont kóddal szerepel (`07_DATA_SOURCES.md` 3.2).

**Ellenőrzések:**

| Ellenőrzés | Parancs | Eredmény |
|---|---|---|
| Lint + típusellenőrzés + unit tesztek | `npm run verify` | **PASS** – 584 teszt (53 új) |
| Domain-lefedettségi küszöb (95 / 90) | `npm run test:coverage` | **PASS** |
| Formázás | `npm run format:check` | **PASS** |
| Élő hívás az adapterrel | – | **NOT RUN** – a fixture-ök ugyanazon a napon rögzített valódi válaszok |
| E2E | `npm run test:e2e` | **NOT RUN** – felületi változás nincs |

---

## 2026-12-19 – Phase 06, T-06-07: SEC EDGAR-adapter

**Elvégzett munka (tény):**
- A valódi AAPL- és SAP-`companyfacts` (T-06-01, saját User-Agenttel) elemzése: létező címkék, előjelek, bejelentéstípusok, időtartamok. Eredmény: a kifizetés jellegű címkék pozitívak; a SAP 2017-es 20-F-je USD-s kényelmi átszámítást is tartalmaz; 8-K tények is vannak.
- `providers/sec-edgar/`: `tag-mapping.ts` (a T-06-08 óta `providers/shared/xbrl-line-mapping.ts`; 51 sor, US GAAP és IFRS prioritási listákkal), `normalize.ts`, `adapter.ts` (kimutatások + tickerkönyvtár), `schemas.ts`, `client.ts`. Új port: `company-identifier-provider.ts`; a kimutatás-port bővült.
- 3 szűrt valódi fixture (AAPL 197 KB, SAP 153 KB, tickerlista 6 sor). E-mail- és kulcsellenőrzés: 0 találat.
- Az elvárt értékek két független forrásból: (1) az FMP (AAPL FY2026: árbevétel, önköltség, üzemi és nettó eredmény, hígított EPS – mind pontosan egyezik) és az Alpha Vantage (SAP FY2025: árbevétel, önköltség egyezik; a nettó eredmény eltérése = a kisebbségi rész, 165 M EUR); (2) egy külön Python-implementáció a fixture-ökön.

**Ellenőrzések:**

| Ellenőrzés | Parancs | Eredmény |
|---|---|---|
| Lint + típusellenőrzés + unit tesztek | `npm run verify` | **PASS** – 634 teszt (50 új). Az első futásban 1 típushiba volt a tesztben, javítva |
| Lefedettség (`providers/sec-edgar/**`) | `npx vitest run … --coverage` | Tájékoztató: a normalizáló 100% sor / 88% ág; az adapter 100% sor |
| Formázás | `npm run format:check` | **PASS** |
| Élő hívás az adapterrel | – | **NOT RUN** – a fixture-ök a ma letöltött valódi válaszok; az élő próba a fázis végén |
| E2E | `npm run test:e2e` | **NOT RUN** – felületi változás nincs |

---

## 2026-12-19 – Phase 06, T-06-08: filings.xbrl.org (ESEF) adapter

**Elvégzett munka (tény):**
- Élő feltárás az OTP-n: bejelentéslista (10 bejelentés, en/hu változatok, 2021-es `json_url` nélkül), xBRL-JSON (2025: 10 MB, 2024: 22 MB). Megállapítva:
  - az értékek szövegek;
  - a záró éjfél kizáró;
  - csak a dimenzió nélküli tény a fő sor;
  - az adót az OTP negatívan tagolja.
- `providers/xbrl-filings/{client,schemas,normalize,adapter}.ts`.
- Közös modulok: a SEC megfeleltető táblája átkerült a `providers/shared/xbrl-line-mapping.ts`-be (+ `OUTFLOW_LINES`). Új közös modul: `providers/shared/fiscal-calendar.ts`. A SEC-normalizáló ezeket használja, és a kiáramlás-sorokra abszolút értéket vesz. A SEC-tesztek változtatás nélkül PASS (50/50).
- Fixture-ök: a bejelentéslista változatlanul, a két xBRL-JSON szűrten (62–62 tény; 28 és 41 KB), az értékek változatlanok. Kulcsellenőrzés: 0 találat.
- Az elvárt értékeket független Python-számítás adta. Belső ellenőrzés: a mérlegegyenlet (eszközök = kötelezettségek + saját tőke) 2023–2025-re pontosan teljesül. A 2024-es évre a 2024-es és a 2025-ös jelentés azonos értéket ad (nincs módosítás).

**Ellenőrzések:**

| Ellenőrzés | Parancs | Eredmény |
|---|---|---|
| Lint + típusellenőrzés + unit tesztek | `npm run verify` | **PASS** – 674 teszt (40 új) |
| Lefedettség (`xbrl-filings/**`) | `npx vitest run … --coverage` | Tájékoztató: adapter 95,7% sor, normalizáló 99,2% sor |
| Formázás | `npm run format:check` | **PASS** |
| Élő hívás az adapterrel | – | **NOT RUN** – a fixture-ök a ma letöltött valódi válaszok |
| E2E | `npm run test:e2e` | **NOT RUN** – felületi változás nincs |

---

## 2026-12-19 – Phase 06, T-06-09: Alpha Vantage-adapter

**Elvégzett munka (tény):**
- A T-06-01 12 valódi AV-válaszának szerkezetvizsgálata. A hiányzó `BALANCE_SHEET`, `CASH_FLOW` és `INCOME_STATEMENT` mintát a dokumentáció nyilvános `demo` kulcsával kértem le (IBM), így a felhasználó kulcsa és napi kerete nem fogyott.
- `providers/alpha-vantage/`: `client.ts` (URL, utótag, kérésfékező), `schemas.ts`, `normalize.ts` (keresés, ár, idősor, osztalék, ETF, üzenetfelismerés), `statements.ts` (mezőmegfeleltetés a közös sorlistára), `adapter.ts`. Az `EtfProfile.name` nullable lett.
- 16 fixture (rövidítve, az értékek változatlanok). Kulcs- és maszkellenőrzés: 0 találat.
- Az elvárt keresési eredményeket független Python-számítás adta (a migráció tőzsdekód-táblájával).

**Ellenőrzések:**

| Ellenőrzés | Parancs | Eredmény |
|---|---|---|
| Lint + típusellenőrzés + unit tesztek | `npm run verify` | **PASS** – 713 teszt (39 új). Előtte 1 típushiba (a `Global Quote` uniós sémája) és 2 hibás tesztelvárás volt (a `SAP.DEX` neve; egy 0,0 összegű AV-osztalék, amelyet a kód helyesen kiszűr) – javítva |
| Lefedettség (`alpha-vantage/**`) | `npx vitest run … --coverage` | Tájékoztató: 98,7% sor |
| Formázás | `npm run format:check` | **PASS** |
| Élő hívás az adapterrel | – | **NOT RUN** – a napi keret kímélése; a fixture-ök valódi válaszok |
| E2E | `npm run test:e2e` | **NOT RUN** – felületi változás nincs |

---

## 2026-12-19 – Phase 06, T-06-10: FMP- és Twelve Data-adapter

**Elvégzett munka (tény):**
- A T-06-01 FMP- és Twelve Data-válaszainak vizsgálata.
  - Az FMP nem USA-szimbólumra 402-t ad.
  - Az FMP a hiányzó adatot 0-val tölti ki (AAPL FY2026 `interestExpense`, `interestIncome`; a SEC-kel összevetve).
  - Az alegység-pénznemek írásmódja `GBp` / `ZAc` / `ILA`.
  - A Twelve Data heti gyertyájának dátuma a hét első napja (a nyilvános `demo` kulccsal ellenőrizve).
- Az FMP `demo` kulcsa nem működik (HTTP 401), ezért az FMP-mérleg és -cash flow nincs megvalósítva (NOT RUN – nincs ellenőrzött minta).
- `providers/fmp/{schemas,normalize,adapter}.ts`, `providers/twelve-data/{schemas,normalize,adapter}.ts`, `providers/shared/currency-input.ts`. Az AV-keresés és -kimutatás pénznemkezelése a közös normalizálóra állt át; az AV-tesztek PASS.
- 11 fixture (FMP 7, Twelve Data 4), rövidítve, az értékek változatlanok. Kulcsellenőrzés: 0 találat. A keresési elvárásokat független Python-számítás adta.

**Ellenőrzések:**

| Ellenőrzés | Parancs | Eredmény |
|---|---|---|
| Lint + típusellenőrzés + unit tesztek | `npm run verify` | **PASS** – 757 teszt (44 új). Az első futásban 1 teszt hibás volt (egy Unix-időbélyeget fejben rosszul számoltam át; Pythonnal ellenőrizve a kód volt helyes) – javítva |
| Lefedettség (`fmp/**`, `twelve-data/**`) | `npx vitest run … --coverage` | Tájékoztató: 98,9% sor |
| Formázás | `npm run format:check` | **PASS** |
| Élő hívás az adapterekkel | – | **NOT RUN** – a fixture-ök valódi válaszok |
| E2E | `npm run test:e2e` | **NOT RUN** – felületi változás nincs |

**Kiegészítés (ugyanaznap, a felhasználó jóváhagyásával): FMP-mérleg és -cash flow**

- 2 kérés a felhasználó FMP-kulcsával (ideiglenes szkript a scratch mappában; a kulcs nem került kimenetbe): `balance-sheet-statement`, `cash-flow-statement` (AAPL, éves) – HTTP 200, 200. A FMP napi 250-es keretéből 2 fogyott.
- A mezőket az AAPL FY2026 SEC-értékeivel vetettem össze. Megállapítások:
  - a kiáramlások negatívak;
  - az `incomeTaxesPaid` 0, a SEC szerint 34 588 M → nincs leképezve, az `interestPaid` szintén;
  - 20 mérleg- és 6 cash-flow-sor egyezik vagy definíció szerint megfelel.
- `normalizeFmpStatements` (3 kimutatás, időszak + pénznem szerinti illesztés); a `getStatements` időszaktípusonként 3 kérést küld.

| Ellenőrzés | Parancs | Eredmény |
|---|---|---|
| Lint + típusellenőrzés + unit tesztek | `npm run verify` | **PASS** – 759 teszt. Közben 2 saját hiba javítva: egy duplikált `});` a tesztben és egy hiányzó import (a Prettier által tördelt sorra nem talált a csere) |
| Formázás | `npm run format:check` | **PASS** |

---

## 2026-12-19 – Phase 06, T-06-11: repository-k

**Elvégzett munka (tény):**
- Döntés a `lineSources` tárolásáról: új migráció, M02c `20261219203314_statement_line_sources.sql` (`line_sources jsonb`, CHECK: objektum). A lefuttatott M02 változatlan.
- Portok: `src/application/ports/repositories.ts`. Megvalósítás: `src/infrastructure/db/repositories/{instrument,listing,market-data,statement,fx}-repository.ts`, valamint `src/infrastructure/db/numeric.ts`.
- Integrációs teszt infrastruktúra: `scripts/run-integration-tests.mjs`, `npm run test:int`, egy feltételes Vitest-projekt (`integration`). A `CLAUDE.md` parancslistája kiegészítve.

**Ellenőrzések:**

| Ellenőrzés | Parancs | Eredmény |
|---|---|---|
| Migráció + típusgenerálás | `npx supabase migration up`, `npm run db:types` | **PASS** – a `line_sources` mindhárom táblán |
| pgTAP | `npm run test:db` | **PASS** – 63/63 |
| Integrációs tesztek (helyi Supabase) | `npm run test:int` | **PASS** – 9/9, két futtatással. Ellenőrzi: 36 értékes jegy oda-vissza, 1200 sor lapozva, upsert-idempotencia, a közös sorlista minden oszlopa létezik, LIKE-escape, árfolyam-visszalépés |
| Tesztadat takarítása | `psql`-lekérdezés a futás után | **PASS** – 0 maradék sor |
| Lint + típusellenőrzés + unit tesztek | `npm run verify` | **PASS** – 759 teszt (az integrációs projekt nem fut benne) |
| Formázás | `npm run format:check` | **PASS** |
| E2E | `npm run test:e2e` | **NOT RUN** – felületi változás nincs |

---

## 2026-12-20 – Phase 06, T-06-12: use case-ek és a szolgáltatói láncok bekötése

**Elvégzett munka (tény):**
- LEI-feloldás vizsgálata élő kérésekkel. A filings.xbrl.org `entities?filter[name]=OTP Bank Nyrt.` egyetlen, helyes találatot ad; a GLEIF névkeresése 6-ot (kétértelmű, ezért nem használjuk). `providers/gleif/lei-resolver.ts`, 4 valódi fixture.
- `application/ports/data-sources.ts`; `infrastructure/providers/data-sources.ts` (ADR-0006 láncai, kvótaköltségekkel); `provider-symbols.ts`. A Twelve Data-adapter USA-ban MIC nélküli tickert is elfogad.
- Use case-ek: `SearchInstruments`, `AddInstrument`, `RefreshInstrumentData`, `GetFxRate`; memóriabeli tesztsegédek.
- `src/server/container.ts`: `getContainer()` (lusta, egyszeri). Env: 3 új opcionális kulcs. ADR-0016.
- Saját hibák menet közben, javítva:
  - az EUR-oldali azonos árfolyam rossz napot kapott (felesleges lekérést okozott volna);
  - egy nem létező import a containerben;
  - 2 típushiba a tesztsegédekben;
  - egy régi TD-teszt a szándékosan megváltozott viselkedést rögzítette.
- A keresztárfolyam elvárt értékét (USD→HUF = 341.6479820627802690582959641255605) független Python-számítás adta (34 jegy, banki kerekítés).

**Ellenőrzések:**

| Ellenőrzés | Parancs | Eredmény |
|---|---|---|
| Lint + típusellenőrzés + unit tesztek | `npm run verify` | **PASS** – 814 teszt (55 új: use case 36, láncok 13, LEI 5, Twelve Data 1; egy régi TD-teszt módosítva) |
| Integrációs tesztek | `npm run test:int` | **PASS** – 9/9 |
| Lefedettség (use case-ek, láncok, LEI) | `npx vitest run … --coverage` | Tájékoztató: 98% sor, 90,9% ág |
| Formázás | `npm run format:check` | **PASS** |
| Élő végponttól végpontig (container + valódi szolgáltatók) | – | **NOT RUN** – a kulcsok betöltéséhez a felhasználó jóváhagyása kell; a fázis végén (16. fejezet, 7. teszt) |
| E2E | `npm run test:e2e` | **NOT RUN** – felületi változás nincs |

---

## 2026-12-20 – Phase 06, T-06-13: keresés API és felület

**Elvégzett munka (tény):**
- Függőség: `@tanstack/react-query@5.108.9`, `--save-exact`. A fázisterv szerinti verzió; `npm view`: ez a legfrissebb.
- API: `GET /api/instruments/search`. Munkamenet: 401; Zod: 400 magyar üzenettel; hiba: 500 általános üzenettel, a naplóban csak a hibatípus. A Proxy bejelentkezés nélküli `/api/*`-ra JSON 401-et ad (`isApiPath`).
- Server Actionök: `addInstrumentAction` (az oldal címe a tárolt típus szerint), `refreshInstrumentAction` (`force`). Az `AddInstrument` eredménye kiegészült az `instrumentType` mezővel.
- Felület:
  - `CommandSearch` (`Ctrl+K` / `⌘K`, a felső sáv gombja, 300 ms debounce, TanStack Query);
  - a találatok csoportosítva, MIC + tőzsdenév + pénznem + típus + ISIN mellett;
  - a hozzá nem adható találat okkal jelölve;
  - hozzáadás után átirányítás.
- Instrumentum-oldal: `/stocks/[instrumentId]`, `/etfs/[instrumentId]` (`GetInstrumentOverview`, forrásjelöléssel, „Frissítés” gombbal).
- Saját hibák menet közben, javítva:
  - a build jelezte, hogy a `SidebarNav` `usePathname()`-je dinamikus útvonalon `Suspense`-t kíván;
  - a kereső beviteli mezőjének nem volt hozzáférhető neve (a cmdk `aria-labelledby`-je felülírta) → `Command label`;
  - a komponenstesztben a `findByText` az `act`-on belül várt;
  - az E2E-ben a `Ctrl+K` a hidratálás előtt ment el;
  - felesleges típustrükk és egy nehéz lekérdezés (típusmeghatározáshoz) eltávolítva.

**Ellenőrzések:**

| Ellenőrzés | Parancs | Eredmény |
|---|---|---|
| Lint + típusellenőrzés + unit/komponens tesztek | `npm run verify` | **PASS** – 841 teszt (27 új: Route Handler 7, Server Action 5, áttekintő use case 3, kereső komponens 7, útvonal-segéd 5) |
| Production build | `npm run build` | **PASS** – az instrumentum-útvonalak részleges előrendereléssel (◐), az API dinamikus (ƒ) |
| E2E (teljes csomag) | `npm run test:e2e` | **PASS** – 23/23 (5 új: Ctrl+K + találatok, gomb, 401 JSON, 400, 404) |
| Formázás | `npm run format:check` | **PASS** |
| Dev-napló | `npm run test:e2e` webszerver-kimenete | **NEEDS REVIEW** – „unstable value `Date.now()`” a meglévő `UserMenu`-ban (nem ehhez a feladathoz tartozik; külön munkamenetre javasolva) |
| Élő keresés valódi szolgáltatókkal | – | **NOT RUN** – a fázis végén |

---

## 2026-12-20 – Phase 06, T-06-14: fixture mód

**Elvégzett munka (tény):**
- `providers/fixtures/fixture-fetch.ts` (`createFixtureFetchJson`) és `fixture-routes.ts`: 40 útvonal, a szolgáltatók rögzített valódi válaszaira.
- A container fixture módban minden adapternek ezt a `fetchJson`-t adja; a kvóta és a napló no-op; az AV-fékező nem vár; csak helyi Supabase mellett indul.
- `src/server/data-mode.ts`; MOCK jelvény a felső sávban és az instrumentum-oldalon.
- A Playwright saját dev-szervere fixture módban indul. Új E2E: `e2e/fixture-search.spec.ts`, takarító segéddel.
- Két valódi hiba, amelyet a tesztek találtak, javítva:
  - ISIN-keresés után egyetlen találat sem lett volna hozzáadható (a Twelve Data ISIN-nel kapott kérést) → az OpenFIGI tickerével keres;
  - hozzáadás után 5 percig elavult keresési találatok látszottak volna → a gyorsítótár érvénytelenítése.
- Saját tesztírási hibák, javítva: egy regex egy szomszédos teszt elejét is kivágta (visszaállítva; a tesztszám újra 7); egy gyorsítótár-ellenőrzés rossz pillanatban mért.

**Ellenőrzések:**

| Ellenőrzés | Parancs | Eredmény |
|---|---|---|
| Lint + típusellenőrzés + unit/komponens tesztek | `npm run verify` | **PASS** – 852 teszt (11 új: a fixture-forgatókönyvek a valódi adapterekkel 10, `mostCommonSymbol` 1) |
| E2E (teljes csomag, fixture módú szerverrel) | `npm run test:e2e` | **PASS** – 24/24, köztük a 16. fejezet 6. tesztje: „SAP” → több tőzsde pénznemmel → hozzáadás → oldal (ár 187,20 EUR, forrás: Alpha Vantage) → „Már hozzáadott” |
| Nincs kvóta- és naplósor, a tesztadat törlődött | `psql`-lekérdezés | **PASS** – `data_update_logs` 0, `provider_quota_usage` 0, `instruments` 0 |
| Integrációs tesztek | `npm run test:int` | **PASS** – 9/9 |
| Build | `npm run build` | **PASS** |
| Formázás | `npm run format:check` | **PASS** |

---

## 2026-12-20 – Phase 06, T-06-15: adatforrás-állapot a beállításokban

**Elvégzett munka (tény):**
- `GetProviderStatus` use case. A beállítottság a container `providerConfiguration`-jéből jön: csak a kulcs megléte, az értéke soha.
- `ProviderStatusRepository`: szolgáltatók, a napi kvótaablak felhasználása, az utolsó siker és hiba.
- A Beállítások oldal „Adatforrások” kártyája (`Suspense`): szolgáltató, beállítás, „ma felhasználva / napi keret” (80% felett szöveges figyelmeztetéssel), percenkénti korlát, utolsó sikeres lekérés, utolsó hiba magyar kóddal és HTTP-státusszal. Fixture módban MOCK-megjegyzés. Adatbázis-hibánál csak a kártya mutat `ErrorState`-et.
- Saját hiba menet közben, javítva: a JSX a `try/catch`-en belül készült (a React lint-szabálya jelezte) → csak az adatbetöltés van a `try`-ban.

**Ellenőrzések:**

| Ellenőrzés | Parancs | Eredmény |
|---|---|---|
| Lint + típusellenőrzés + unit/komponens tesztek | `npm run verify` | **PASS** – 856 teszt (4 új) |
| Integrációs tesztek | `npm run test:int` | **PASS** – 10/10 (1 új: sorrend, napi felhasználás, utolsó siker/hiba); a tesztsorok törölve (0 maradék) |
| Build | `npm run build` | **PASS** |
| E2E | `npm run test:e2e` | **PASS** – 25/25 (1 új: a kártya 8 szolgáltatóval) |
| Formázás | `npm run format:check` | **PASS** |

---

## 2026-12-20 – Phase 06, T-06-16: élő próba, javítások, fázislezárás

**Elvégzett munka (tény):**
- Élő próba valódi szolgáltatókkal (16. fejezet, 7. teszt): ideiglenes Playwright-szkript a scratch mappában, a helyi E2E-felhasználóval. 1. menet a felhasználó élő módú dev szerverén (2026-12-19), 2. menet a saját, utána leállított dev szerveremen (2026-12-20). Eredmény: `docs/07_DATA_SOURCES.md` 6.3.
  - SAP (XETR): keresés 12 találat pénznemmel; ár 187,20 EUR (AV); napi idősor a javítás után, heti 1154 pont; kimutatás nincs.
  - AAPL (XNAS), ISIN-keresés: ár 337,76 USD (FMP), 1255 napi pont, osztalék, 5 év SEC-kimutatás.
  - OTP (XBUD): ár és kimutatás nincs (ár: várt, FR-PF-11; kimutatás: LEI-feloldás sikertelen).
  - SPY (ARCX, ETF): ár 727,39 USD, idősor, osztalék.
  - Élő módban nincs MOCK jelvény; az „Adatforrások” kártya a valós felhasználást mutatta.
- Javítások a próba alapján (teszttel):
  - AV kérésköz 2 s (1,1 s mellett `Information`);
  - filings.xbrl.org lista- és entitáskérés 20 s, 1 újrapróbálás (élőben 9–13 s a válaszidő);
  - a hívó által megszakított kérés nem kerül a naplóba (hamis „Szolgáltatói hiba” volt);
  - a pgTAP 16. teszt csak a saját sorait számolja (élő adattal elbukott).
- Ismert korlátok rögzítve (Phase 06 18. fejezet 71., backlog T-06-17 … T-06-19).
- Kulcskeresés a módosított és új fájlokon: valódi kulcs nincs.

**Ellenőrzések:**

| Ellenőrzés | Parancs | Eredmény |
|---|---|---|
| Lint + típusellenőrzés + unit/komponens tesztek | `npm run verify` | **PASS** – 857 teszt (1 új: megszakított kérés; 3 módosított állítás: AV 2 s, filings.xbrl.org időkorlát) |
| pgTAP | `npm run test:db` | Első futás **FAIL** (16. teszt: 6 ≠ 2, az élő adat miatt) → javítás után **PASS** 63/63 |
| Integrációs tesztek | `npm run test:int` | **PASS** – 10/10 |
| Build | `npm run build` | **PASS** |
| E2E | `npx playwright test` (a `fixture-search.spec.ts` nélkül) | **PASS** – 24/24 (első kör; a `fixture-search` törölné az élő SAP-ot) |
| E2E (teljes, a felhasználó jóváhagyásával) | `npm run test:e2e` | **PASS** – 25/25; a takarítás törölte a helyi Xetra SAP-ot → élőben újra felvéve (AV 4/4 siker: ár, 100 napi + 1154 heti pont; filings.xbrl.org `NOT_FOUND` 0,3 s alatt) |
| Élő próba | ideiglenes Playwright-szkript | **PASS** a 6.3 szerinti eredménnyel (a SAP / OTP kimutatás hiánya ismert korlát) |
| Formázás | `npm run format:check` | **PASS** |

---

## 2026-12-20 – T-06-17, T-06-18: kibocsátói azonosítók ISIN-ből (ADR-0017)

**A felhasználó döntése:** „Mivel nem egyértelműek a nevek, lehessen ISIN-nel is keresni”; az OTP-szabály (ISIN-ország + pontos alapnév + csak egy találat) jóváhagyva.

**Elvégzett munka (tény):**
- Tényfeltárás kulcs nélküli, nyilvános kérésekkel (OpenFIGI, GLEIF):
  - SAP ISIN → GLEIF: 1 LEI, „SAP SE”;
  - SAP ISIN → OpenFIGI: amerikai ticker csak `SAPGF` (OTC), a SEC-es `SAP` ADR más ISIN;
  - OTP ISIN → GLEIF: 0; „OTP Bank” + HU: 3 aktív szervezet, ebből az alapnévvel 1 egyezik.
- `providers/shared/legal-name.ts` (`normalizeCompanyName`, `baseCompanyName`).
- LEI-feloldó: hivatalos nevet is ad (`IssuerLei`), új 3. lépés; GLEIF-fixture `lei-records-name-otp-bank-hu.json` + fixture-útvonal.
- SEC: `findByLegalName` (pontos, egyedi; a név végi `/` és államkód leválik) és `findCompanyByLegalName` lánc.
- `AddInstrument`:
  - nem USA-részvénynél LEI → hivatalos név → CIK;
  - létező jegyzésnél ISIN/LEI/CIK pótlás.
- Felületi tipp a kimutatás nélküli oldalon (ISIN-es keresés).
- Élő próba: SAP és OTP ISIN-nel → azonosítók feloldva. Két további hibát talált (javítva, teszttel):
  - SEC kettős FY2017 → az upsert az összes évet eldobta;
  - a csendes mentési hiba nem került naplóba.
  - A „Frissítés” után: SAP 2021–2025 SEC (EUR), OTP 2021–2025 ESEF (HUF).

**Ellenőrzések:**

| Ellenőrzés | Parancs | Eredmény |
|---|---|---|
| Lint + típusellenőrzés + unit/komponens tesztek | `npm run verify` | **PASS** – 875 teszt (18 új) |
| Integrációs tesztek | `npm run test:int` | **PASS** – 10/10 |
| pgTAP | `npm run test:db` | **PASS** – 63/63 |
| Build | `npm run build` | **PASS** |
| E2E | `npx playwright test` (a `fixture-search.spec.ts` nélkül) | **PASS** – 24/24; a `fixture-search` (1) **NOT RUN**: törölné az élő Xetra SAP-ot (T-06-19) |
| Élő próba | ideiglenes Playwright-szkript | **PASS** – `docs/07_DATA_SOURCES.md` 6.4 |
| Formázás | `npm run format:check` | **PASS** |

---

## 2026-12-20 – T-06-19: külön E2E teszt-adatbázis (ADR-0018)

**A felhasználó döntése:** külön teszt-adatbázis (a védőkorlátos változat helyett).

**Elvégzett munka (tény):**
- `scripts/e2e-db.mjs` (`start` / `stop`):
  - a fő `supabase/config.jsonc`-ből generált, git-ignorált `.e2e-db/` (projektnév `Equity_Analyst_E2E`, 554xx portok, a migrációk és a seed másolata);
  - csak db, auth, REST és API-átjáró indul (kb. 300 MB);
  - minden futás előtt `db reset`;
  - a kapcsolódási adatok a `.e2e-db/env.json`-ba kerülnek, a konzolra nem;
  - a CLI-t shell nélkül hívja (a projektmappa neve szóközt tartalmaz).
- `playwright.config.ts`: saját szervernél a teszt-példány adatai a `.env.local` előtt állítódnak be; `reuseExistingServer: false`.
- `e2e/support/market-data.ts`: `isIsolatedE2eDatabase()`; a törlés csak a teszt-példányban. A `fixture-search` máshol kimarad.
- `package.json`: `test:e2e` = `node scripts/e2e-db.mjs start && playwright test`, új `e2e:db:stop`. A `.gitignore`-ba bekerült a `.e2e-db/`.
- Saját hibák menet közben, javítva:
  - a `shell: true` a szóközös útvonalat szétvágta → a CLI közvetlenül, shell nélkül fut;
  - a Node DEP0190-figyelmeztetése ezzel megszűnt.

**Ellenőrzések:**

| Ellenőrzés | Parancs | Eredmény |
|---|---|---|
| Teszt-példány indítása | `node scripts/e2e-db.mjs start` | **PASS** – 4 migráció, 127.0.0.1:55422; első indulás ~23 s, utána ~11 s |
| E2E (teljes, a `fixture-search`-csel) | `npm run test:e2e` | **PASS** – 25/25 |
| A fejlesztői adatbázis érintetlen | `psql` előtte / utána | **PASS** – 4 instrumentum (AAPL, OTP, SAP, SPY), 35 kimutatássor |
| Védőkorlát külső szervernél | `E2E_BASE_URL=http://localhost:3000` + `fixture-search` | **PASS** – a teszt kimaradt, nem törölt |
| Lint + típusellenőrzés + unit/komponens tesztek | `npm run verify` | **PASS** – 875 teszt |
| Formázás | `npm run format:check` | **PASS** |

## 2026-12-20 – Phase 07 indítása, T-07-01: GetStockAnalysis + view model

**Előfeltételek:** Phase 06 DONE; a fejlesztői adatbázisban AAPL (SEC, FY + Q, A), SAP (SEC, FY, EUR), OTP (ESEF, FY, HUF), SPY. Tiszta munkafa.

**Tény – az adatbázis vizsgálatából (befolyásolta a tervet):**

- az AAPL SEC-negyedéveiben nincs Q4 → a TTM (X-14) nem számolható, az ár-alapú mutatók a legutóbbi FY-ra esnek vissza (jelölve);
- AAPL `short_term_debt`, SAP `shares_outstanding`, OTP `revenue` hiányzik → a ráépülő mutatók „Nincs adat” állapotúak;
- a `stock_key_stats` / `stock_details` üres → béta, float, forward EPS: hiányzó adat okkal.

**Elkészült:**

- `src/application/dto/stock-analysis-view-model.ts` – a megjelenítésre kész adatcsomag típusai.
- `src/application/use-cases/get-stock-analysis.ts` + `stock-analysis/*` – szakaszonkénti metódusok (fejléc, áttekintés, kimutatások, növekedés, profitabilitás, mérleg, cash flow, értékeltség).
- `src/domain/financials/dividends.ts`, `price-range.ts` (+ tesztek); `warnings.ts`: `NO_DIVIDENDS_IN_LAST_12_MONTHS`.
- `src/server/container.ts`: `getStockAnalysis`.
- Saját hiba menet közben, javítva: a segédek csak a közölt nettó eredményt / összes eszközt nézték, a példavállalatnál (részekből számolt értékek) ezért 7 teszt elbukott → S-06 / S-16 / S-17 „közölt, különben számolt” értéke minden ráépülő mutatónál.

**Ellenőrzések:**

| Ellenőrzés | Parancs | Eredmény |
|---|---|---|
| T-07-01 unit tesztek | `npx vitest run src/application/use-cases/get-stock-analysis.test.ts` | **PASS** – 13/13 |
| Lint + típusellenőrzés + unit/komponens tesztek | `npm run verify` | **PASS** – 894 teszt |
| Domain-lefedettség | `npm run test:coverage` | **PASS** – a küszöb teljesül (`domain/financials` 100% sor, 90,9% ág) |
| Formázás | `npx prettier --check src` | **PASS** |
| Build, E2E | – | NOT RUN (még nincs új oldal; a T-07-02-től) |

## 2026-12-20 – T-07-02: részvényoldal layout, fejléc, fülek

- T-07-01 commitolva: `1bbfb4d`.
- **Elkészült:** `stocks/[instrumentId]/{layout,loading,error,not-found}.tsx`, `stocks/not-found.tsx`; 9 fül-oldal helyőrzővel (T-07-04…09, Phase 08, Phase 10); `features/stock-analysis/{stock-instrument.ts,format-metric.ts,components/*}`; `components/data-display/{coverage-tier-badge,stale-data-banner}.tsx`.
- **Javítás:** `ValueWithStatus` – az N/É (nem értelmezhető, `null` érték) eddig „—”-ként jelent volna meg.
- **Ideiglenes:** az Áttekintés fül a T-07-03-ig a Phase 06 összefoglalóját mutatja, saját fejléc nélkül.

**Ellenőrzések:**

| Ellenőrzés | Parancs | Eredmény |
|---|---|---|
| Lint + típusellenőrzés + unit/komponens tesztek | `npm run verify` | **PASS** – 900 teszt |
| E2E (külön teszt-adatbázis, fixture mód) | `npm run test:e2e` | **PASS** – 27/27 (új: érvénytelen / nem létező ID; a fixture-tesztben fejléc + fülváltás) |
| Production build | `npm run build` | **PASS** – a 11 új útvonal `◐` (részben előre renderelt, kérésidejű tartalommal) |
| Formázás | `npm run format:check` | **PASS** |
| Build-figyelmeztetés | – | NEEDS REVIEW – korábbi (Phase 06): `fixture-fetch.ts:21` dinamikus fájlolvasás → az egész projekt nyomkövetésbe kerül; a változtatás nélkül is fennáll |

## 2026-12-20 – T-07-03: Áttekintés fül

- T-07-02 commitolva: `40b0b4e`.
- **Elkészült:** `features/stock-analysis/components/{stock-overview,metric-grid,metric-card,fx-note}.tsx`; `stock-instrument.ts` → `loadStockSection` (a fülek közös betöltője); a `StockOverviewView` új mezője: `hasStatements`.
- A részvényoldal Áttekintés füle már nem a Phase 06 összefoglalója; a T-07-02 ideiglenes `showHeader` kapcsolója visszavonva (az ETF-oldal változatlan).
- `e2e/fixture-search.spec.ts`: a jegyzés-táblázat helyett az Áttekintés kártyáit ellenőrzi.

**Ellenőrzések:**

| Ellenőrzés | Parancs | Eredmény |
|---|---|---|
| Lint + típusellenőrzés + unit/komponens tesztek | `npm run verify` | **PASS** – 904 teszt |
| E2E | `npm run test:e2e` | **PASS** – 27/27 |
| Production build | `npm run build` | **PASS** (a korábbi `fixture-fetch.ts` figyelmeztetés változatlan) |
| Formázás | `npm run format:check` | **PASS** |
| Élő adattal (AAPL, SAP, OTP) a böngészőben | – | NOT RUN – a felhasználó élő dev szerverén ellenőrizendő |

## 2026-12-20 – T-07-04: Pénzügyi kimutatások fül

- T-07-03 commitolva: `696c203`.
- **Elkészült:** `financials/page.tsx`; `features/stock-analysis/period-param.ts`; `components/{period-toggle,statement-table,statement-bar-chart,stock-financials}.tsx`.
- **Élő próba** (saját dev szerver, a fejlesztői adatbázison; csak olvasás): AAPL 10 év (FY 2017–2026), SAP 10 év (EUR), OTP 5 év (HUF; árbevétel nélkül → árrések „—”); az AAPL TTM-je magyarázattal üres. A próbán talált és javított hibák:
  - a cellánkénti „Számított” jelvény szétfeszítette a táblázatot → sorszintű jelvény;
  - a jelmagyarázat betűrendben állt → `itemSorter={null}`;
  - a hiányüzenet a kódbeli kulcsot mutatta („totalDebt”) → magyar címke; a kártyán az ok kétszer szerepelt → egyszer;
  - az 52 hetes sáv dátumai ISO formában → magyar forma.
- **Adatprobléma (nem javítva, döntés kell):** a SEC régebbi EPS-e nincs a részvényfelosztásra igazítva (AAPL FY 2017: 9,21; FY 2018: 2,98).
- Megjegyzés: az első E2E-futás nem indult, mert a felhasználó dev szervere futott (PID 11356; nem állítottam le) → E2E a meglévő szerveren (26 PASS, a fixture-teszt kimaradt); a szerver leállítása után a teljes E2E újra.

**Ellenőrzések:**

| Ellenőrzés | Parancs | Eredmény |
|---|---|---|
| Lint + típusellenőrzés + unit/komponens tesztek | `npm run verify` | **PASS** – 910 teszt |
| E2E (teljes, fixture-teszttel) | `npm run test:e2e` | **PASS** – 27/27 |
| Production build | `npm run build` | **PASS** |
| Formázás | `npm run format:check` | **PASS** |
| Élő próba | Playwright-szkript a scratch mappában | **PASS** (a javítások után) |

## 2026-12-20 – T-07-14: részvényfelosztás-igazítás (ADR-0019)

- T-07-04 commitolva: `5ee5fa7`.
- **Ok:** a SEC régebbi EPS-e nincs a felosztáshoz igazítva (AAPL FY 2017: 9,21; FY 2018: 2,98). A felhasználó döntése: igazítani.
- **Tény a tervezéshez:** az időszak `filed_at`-ja nem az EPS bejelentése (AAPL FY 2017: 2020-10-30, a felosztás után) → nem használható; az AV a leválási árigazítást is „split”-ként adja (IBM 2021: 1,046); az FMP dokumentációs oldala 403.
- **Elkészült:** X-16 (domain, 10 teszt; regiszter 107); Alpha Vantage `getSplits` + `splits-ibm-demo.json` (a nyilvános demo kulccsal); `DataSources.splits`; M02d `stock_split_checks` + pgTAP; `SplitRepository` + integrációs teszt; frissítés `splits` feladata (30 nap); `GetStockAnalysis`: igazítás minden időszak-betöltésnél, `PeriodData.lineCalc`.
- **Saját hibák menet közben, javítva:** két mintaillesztési hiba a szerkesztőszkriptben (a Prettier-tördelés miatt), egy fölösleges kulcs a domain-tesztben, egy hiányzó import az integrációs tesztben.
- **Élő próba** (saját dev szerver, „Frissítés” az AAPL-en; 1 AV + néhány FMP-kérés): AAPL 4 felosztás tárolva; a FY 2017 EPS 2,30 (hígított) / 2,32 (alap), a többi év változatlan. A frissítés „részleges” lett a hétvégi napi idősor-lekérés `NOT_FOUND`-ja miatt (korábbi viselkedés, független).

**Ellenőrzések:**

| Ellenőrzés | Parancs | Eredmény |
|---|---|---|
| Lint + típusellenőrzés + unit/komponens tesztek | `npm run verify` | **PASS** – 926 teszt |
| Repository-integráció | `npm run test:int` | **PASS** – 11/11 |
| pgTAP | `npm run test:db` | **PASS** – 69/69 |
| E2E | `npm run test:e2e` | **PASS** – 27/27 |
| Production build | `npm run build` | **PASS** |
| Formázás | `npm run format:check` | **PASS** |
| Élő próba (AV SPLITS, AAPL) | Playwright-szkript, saját dev szerver | **PASS** |

## 2026-12-20 – T-07-05: Növekedés fül

- T-07-14 commitolva: `0d71f04`.
- **Elkészült:** `growth/page.tsx`, `components/stock-growth.tsx`; a `StatementBarChart` előjeles arányt is rajzol (százalékos tengely, 0-s alapvonal); a `StatementTable` a nem pozitív bázisú növekedésnél szöveget mutat, és a változásokat előjellel írja.
- **Saját hiba menet közben, javítva:** az E2E-ben ugyanaz az üres állapot a rejtett (Activity) Növekedés fülön is megvolt → strict mode hiba → `.filter({ visible: true })`.
- **Élő próba** (saját dev szerver, csak olvasás): AAPL 9 év, FY 2018 EPS-növekedés +29,42% (a felosztás-igazítás előtt −68% lett volna), DOL medián 1,25× (9 évpár); SAP 8 évpár; OTP árbevétel nélkül → DOL „—”, magyarázattal. A próba után: a pozitív növekedés előjele (+) a táblázatban is.

**Ellenőrzések:**

| Ellenőrzés | Parancs | Eredmény |
|---|---|---|
| Lint + típusellenőrzés + unit/komponens tesztek | `npm run verify` | **PASS** – 929 teszt |
| E2E | `npm run test:e2e` | **PASS** – 27/27 (az előjel-javítás előtt futott; az csak a formázást érinti, komponensteszt fedi) |
| Production build | `npm run build` | **PASS** |
| Formázás | `npm run format:check` | **PASS** |
| Élő próba | Playwright-szkript, saját dev szerver | **PASS** |

## 2026-12-20 – T-07-06: Profitabilitás fül

- T-07-05 commitolva: `cc360b2`.
- **Elkészült:** `profitability/page.tsx`, `components/{stock-profitability,ratio-line-chart}.tsx` (többvonalas grafikon közvetlen címkével, táblázat nézettel), a ROIC dokumentált definíciója.
- **Saját hiba menet közben, javítva:** az E2E-bővítés a Prettier-tördelés miatt elsőre nem került be (a futás így a régi tesztet mérte) → beszúrva, újrafuttatva.
- **Élő próba** (csak olvasás): AAPL ROE 36–175%, ROA 13–31%, árrések 2017–2026; OTP ROE 15% / 11%, ROA 1,7% / 1,2%. Az AAPL és az OTP ROIC-ja hiányzik (AAPL: nincs `short_term_debt`; OTP: nincs üzemi eredmény) – „—” az okkal.

**Ellenőrzések:**

| Ellenőrzés | Parancs | Eredmény |
|---|---|---|
| Lint + típusellenőrzés + unit/komponens tesztek | `npm run verify` | **PASS** – 932 teszt |
| E2E | `npm run test:e2e` | **PASS** – 27/27 (a Profitabilitás lépéssel) |
| Production build | `npm run build` | **PASS** |
| Formázás | `npm run format:check` | **PASS** |
| Élő próba | Playwright-szkript, saját dev szerver | **PASS** |

## 2026-12-20 – T-07-15: rövid lejáratú adósság a részeiből (AAPL)

- T-07-06 commitolva: `e065a79`.
- **Ok:** az AAPL nem közöl `DebtCurrent`-et → a teljes adósság, a nettó adósság, az EV és a ROIC hiányzott.
- **Menet:** a SEC-címkék közvetlen lekérését (a `.env.local`-t betöltő szkripttel) az engedélyrendszer nem engedte – nem kerültem meg. A leképezés az Apple 10-K mérlegének nyilvános soraira épül (`CommercialPaper`, `LongTermDebtCurrent`), az eredményt az alkalmazás saját frissítése igazolta.
- **Elkészült:** M02e migráció (két oszlop), a leképezés kiegészítése, domain `shortTermDebt` (+3 teszt), `shortTermDebtOf` a ráépülő mutatókban (+1 use case-teszt).
- **Élő próba** (saját dev szerver, „Frissítés” az AAPL-en; 1 AV + néhány FMP-kérés, SEC): mindkét címke minden időszakra megvan (FY 2024: 9 967 M és 10 912 M USD, egyezik a 10-K-val); EV 4,95 e Mrd USD; ROIC 20–90%. A frissítés ismét „részleges” a hétvégi napi idősor miatt (ismert, független).

**Ellenőrzések:**

| Ellenőrzés | Parancs | Eredmény |
|---|---|---|
| Lint + típusellenőrzés + unit/komponens tesztek | `npm run verify` | **PASS** – 936 teszt |
| Repository-integráció | `npm run test:int` | **PASS** – 11/11 (minden új sor létező oszlop) |
| pgTAP | `npm run test:db` | **PASS** – 69/69 |
| Élő próba | Playwright-szkript, saját dev szerver | **PASS** |
| E2E, build | – | a T-07-07 végén együtt |

## 2026-12-20 – T-07-07: Mérleg fül

- **Elkészült:** `balance-sheet/page.tsx`, `components/stock-balance-sheet.tsx`; a `StatementBarChart` halmozott változata (forrásoldal: kötelezettség + saját tőke).
- **Élő próbán talált hibák, javítva:**
  - a halmozott grafikon üresnek látszott – a DOM-ban 20 oszlop volt, a képernyőkép a belépő animáció előtt készült → az oszlopanimáció kikapcsolva;
  - az AAPL FY 2018 forgalomban lévő részvényszáma 4,75 Mrd (nem igazított), mert a felosztás-szorzót időszakonként egyszer, a súlyozott részvényszámból döntöttem el → két csoport, saját idősorral (ADR-0019 4. pont); +1 use case-teszt.
- **Élő próba** (csak olvasás): AAPL 10 év, rövid lejáratú adósság a részeiből (FY 2017: 18,47 Mrd), nettó adósság 95 → 62 Mrd, adósság/saját tőke 86–237%; OTP: adósságsorok „—” az okkal.

**Ellenőrzések:**

| Ellenőrzés | Parancs | Eredmény |
|---|---|---|
| Lint + típusellenőrzés + unit/komponens tesztek | `npm run verify` | **PASS** – 939 teszt |
| Domain-lefedettség | `npm run test:coverage` | **PASS** |
| E2E | `npm run test:e2e` | **PASS** – 27/27 (Mérleg lépéssel) |
| Production build | `npm run build` | **PASS** |
| Formázás | `npm run format:check` | **PASS** |
| Élő próba | Playwright-szkript, saját dev szerver | **PASS** (a javítások után) |

## 2026-12-20 – T-07-08: Cash flow fül

- T-07-15 és T-07-07 commitolva: `3094eff`, `9f423aa` (az első commit önállóan ellenőrizve: típusellenőrzés 0 hiba, 839 teszt).
- **Elkészült:** `cash-flow/page.tsx`, `components/stock-cash-flow.tsx` (OCF / CapEx / FCF oszlop, FCF-változatok táblázatban, FCF-hozam kártya, S-24 / S-28 magyarázat).
- **Tény az adatról:** az AAPL negyedéves cash flow-jából csak a Q1-ek tárolódnak (a 10-Q cash flow évelejétől halmozott, a normalizáló csak a háromhavi időszakot tartja meg) → negyedéves nézetben magyarázó szöveg; nyitott pont.
- **Élő próba** (csak olvasás): AAPL FY 2017–2026, FY 2026 OCF 145 Mrd, CapEx 9 Mrd, FCF 136 Mrd, FCF-hozam 2,77%; SAP és OTP hiba nélkül.

**Ellenőrzések:**

| Ellenőrzés | Parancs | Eredmény |
|---|---|---|
| Lint + típusellenőrzés + unit/komponens tesztek | `npm run verify` | **PASS** – 942 teszt |
| E2E | `npm run test:e2e` | **PASS** – 27/27 (Cash flow lépéssel) |
| Production build | `npm run build` | **PASS** |
| Formázás | `npm run format:check` | **PASS** |
| Élő próba | Playwright-szkript, saját dev szerver | **PASS** |

## 2026-12-20 – T-07-09: Értékeltség fül

- T-07-08 commitolva: `53392a2`.
- **Elkészült:** `valuation/page.tsx`, `components/stock-valuation.tsx` – a jelenlegi mutatók táblázatban (képlet-ID, érték állapottal, alap, megjegyzés, forrás); az FR-STK-07 AC-je komponenstesztben (negatív EPS → P/E „N/É” az okkal).
- **Nem készült el (eltérés):** a szorzók előzmény-vonala – fordulónapi árfolyam kellene; külön feladatként javasolva.
- **Élő próba** (csak olvasás): AAPL P/E 37,6× (337,76 / 8,98), P/S 10,3×, P/B 43,8×, EV/EBITDA 28,9×, PEG 1,8×, osztalékhozam 0,32%; SAP P/E 30,7×, PEG 0,2× (a piaci kapitalizáció a hiányzó részvényszám miatt „—”); OTP árfolyam nélkül minden mutató „—” az okkal. A próba után javítva: az ok kétszer szerepelt a sorban; az osztalékhiány szövege pontosítva (le volt kérve, a forrás nem adott adatot).

**Ellenőrzések:**

| Ellenőrzés | Parancs | Eredmény |
|---|---|---|
| Lint + típusellenőrzés + unit/komponens tesztek | `npm run verify` | **PASS** – 945 teszt |
| E2E | `npm run test:e2e` | **PASS** – 27/27 (Értékeltség lépéssel, a javítás után is) |
| Production build | `npm run build` | **PASS** |
| Formázás | `npm run format:check` | **PASS** |
| Élő próba | Playwright-szkript, saját dev szerver | **PASS** |

## 2026-12-20 – T-07-10: képlet- és forrássúgó (FormulaInfo)

- T-07-09 commitolva: `d8e89f2`.
- **Elkészült:** `components/data-display/formula-info.tsx` (képlet, leírás, képletszöveg, felhasznált bemenetek, alap, figyelmeztetés, devizaátváltás, a forrás részletei) és a `features`-burkoló; bekötve a kártyákba, a kimutatás-táblázatokba (az érték a gomb) és az Értékeltség táblázatba.
- **Élő próbán talált apróságok, javítva:** az X-16 dátumos bemenetei nyers kulccsal látszottak → magyar címke; az igazított cellánál hiányzott a forrássor → a sor saját forrásadata. A félig átlátszó popover a képernyőképen csak a 100 ms-os áttűnés volt (várakozással ellenőrizve), nem hiba.
- **E2E:** a fázisdokumentum 16. fejezetének 5. tesztje (P/E ⓘ: képlet és bemenetek, Esc zár).

**Ellenőrzések:**

| Ellenőrzés | Parancs | Eredmény |
|---|---|---|
| Lint + típusellenőrzés + unit/komponens tesztek | `npm run verify` | **PASS** – 949 teszt |
| E2E | `npm run test:e2e` | **PASS** – 27/27 (a P/E-súgóval) |
| Production build | `npm run build` | **PASS** |
| Formázás | `npm run format:check` | **PASS** |
| Élő próba | Playwright-szkript, saját dev szerver | **PASS** |

## 2026-12-20 – T-07-11: árfolyamgrafikon időszakszűrővel

- T-07-10 commitolva: `3e3e617`.
- **Elkészült:** `GetStockAnalysis.priceHistory` + `stock-analysis/price-history.ts` (napi + heti sor, időszakok elérhetősége, X-11 hozam), `components/price-chart.tsx` (időszakválasztó, szálkereszt-tooltip, táblázat nézet), az Áttekintés tetején.
- **Élő próbán talált adathiba, javítva:** a SAP AV-heti sora a 2007-es felosztásra nem igazított (látszólagos zuhanás, Max-hozam +49%) → domain `splitAdjustedPrices` (X-16 az árfolyamsorra, csak a felosztásnapi ugrás esetén) + figyelmeztetés, ha a felosztástörténet ismeretlen. Saját tesztelési hibák: két elvárás a magyar formátum NBSP-je és a szóköz nélküli összefűzés miatt bukott; a csere elsőre a Prettier-tördelés miatt nem illeszkedett.
- **BLOCKED:** a SAP felosztástörténetét a „Frissítés” nem tudta lekérni – az Alpha Vantage napi kerete kimerült (`QUOTA_EXHAUSTED`); a SAP-igazítás élő ellenőrzése a kvóta nullázódása után (2026-12-21).
- **Élő próba:** AAPL 1É +24,09%, Max (5 év) +98,97%, évesítve +14,77%; SAP minden időszak elérhető (100 nap napi + heti 2005-től), figyelmeztetéssel; OTP: nincs idősor, magyarázattal.

**Ellenőrzések:**

| Ellenőrzés | Parancs | Eredmény |
|---|---|---|
| Lint + típusellenőrzés + unit/komponens tesztek | `npm run verify` | **PASS** – 961 teszt |
| Domain-lefedettség | `npm run test:coverage` | **PASS** |
| E2E | `npm run test:e2e` | **PASS** – 27/27 (grafikon + 1H) |
| Production build | `npm run build` | **PASS** |
| Formázás | `npm run format:check` | **PASS** |
| SAP felosztás-igazítás élőben | „Frissítés” | **BLOCKED** – AV-kvóta |

## 2026-12-20 – T-07-12: részvénylista és legutóbb elemzettek

- T-07-11 commitolva: `fba595f`.
- **Elkészült:** `/stocks` (legutóbb elemzett kártyák + az elemzett részvények táblája áron és napi változással); `ListStocks`, `RecordInstrumentView`; `ListingRepository.listPrimary`; `InstrumentViewRepository` a felhasználó munkamenetével (RLS) a `src/server/user-data.ts`-ben; `recordInstrumentViewAction` + `RecordView` (oldalbetöltés után); az ár- és napi változás számítása közös segéd (`quoteMetrics`) a fejléccel.
- **Tervezési tény:** a felhasználónak csak a `last_viewed_at` oszlopra van UPDATE joga → a PostgREST-upsert helyett frissítés, hiányzó sornál beszúrás.
- **E2E:** a fixture-tesztben a megnyitott SAP a „Legutóbb elemzett” listában és a táblában is szerepel (a valódi RLS-sel); a navigációs teszt a `/stocks`-on már nem vár DEMO-jelvényt.
- **Élő próba:** az AAPL és az OTP megnyitása után mindkettő a listában a megnyitás idejével; az OTP ár nélkül „—”.

**Ellenőrzések:**

| Ellenőrzés | Parancs | Eredmény |
|---|---|---|
| Lint + típusellenőrzés + unit/komponens tesztek | `npm run verify` | **PASS** – 967 teszt |
| Repository-integráció | `npm run test:int` | **PASS** – 11/11 |
| E2E | `npm run test:e2e` | **PASS** – 27/27 |
| Production build | `npm run build` | **PASS** |
| Formázás | `npm run format:check` | **PASS** |
| Élő próba | Playwright-szkript, saját dev szerver | **PASS** |

## 2026-12-20 – T-07-13: Phase 07 lezárása

- T-07-12 commitolva: `20f5c1e`.
- **Kódreview (DoD):** a megjelenítésben (`src/app`, `src/features`, `src/components`) nincs pénzügyi számítás és domain-import (grep: csak egy grafikoncímke képpont-eltolása és a formázás skálaválasztása).
- **Kézi felületi próba:** sötét témában (AAPL Növekedés) és mobilon (iPhone 13: Áttekintés, Pénzügyi kimutatások) – olvasható, nincs oldalszintű vízszintes túlcsordulás; a fülsor és a széles táblázat a saját keretében görgethető.
- **Dokumentáció:** fogalomtár (+8 fogalom), CHANGELOG (Phase 07), fázisdokumentum (DONE, ellenőrzőlista), PROJECT_STATUS, TASK_BACKLOG, AI_CONTEXT.
- **Verzió:** 0.3.0 → **0.5.0** (a felhasználó döntése; `npm version 0.5.0 --no-git-tag-version`: a `package.json` és a `package-lock.json` két saját bejegyzése); CHANGELOG: `[0.5.0] – 2026-12-20` szakasz.

**Fáziszáró ellenőrzések (egyben futtatva):**

| Ellenőrzés | Parancs | Eredmény |
|---|---|---|
| Lint + típusellenőrzés + unit/komponens tesztek | `npm run verify` | **PASS** – 967 teszt (99 fájl) |
| Domain-lefedettség | `npm run test:coverage` | **PASS** – financials 99,33 / 94,28; formulas 99,03 / 98,43; stock 100 / 99,58; fx 100 / 98 (sor / ág, %) |
| Repository-integráció | `npm run test:int` | **PASS** – 11/11 |
| pgTAP (RLS, séma) | `npm run test:db` | **PASS** – 69/69 |
| E2E | `npm run test:e2e` | **PASS** – 27/27 |
| Production build | `npm run build` | **PASS** |
| Formázás | `npm run format:check` | **PASS** |
| SAP felosztás-igazítás élőben | – | **BLOCKED** – Alpha Vantage napi kerete (2026-12-21-én pótolható) |
