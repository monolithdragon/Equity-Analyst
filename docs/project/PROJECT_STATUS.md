# Projektállapot

| Mező | Érték |
|---|---|
| Utolsó frissítés | 2026-12-20 |
| Aktuális fázis | **Phase 07 – Stock Analysis: DONE** (2026-12-20) |
| Folyamatban | Phase 07: T-07-01 DONE (commit `1bbfb4d`), T-07-02 DONE (commit `40b0b4e`), T-07-03 DONE (commit `696c203`), T-07-04 DONE (commit `5ee5fa7`), T-07-14 DONE (commit `0d71f04`), T-07-05 DONE (commit `cc360b2`), T-07-06 DONE (commit `e065a79`), T-07-15 DONE (commit `3094eff`), T-07-07 DONE (commit `9f423aa`), T-07-08 DONE (commit `53392a2`), T-07-09 DONE (commit `d8e89f2`), T-07-10 DONE (commit `3e3e617`), Nincs – a Phase 08 (DCF) a felhasználó utasítására indul. A Phase 07 minden feladata (T-07-01…15) DONE; az utolsó feladatcommit `20f5c1e`, a fáziszáró dokumentáció és a 0.5.0 verzió a „docs: close Phase 07” commitban. A Phase 06 utáni kiegészítés (T-06-17, T-06-18: kibocsátói azonosítók ISIN-ből, ADR-0017) DONE, commit `08d4555`; T-06-19 (külön E2E teszt-adatbázis, ADR-0018) DONE, commit `048bfe3` |
| Verzió | **0.5.0** (`package.json`; a felhasználó döntése, 2026-12-20) – részvényelemzés valós adatokkal (Phase 07); előtte 0.3.0 (2026-12-19) |

## Fázisok állapota

| Fázis | Név | Státusz |
|---|---|---|
| 00 | Project Planning | DONE |
| 01 | Environment Setup | DONE |
| 02 | Next.js Foundation | DONE |
| 03 | UI/UX Foundation | DONE |
| 04 | Core Architecture | DONE |
| 05 | Financial Calculations | DONE |
| 06 | Data Provider Integration | DONE |
| 07 | Stock Analysis | DONE |
| 08 | Valuation and DCF | BACKLOG |
| 09 | ETF Analysis | BACKLOG |
| 10 | AI Analysis | BACKLOG |
| 11 | Portfolio Management | BACKLOG |
| 12 | Testing and Quality | BACKLOG |
| 13 | Deployment | BACKLOG |

## Ami elkészült (tény)

- A teljes dokumentáció: `docs/00…13`, 10 ADR + sablon, 14 fázisdokumentum, projektállapot-dokumentumok.
- Claude Code-projektbeállítások: `CLAUDE.md`, `.claude/settings.json` (a `.env*` fájlok tiltva), `.claude/rules/` (4 szabályfájl).
- `README.md`, `.gitignore`.
- **Phase 01:** Next.js 16.5.3 váz a gyökérben, pontos verziók (`npm ls` tiszta), `.npmrc`, `.gitattributes`, Prettier, `.vscode/*`, `.env.example`; lint / typecheck / build / format:check PASS; `npm run dev` HTTP 200; `docker info` PASS. A projekt neve: Equity Analyst (`equity-analyst`). Eltérések: [ADR-0011](../adr/ADR-0011-eslint-9-and-tailwind-turbopack.md).
- **Phase 02:** rétegmappák; magyar gyökér-layout; `(app)` útvonalcsoport ideiglenes oldalsávval és 7 DEMO-jelölésű oldallal; magyar 404-, hiba- és betöltési oldal; `DemoBadge`, `PagePlaceholder`; `hu-HU` formázók (`src/lib/format`); Vitest 5 (`unit` + `dom`) és Playwright. verify / build / format:check / E2E PASS (17 unit/komponens, 8 E2E teszt). Eltérések: a Phase 02 dokumentum 18. fejezete, [ADR-0012](../adr/ADR-0012-cache-components-enabled.md).
- **Phase 03:** shadcn/ui (Radix, `radix-nova`) 21 komponensfájllal; design tokenek világos/sötét módban (`bg-surface`, `text-gain`, `text-loss`, `bg-series-1…8` …); `ThemeProvider` + `ThemeToggle` (Világos/Sötét/Rendszer); `AppShell` oldalsávval, felső sávval, mobilmenüvel és „Ugrás a tartalomra” linkkel; adatmegjelenítők (`MissingValue`, `DeltaValue`, `ValueWithStatus`, `ProvenanceBadge`, `StatTile`, `ChartContainer`, `PageHeader`); visszajelzők (`EmptyState`, `ErrorState`, `LoadingSkeleton`, tokenes `DemoBadge`); DEMO dashboard Recharts-grafikonnal és táblázatnézettel; témaválasztó a beállításokban. verify / build / format:check / E2E PASS (29 unit/komponens, 11 E2E teszt); kontraszt ≥ 5,34:1. Eltérések: a Phase 03 dokumentum 18. fejezete, [ADR-0013](../adr/ADR-0013-shadcn-radix-nova-and-cn.md).
- **Phase 04:** domain-alaptípusok (`Decimal` 34 jegy, banki kerekítés; `Money`, `CurrencyCode`, `Unit`, `Period`, `DataPoint` + provenance, `CalcResult`); application-hibák (`AppError`) és 6 szolgáltatói port + `Clock`; Zod-os env-validálás (csak változónevet ír ki); `fetchJson` (időkorlát, 2× újrapróbálás, kulcs nélküli napló); ESLint-rétegszabályok 5 rétegre; helyi Supabase (553xx portok, nyilvános regisztráció nélkül); M01 migráció (`currencies` 16 pénznemmel, `profiles`, trigger, RLS, oszlopszintű jogok); Supabase SSR-kliensek, `src/proxy.ts`, `/login`, kijelentkezés a felhasználói menüből; kompozíciós gyökér váza. verify / build / format:check PASS (113 unit/komponens teszt), pgTAP 13/13, E2E 18/18. Eltérések: a Phase 04 dokumentum 18. fejezete, [ADR-0014](../adr/ADR-0014-reference-data-in-migrations.md).
- **Phase 05:** a teljes pénzügyi motor a `src/domain`-ben: 106 képlet (S 50, E 27, P 14, X 15) `CalcResult`-tal; DCF-motor (FCFF / FCFE / egyszerűsített FCF típusszinten elválasztva), szenzitivitási rács, Bear/Base/Bull szcenáriók és attribúció; tranzakciókból pozíció (átlagár és FIFO), TWR, XIRR (Newton + felezés); devizaátváltás (keresztárfolyam, GBX, ≤ 5 napos visszalépés); TTM; képletregiszter (`formulas/registry.ts`) és 26 figyelmeztetés magyar szöveggel. A T-05-01 független újraszámolás: 138 érték, 0 valódi eltérés. verify / build / format:check PASS (439 teszt, ebből 370 domain), domain-lefedettség 99,7% sor / 98,51% ág (küszöb 95 / 90). Eltérések: a Phase 05 dokumentum 18. fejezete, [ADR-0015](../adr/ADR-0015-financial-engine-api.md).

- **Phase 07:** részvényelemző oldal 10 füllel (7 adatfül élő adattal, 3 helyőrző), fejléc, árfolyamgrafikon, képlet- és forrássúgó minden mutatónál, `/stocks` lista a legutóbb elemzettekkel; `GetStockAnalysis` view modellel; részvényfelosztás-igazítás (X-16, ADR-0019, Alpha Vantage SPLITS, M02d), rövid lejáratú adósság a részeiből (M02e). verify PASS (967), test:int 11/11, test:db 69/69, build PASS, E2E 27/27. Eltérések: a Phase 07 dokumentum 18. fejezete (1–28).

- **Phase 06:** 8 szolgáltató adaptere (Frankfurter, OpenFIGI, SEC EDGAR, filings.xbrl.org, Alpha Vantage, FMP, Twelve Data, GLEIF-LEI) fallback-láncokkal, Postgres-kvótával és frissítési naplóval; M02 migrációk (piaci adatok, kvóta, `line_sources`); repository-k; use case-ek (keresés, hozzáadás, frissítés, devizaárfolyam, összefoglaló, adatforrás-állapot); globális kereső (`Ctrl+K`), instrumentum-összefoglaló oldal „Frissítés” gombbal, „Adatforrások” kártya a Beállításokban; fixture mód MOCK-jelöléssel. Élő próba (2026-12-19/20): SAP, AAPL, OTP, SPY – 3 hibajavítás (AV kérésköz 2 s, filings.xbrl.org időkorlát, megszakított keresés nem hiba). verify PASS (857), test:db 63/63, test:int 10/10, build PASS, E2E 25/25. Eltérések: a Phase 06 dokumentum 18. fejezete (1–71), [ADR-0016](../adr/ADR-0016-data-sources-port-and-lazy-container.md); élő eredmény: [07_DATA_SOURCES.md 6.3](../07_DATA_SOURCES.md).

## Rögzített döntések

Személyes használat · globális piacok lefedettségi szintekkel · UCITS holdings: hivatalos fájlimport · magyar felület és dokumentáció, angol kód ·
alapdeviza HUF (feltételezés) · 0 Ft költségkeret · TypeScript 6.0.3 · Decimal.js · moduláris monolit · Cache Components bekapcsolva (ADR-0012) · shadcn `radix-nova` + `cn` (ADR-0013) · rendszerbetűtípus, nincs webfont · referenciaadat a migrációkban (ADR-0014) · nincs nyilvános regisztráció · helyi Supabase a 553xx portokon · pénzügyi motor: `Money`-bemenetek, zárt `FormulaId`, központi figyelmeztetéslista (ADR-0015) · adatforrás-láncok elfogadva (ADR-0006, 2026-12-19) · `DataSources` port + lusta kompozíciós gyökér (ADR-0016) · kibocsátói azonosítók ISIN-ből és hivatalos névből, csak egyértelmű egyezéssel (ADR-0017) · külön E2E teszt-adatbázis, 554xx portok (ADR-0018) · Budapest/Tokió: kézi záróár (FR-PF-11).

## Nyitott pontok (fázishoz rendelve)

| Pont | Hol dől el |
|---|---|
| Fizetős adatszolgáltató (budapesti/tokiói árfolyam) – a felhasználó nyitva hagyta | post-MVP |
| AI-szolgáltató (Gemini / Groq feltételei) | Phase 10, T-10-01 |
| Hétvégi növekményes napi idősor-lekérés `NOT_FOUND` → a „Frissítés” „részleges” (a Phase 06 óta) | külön feladat (javaslat) |
| AAPL Q4 pótlása (FY − Q1…Q3) a TTM-hez | a felhasználó döntése |
| SAP felosztástörténetének lekérése (az AV napi kerete 2026-12-20-án kimerült) → utána a SAP árfolyamgrafikonjának élő ellenőrzése | 2026-12-21, a kvóta nullázódása után (SAP „Frissítés”) |
| Értékeltségi szorzók előzmény-vonala (fordulónapi árfolyammal) | a felhasználó döntése (külön feladat) |
| SEC negyedéves cash flow: évelejétől halmozott (YTD) → csak a Q1 marad meg; negyedévesítés a halmozott értékek különbségéből | a felhasználó döntése (a Q4-pótlással együtt kezelhető) |
| Forgalmi tételek átváltása átlagárfolyamon (most: időszakvégi) | a felhasználó döntése |
| CSV/XLSX-feldolgozó könyvtár | Phase 09, T-09-04 |
| A Vercel Hobby cron-korlátai, a Supabase Free mentési lehetőségei | Phase 13 |

## Blokkoló tényezők

Nincs.
