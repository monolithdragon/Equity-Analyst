# Feladat-backlog

| Mező | Érték |
|---|---|
| Utolsó frissítés | 2026-12-19 |
| Státuszok | `BACKLOG` · `READY` · `IN PROGRESS` · `BLOCKED` · `REVIEW` · `TESTING` · `DONE` |
| Prioritások | `CRITICAL` · `HIGH` · `MEDIUM` · `LOW` |
| Szabály | Feladat csak akkor `DONE`, ha az elfogadási kritériuma ténylegesen teljesült, és a teszt lefutott |

A részletes lépéseket az adott fázisdokumentum 9. fejezete tartalmazza ([../phases/](../phases/)).

## Phase 00 – Tervezés

| ID | Cél | Prio | Státusz | Függőség | Érintett fájlok | Elfogadási kritérium |
|---|---|---|---|---|---|---|
| T-00-01 | Projektfelmérés | CRITICAL | DONE | – | – | A munkakönyvtár üres → NEW PROJECT |
| T-00-02 | Tisztázó kérdések | CRITICAL | DONE | T-00-01 | – | 4 döntés rögzítve (használat, piacok, holdings, nyelv) |
| T-00-03 | Verzió- és kompatibilitás-ellenőrzés | HIGH | DONE | – | `docs/03_TECHNOLOGY_STACK.md` | `npm view` eredmények; TS 6 döntés (ADR-0003) |
| T-00-04 | Adatforrás- és AI-kutatás | HIGH | DONE | – | `docs/07_*.md`, `docs/08_*.md` | Forrásmegjelölés + dátum; ELLENŐRIZENDŐ pontok fázishoz rendelve |
| T-00-05 | Alapdokumentumok 00–13 | CRITICAL | DONE | T-00-02…04 | `docs/00…13_*.md` | Mind létezik, konzisztens |
| T-00-06 | ADR-ek | HIGH | DONE | T-00-05 | `docs/adr/*` | ADR-0001…0010 |
| T-00-07 | Fázisdokumentumok | CRITICAL | DONE | T-00-05 | `docs/phases/*` | 14 fájl × 21 fejezet |
| T-00-08 | Projektállapot-dokumentumok, konzisztencia-ellenőrzés, `git init` | HIGH | DONE | T-00-07 | `docs/project/*` | Ellenőrző szkript PASS; `git init` kész |

## Phase 01 – Környezet

| ID | Cél | Prio | Státusz | Függőség | Érintett fájlok | Elfogadási kritérium |
|---|---|---|---|---|---|---|
| T-01-01 | Eszközök ellenőrzése | CRITICAL | DONE | Phase 00 | – | Node 26.x, npm, Git, VS Code, Docker verziója OK |
| T-01-02 | Git-alapbeállítás | HIGH | DONE | T-01-01 | Git-konfiguráció (`core.autocrlf` repó-szinten) | Név, e-mail, `main` ág |
| T-01-03 | `.npmrc`, `.gitattributes` | HIGH | DONE | – | `.npmrc`, `.gitattributes` | Tartalom a Phase 01 12. fejezete szerint |
| T-01-04 | Váz generálása és áthelyezése | CRITICAL | DONE | T-01-01 | gyökér | `npm run dev` elindul; a kihagyott fájlok átnézve |
| T-01-05 | Pontos verziók | CRITICAL | DONE | T-01-04 | `package.json`, `package-lock.json` | `npm ls` hibamentes; nincs `^` |
| T-01-06 | Szkriptek | HIGH | DONE | T-01-04 | `package.json` | `lint`, `typecheck`, `format` működik |
| T-01-07 | Prettier, VS Code-beállítás | MEDIUM | DONE | T-01-04 | `.prettierrc.json`, `.vscode/*` | `npm run format:check` PASS |
| T-01-08 | `.env.example`, `.env.local` | HIGH | DONE | – | `.env.example` | `git check-ignore .env.local` OK |
| T-01-09 | Ellenőrzés + commit | HIGH | DONE | T-01-01…08 | – | lint/typecheck/build PASS; commit |

## Phase 02 – Next.js alapok

| ID | Cél | Prio | Státusz | Függőség | Érintett fájlok | Elfogadási kritérium |
|---|---|---|---|---|---|---|
| T-02-01 | Mintaoldal törlése, mappák | HIGH | DONE | Phase 01 | `src/**` | Rétegmappák `.gitkeep`-pel |
| T-02-02 | Tesztcsomagok | CRITICAL | DONE | T-02-01 | `package.json` | `npm ls` hibamentes (vite peer!) |
| T-02-03 | Gyökér-layout | HIGH | DONE | T-02-01 | `src/app/layout.tsx`, `globals.css` | `lang="hu"`, címsablon |
| T-02-04 | Navigáció + `(app)` layout | HIGH | DONE | T-02-03 | `navigation.ts`, `(app)/layout.tsx` | 7 menüpont |
| T-02-05 | Oldalak | HIGH | DONE | T-02-04 | `(app)/**/page.tsx` | 7 oldal DEMO-jelöléssel |
| T-02-06 | Hiba/404/loading | HIGH | DONE | T-02-03 | `error.tsx`, `global-error.tsx`, `not-found.tsx`, `loading.tsx` | Magyar oldalak |
| T-02-07 | DemoBadge, PagePlaceholder | MEDIUM | DONE | – | `components/feedback/*` | Komponensteszt PASS |
| T-02-08 | Formázók | CRITICAL | DONE | – | `src/lib/format/*` | 16 unit teszt PASS |
| T-02-09 | Teszt-konfiguráció + tesztek | CRITICAL | DONE | T-02-02 | `vitest.config.mts`, `playwright.config.ts`, `e2e/*` | `verify` + E2E PASS |
| T-02-10 | Ellenőrzés + commit | HIGH | DONE | T-02-01…09 | – | build PASS; commit |

## Phase 03 – UI/UX alapok

| ID | Cél | Prio | Státusz | Függőség | Érintett fájlok | Elfogadási kritérium |
|---|---|---|---|---|---|---|
| T-03-01 | shadcn init | HIGH | DONE | Phase 02 | `components.json`, `lib/utils.ts` | Init sikeres |
| T-03-02 | Alapkomponensek | HIGH | DONE | T-03-01 | `components/ui/*` | 18 komponens |
| T-03-03 | Design tokenek | CRITICAL | DONE | T-03-01 | `globals.css` | Validált paletta, mindkét mód |
| T-03-04 | ThemeProvider + Toggle | HIGH | DONE | T-03-02 | `theme-*.tsx`, `layout.tsx` | E2E témateszt PASS |
| T-03-05 | Navigáció ikonokkal, `isActivePath` | MEDIUM | DONE | T-03-02 | `navigation.ts` | Unit teszt PASS |
| T-03-06 | SidebarNav, MobileNav, Topbar, AppShell | HIGH | DONE | T-03-05 | `components/layout/*` | E2E mobilmenü PASS |
| T-03-07 | PageHeader | LOW | DONE | T-03-02 | `page-header.tsx` | – |
| T-03-08 | Adatmegjelenítők | CRITICAL | DONE | T-03-03 | `components/data-display/*` | Komponenstesztek PASS (hiányzó ≠ 0) |
| T-03-09 | Visszajelzők | MEDIUM | DONE | T-03-03 | `components/feedback/*` | – |
| T-03-10 | DEMO dashboard + beállítások oldal | MEDIUM | DONE | T-03-08 | `(app)/page.tsx`, `settings/page.tsx`, `features/dashboard/*` | Minden kártyán DEMO-jelölés |
| T-03-11 | Tesztek | HIGH | DONE | T-03-04…10 | `*.test.ts(x)`, `e2e/*` | PASS |
| T-03-12 | Kontrasztmérés + ellenőrzés + commit | HIGH | DONE | T-03-11 | `DEVELOPMENT_LOG.md` | ≥ 4,5:1 dokumentálva; commit `1582f3d` |

## Phase 04 – Architektúra, Supabase, Auth

| ID | Cél | Prio | Státusz | Függőség | Érintett fájlok | Elfogadási kritérium |
|---|---|---|---|---|---|---|
| T-04-01 | Csomagok | HIGH | DONE | Phase 03 | `package.json` | Pontos verziók (`npm view` = terv; `npm ls` tiszta) |
| T-04-02 | Domain-alaptípusok | CRITICAL | DONE | T-04-01 | `src/domain/shared/*` | Unit tesztek PASS (44) |
| T-04-03 | Application-hibák és -portok | HIGH | DONE | T-04-02 | `src/application/*` | Típusellenőrzés + unit teszt PASS |
| T-04-04 | Env-validálás | HIGH | DONE | T-04-01 | `infrastructure/config/env.ts` | A hibaüzenet csak neveket tartalmaz (unit teszt PASS) |
| T-04-05 | HTTP-kliens | HIGH | DONE | T-04-03 | `infrastructure/http/*` | Időkorlát/újrapróbálás tesztek PASS (11) |
| T-04-06 | ESLint-rétegszabályok | HIGH | DONE | T-04-02 | `eslint.config.mjs` | Tiltott import → lint-hiba (10/10, kézi próba) |
| T-04-07 | Supabase init + helyi indítás | CRITICAL | DONE | Docker | `supabase/config.jsonc` | `supabase status` OK (553xx portok) |
| T-04-08 | M01 migráció + seed | CRITICAL | DONE | T-04-07 | `supabase/migrations/*`, `seed.sql` | Migráció + seed lefutott; pgTAP PASS |
| T-04-09 | Supabase-kliensek + Proxy | CRITICAL | DONE | T-04-08 | `infrastructure/db/supabase/*`, `src/proxy.ts` | Átirányítás működik (E2E PASS) |
| T-04-10 | Bejelentkezés / kijelentkezés | CRITICAL | DONE | T-04-09 | `(auth)/login`, `features/auth/*`, `server/actions/auth.ts` | E2E auth PASS |
| T-04-11 | Kompozíciós gyökér | MEDIUM | DONE | T-04-03 | `src/server/container.ts` | – |
| T-04-12 | Tesztek (unit, pgTAP RLS, E2E) + commit | CRITICAL | DONE | T-04-01…11 | `supabase/tests/*`, `e2e/*` | Tesztek PASS; commit `9270da6` |

## Phase 05 – Pénzügyi motor

| ID | Cél | Prio | Státusz | Függőség | Érintett fájlok | Elfogadási kritérium |
|---|---|---|---|---|---|---|
| T-05-01 | Tesztértékek független újraszámolása | CRITICAL | DONE | Phase 04 | `docs/06_*.md`, `DEVELOPMENT_LOG.md` | Egyezés dokumentálva – 138 érték, 0 valódi eltérés (Python `fractions`/`decimal`) |
| T-05-02 | Képletregiszter | HIGH | DONE | T-05-01 | `formulas/registry.ts` | 106 bejegyzés – regiszter-teszt PASS (kódhelyek is) |
| T-05-03 | General modulok | CRITICAL | DONE | T-05-02 | `formulas/general/*` | Tesztek PASS |
| T-05-04 | Részvény: profitabilitás, növekedés | CRITICAL | DONE | T-05-03 | `formulas/stock/*` | S-01…14, S-46 PASS |
| T-05-05 | Részvény: mérleg, cash flow | CRITICAL | DONE | T-05-03 | `formulas/stock/*` | S-15…31 PASS |
| T-05-06 | Részvény: értékeltség, ROIC, várható hozam | CRITICAL | DONE | T-05-03 | `formulas/stock/*` | S-32, S-45, S-47, S-48, X-01…06 PASS |
| T-05-07 | ETF-képletek | CRITICAL | DONE | T-05-03 | `formulas/etf/*` | E-01…27 PASS |
| T-05-08 | DCF-motor, szenzitivitás, szcenáriók | CRITICAL | DONE | T-05-03 | `formulas/dcf/*` | S-37…44, X-07…10 PASS (199/7, r ≤ g, monotonitás) |
| T-05-09 | Portfólió-képletek | CRITICAL | DONE | T-05-03 | `formulas/portfolio/*` | P-01…13 PASS (P-03 = 535 mindkét módszerrel) |
| T-05-10 | Devizaátváltás | HIGH | DONE | T-05-03 | `domain/fx/*` | P-14 PASS |
| T-05-11 | TTM, effektív adókulcs | HIGH | DONE | T-05-03 | `financials/ttm.ts`, `stock/roic.ts` | X-14, X-15 PASS |
| T-05-12 | Lefedettség + commit | HIGH | DONE | T-05-02…11 | `vitest.config.mts` | ≥ 95% sor / ≥ 90% ág – teljesül (99,7% / 98,51%); commit `22eb54f` |

## Phase 06 – Adatforrások

| ID | Cél | Prio | Státusz | Függőség | Érintett fájlok | Elfogadási kritérium |
|---|---|---|---|---|---|---|
| T-06-01 | Szolgáltató-ellenőrzés, lefedettségi mátrix | CRITICAL | DONE | Phase 05, kulcsok | `docs/07_*.md`, `ADR-0006` | Mátrix + ADR „Elfogadva” |
| T-06-02 | M02 migráció + seed | CRITICAL | DONE | T-06-01 | `supabase/*` | `db reset` PASS |
| T-06-03 | Kvótafüggvény + teszt | HIGH | DONE | T-06-02 | `consume_provider_quota` | pgTAP PASS |
| T-06-04 | Registry + ProviderResult + napló | CRITICAL | DONE | T-06-02 | `providers/registry.ts` | Fallback-teszt PASS |
| T-06-05 | Frankfurter-adapter | HIGH | DONE | T-06-04 | `providers/frankfurter/*` | Fixture-tesztek PASS |
| T-06-06 | OpenFIGI-adapter | HIGH | DONE | T-06-04 | `providers/openfigi/*` | PASS |
| T-06-07 | SEC EDGAR-adapter | CRITICAL | DONE | T-06-04 | `providers/sec-edgar/*` | US GAAP megfeleltetés tesztelve |
| T-06-08 | filings.xbrl.org-adapter | HIGH | DONE | T-06-04 | `providers/xbrl-filings/*` | IFRS megfeleltetés tesztelve |
| T-06-09 | Alpha Vantage-adapter | HIGH | DONE | T-06-04 | `providers/alpha-vantage/*` | „Note” üzenet kezelve |
| T-06-10 | FMP-adapter (+ opcionális Twelve Data) | HIGH | DONE | T-06-04 | `providers/fmp/*` | PASS |
| T-06-11 | Repository-k | CRITICAL | DONE | T-06-02 | `db/repositories/*` | `::text` olvasás, upsert |
| T-06-12 | Use case-ek | CRITICAL | DONE | T-06-04…11 | `use-cases/*` | TTL- és részhiba-tesztek PASS |
| T-06-13 | Keresés API + UI | CRITICAL | DONE | T-06-12 | `api/instruments/search`, `features/search/*` | Több tőzsdei találat pénznemmel |
| T-06-14 | Fixture mód | HIGH | DONE | T-06-04 | registry, `.env.example` | MOCK-jelölés látszik |
| T-06-15 | Adatforrás-állapot a beállításokban | MEDIUM | DONE | T-06-12 | `features/settings/*` | Kvóta és utolsó hiba látszik |
| T-06-16 | Dokumentáció + tesztek + commit | HIGH | DONE | T-06-01…15 | `docs/07_*.md` | E2E (fixture) PASS – élő próba (07 6.3; 3 javítás), verify / test:db / test:int / build PASS, E2E 25/25; commit `fca70d6` |
| T-06-17 | EU-részvény kimutatása: CIK a nem USA-jegyzéshez (pl. SEC-cégnév vagy ISIN alapján, csak egyértelmű egyezéssel) | HIGH | DONE | T-06-16, a felhasználó döntése | `use-cases/add-instrument.ts`, `providers/sec-edgar/*` | A Xetra SAP SEC-kimutatást kap; az `ALV` (Allianz ≠ Autoliv) nem kap rossz CIK-et – élőben PASS (SAP 2021–2025, EUR); ADR-0017 |
| T-06-18 | LEI-feloldás ISIN-ből + jogiforma-utótag-normalizálás (Plc ↔ Nyrt.); pótlás a jegyzés újbóli kiválasztásakor | MEDIUM | DONE | T-06-16, a felhasználó döntése | `use-cases/refresh-instrument-data.ts`, `providers/gleif/lei-resolver.ts` | Az OTP ESEF-kimutatást kap; kétes egyezésnél nincs LEI – élőben PASS (OTP 2021–2025, HUF) |
| T-06-19 | A fixture-E2E ne törölje az élő adatot (külön tesztadatbázis vagy egyedi tesztjegyzés) | MEDIUM | DONE | T-06-16 | `e2e/fixture-search.spec.ts`, `e2e/support/market-data.ts` | Az E2E az élő próbán betöltött SAP-ot nem érinti – PASS: E2E 25/25 a külön teszt-adatbázison, a fejlesztői adat érintetlen; ADR-0018 |

## Phase 07 – Részvényelemzés

| ID | Cél | Prio | Státusz | Függőség | Érintett fájlok | Elfogadási kritérium |
|---|---|---|---|---|---|---|
| T-07-01 | GetStockAnalysis + view model | CRITICAL | DONE | Phase 06 | `use-cases/get-stock-analysis.ts`, `use-cases/stock-analysis/*`, `dto/stock-analysis-view-model.ts`, `domain/financials/{dividends,price-range}.ts` | A példavállalat értékei – PASS: 13 unit teszt (S-02…S-31, X-01…X-05, negatív EPS → N/É, hiány → null, FX-jelölés, TTM); commit `1bbfb4d` |
| T-07-02 | Layout, fejléc, fülek | HIGH | DONE | T-07-01 | `stocks/[instrumentId]/{layout,loading,error,not-found}.tsx`, `stocks/not-found.tsx`, 9 fül-oldal (helyőrző), `features/stock-analysis/*`, `components/data-display/{coverage-tier-badge,stale-data-banner}.tsx` | `notFound` hibás ID-nél – PASS: E2E (érvénytelen és nem létező ID, fülváltás), 5 komponensteszt; commit `40b0b4e` |
| T-07-03 | Áttekintés fül | HIGH | DONE | T-07-02 | `stocks/[instrumentId]/page.tsx`, `features/stock-analysis/components/{stock-overview,metric-grid,metric-card,fx-note}.tsx`, `stock-instrument.ts` (`loadStockSection`) | FR-STK-01 – PASS: 4 komponensteszt, E2E (kártyák, hiány „—”), use case `hasStatements`; commit `696c203` |
| T-07-04 | Pénzügyi kimutatások fül | HIGH | DONE | T-07-02 | `financials/page.tsx`, `features/stock-analysis/{period-param.ts,components/{period-toggle,statement-table,statement-bar-chart,stock-financials}.tsx}` | FR-STK-02, éves/negyedéves/TTM – PASS: 5 komponens/unit teszt, E2E (üres állapot, `?period=Q`), élő próba (AAPL, SAP, OTP); commit `5ee5fa7` |
| T-07-05 | Növekedés fül | HIGH | DONE | T-07-02 | `growth/page.tsx`, `components/stock-growth.tsx`, `statement-bar-chart.tsx` (`valueKind="ratio"`), `statement-table.tsx` (kontextusfelirat, `signed`) | FR-STK-03 – PASS: 3 komponensteszt, E2E (üres állapot), élő próba (AAPL FY 2018 EPS +29,42% az igazítás után; DOL-összefoglaló); commit `cc360b2` |
| T-07-06 | Profitabilitás fül | HIGH | DONE | T-07-02 | `profitability/page.tsx`, `components/{stock-profitability,ratio-line-chart}.tsx` | FR-STK-04 – PASS: 3 komponensteszt, E2E (üres állapot), élő próba (AAPL, OTP, SAP); ROIC dokumentált definícióval; commit `e065a79` |
| T-07-07 | Mérleg fül | HIGH | DONE | T-07-02 | `balance-sheet/page.tsx`, `components/stock-balance-sheet.tsx`, `statement-bar-chart.tsx` (`stacked`), `stock-analysis/split-adjust.ts` (soronkénti csoportok) | FR-STK-05 – PASS: 2 komponens-, 1 use case-teszt, E2E (üres állapot), élő próba (AAPL 10 év; FY 2018 részvényszám 19,02 Mrd igazítva); commit `9f423aa` |
| T-07-08 | Cash flow fül | HIGH | DONE | T-07-02 | `cash-flow/page.tsx`, `components/stock-cash-flow.tsx` | FR-STK-06 – PASS: 3 komponensteszt, E2E (üres állapot, FCF-hozam „missing”), élő próba (AAPL FY 2026 FCF 136 Mrd, FCF-hozam 2,77%); commit `53392a2` |
| T-07-09 | Értékeltség fül | HIGH | DONE | T-07-02 | `valuation/page.tsx`, `components/stock-valuation.tsx` | FR-STK-07, negatív EPS → N/É – PASS: 3 komponensteszt (AC: P/E „N/É” az okkal), use case-teszt (T-07-01), E2E, élő próba (AAPL P/E 37,6×, P/S 10,3×, PEG 1,8×; SAP P/E 30,7×); commit `d8e89f2` |
| T-07-10 | FormulaInfo + provenance-részletek | HIGH | DONE | T-07-01 | `components/data-display/formula-info.tsx`, `features/stock-analysis/components/{metric-formula-info,metric-card,statement-table,stock-valuation}.tsx`, `stock-analysis/{metric-view,tables}.ts` | FR-STK-10 – PASS: 4 komponensteszt, E2E (P/E ⓘ: képlet + bemenetek, Esc zár), élő próba (AAPL P/E; FY 2017 EPS X-16 levezetés); commit `3e3e617` |
| T-07-11 | Árfolyamgrafikon időszakszűrővel | MEDIUM | DONE | T-07-02 | `components/price-chart.tsx`, `stock-analysis/price-history.ts`, `get-stock-analysis.ts` (`priceHistory`), `domain/financials/split-adjustment.ts` (`splitAdjustedPrices`) | FR-STK-09 – PASS: 5 unit-, 4 komponens-, 3 domain-teszt, E2E (grafikon + 1H), élő próba (AAPL 1É +24,09%, Max +98,97%); a SAP felosztás-igazítása élőben BLOCKED (AV-kvóta); commit `fba595f` |
| T-07-12 | Részvénylista + legutóbb elemzettek | MEDIUM | DONE | T-07-01 | `stocks/page.tsx`, `use-cases/{list-stocks,record-instrument-view}.ts`, `stock-analysis/quote-metrics.ts`, `db/repositories/{instrument-view-repository,listing-repository}.ts`, `server/user-data.ts`, `server/actions/instruments.ts` (`recordInstrumentViewAction`), `components/{stock-list,record-view}.tsx` | – PASS: 2 use case-, 2 action-, 2 komponensteszt, E2E (a megnyitott SAP a listákban – felhasználói RLS-sel), élő próba; commit `20f5c1e` |
| T-07-13 | Tesztek + commit | HIGH | DONE | T-07-01…12, T-07-14, T-07-15 | `docs/*` (fáziszárás), `docs/13_GLOSSARY.md` | PASS – verify 967, int 11, pgTAP 69, E2E 27, build, format, lefedettség; kódreview: a megjelenítésben nincs pénzügyi számítás; kézi próba sötét témában és mobilon |
| T-07-15 | Rövid lejáratú adósság a részeiből (kereskedelmi papír + a hosszú lejáratú adósság rövid része; a felhasználó döntése, 2026-12-20) | HIGH | DONE | T-07-06 | M02e `20261220140000_balance_sheet_current_debt_parts.sql`, `xbrl-line-mapping.ts`, `domain/formulas/stock/balance-sheet.ts` (`shortTermDebt`), `stock-analysis/tables.ts` (`shortTermDebtOf`) | Az AAPL teljes adóssága, EV-je és ROIC-ja számolható – PASS: 3 domain-, 1 use case-teszt, int 11/11, pgTAP 69/69, élőben (AAPL 10 év + negyedévek; EV 4,95 e Mrd USD; ROIC 20–90%); commit `3094eff` |
| T-07-14 | Részvényfelosztás-igazítás: EPS és részvényszám (a felhasználó döntése, 2026-12-20) | HIGH | DONE | T-07-04 | `domain/financials/split-adjustment.ts` (X-16), `alpha-vantage/*` (`getSplits`), `data-sources.ts` (`splits`), M02d `stock_split_checks`, `db/repositories/split-repository.ts`, `refresh-instrument-data.ts` (`splits`, 30 nap), `stock-analysis/split-adjust.ts`; ADR-0019 | Az AAPL FY 2017 EPS-e igazított (9,21 → 2,30), a FY 2018–2019 nem igazítódik kétszer; árigazítás (1,046) kimarad – PASS: 10 domain-, 4 use case-, 2 adapter-, 1 frissítés-, 1 integrációs teszt, pgTAP 6, élőben (AV SPLITS, AAPL); commit `0d71f04` |

## Phase 08 – DCF

| ID | Cél | Prio | Státusz | Függőség | Érintett fájlok | Elfogadási kritérium |
|---|---|---|---|---|---|---|
| T-08-01 | Űrlapcsomagok | HIGH | BACKLOG | Phase 07 | `package.json`, `components/ui/form*` | – |
| T-08-02 | PrepareDcfInputs | CRITICAL | BACKLOG | T-08-01 | `use-cases/prepare-dcf-inputs.ts` | Hiánylista, nincs hamis érték |
| T-08-03 | Feltételezés-űrlap | CRITICAL | BACKLOG | T-08-02 | `features/dcf/*` | r ≤ g → hiba |
| T-08-04 | Eredménypanel | HIGH | BACKLOG | T-08-03 | `results-panel.tsx` | FR-DCF-04 |
| T-08-05 | Szenzitivitási tábla | HIGH | BACKLOG | T-08-03 | `sensitivity-table.tsx` | FR-DCF-06/07 |
| T-08-06 | Szcenáriók + attribúció | HIGH | BACKLOG | T-08-03 | `scenario-comparison.tsx` | FR-DCF-08 |
| T-08-07 | M03 + mentés | MEDIUM | BACKLOG | T-08-06 | `supabase/*`, `server/actions/*` | RLS PASS |
| T-08-08 | Tesztek + commit | HIGH | BACKLOG | T-08-01…07 | – | PASS |

## Phase 09 – ETF-elemzés

| ID | Cél | Prio | Státusz | Függőség | Érintett fájlok | Elfogadási kritérium |
|---|---|---|---|---|---|---|
| T-09-01 | M04 migráció | CRITICAL | BACKLOG | Phase 08 | `supabase/*` | RLS PASS |
| T-09-02 | ETF-profil adapter bekötése | HIGH | BACKLOG | T-09-01 | `providers/*` | B szintű adat provenance-szel |
| T-09-03 | Kézi metaadat-űrlap | HIGH | BACKLOG | T-09-01 | `metadata-form.tsx` | Forrás-URL + dátum kötelező |
| T-09-04 | Fájlfeldolgozó könyvtár (ADR-0011) | HIGH | BACKLOG | – | `docs/adr/` | ADR elfogadva |
| T-09-05 | Kibocsátói parserek | CRITICAL | BACKLOG | T-09-04 | `issuer-file-import/*` | Fixture-tesztek PASS |
| T-09-06 | GetEtfAnalysis | CRITICAL | BACKLOG | T-09-05 | `use-cases/get-etf-analysis.ts` | Nincs P/E/ROIC/DCF ETF-re |
| T-09-07 | ETF-fülek (overview…sectors) | HIGH | BACKLOG | T-09-06 | `etfs/[instrumentId]/*` | FR-ETF-01…03 |
| T-09-08 | Kockázat, költségek, osztalékok | HIGH | BACKLOG | T-09-06 | `etfs/[instrumentId]/*` | FR-ETF-04…06 |
| T-09-09 | Benchmark-hozamok (TD/TE) | MEDIUM | BACKLOG | T-09-06 | `save-benchmark-returns.ts` | E-21/E-22 |
| T-09-10 | ETF-lista + kategóriaszűrők | MEDIUM | BACKLOG | T-09-06 | `etfs/page.tsx` | FR-ETF-10 |
| T-09-11 | Összehasonlítás oldal | MEDIUM | BACKLOG | T-09-06 | `compare/page.tsx` | FR-CMP-01, FR-ETF-11 |
| T-09-12 | Tesztek + commit | HIGH | BACKLOG | T-09-01…11 | – | PASS |

## Phase 10 – AI-elemzés

| ID | Cél | Prio | Státusz | Függőség | Érintett fájlok | Elfogadási kritérium |
|---|---|---|---|---|---|---|
| T-10-01 | AI-szolgáltató ellenőrzése + ADR-0007 | CRITICAL | BACKLOG | Phase 09 | `docs/08_*.md`, `ADR-0007` | Döntés dokumentálva |
| T-10-02 | M05 + AI-engedélyek | HIGH | BACKLOG | T-10-01 | `supabase/*` | Alapértelmezés: KI; RLS PASS |
| T-10-03 | Pillanatkép-építő | CRITICAL | BACKLOG | T-10-02 | `application/analysis/*` | Csak kiszámolt adat |
| T-10-04 | Kimeneti séma + validátor | CRITICAL | BACKLOG | T-10-03 | `validate-ai-output.ts` | 6 ellenőrzés tesztelve |
| T-10-05 | Szabálymotor | CRITICAL | BACKLOG | – | `domain/analysis/*` | Küszöbtesztek PASS |
| T-10-06 | Adapterek | HIGH | BACKLOG | T-10-01 | `providers/ai/*` | Kontraktustesztek PASS |
| T-10-07 | Promptok | HIGH | BACKLOG | T-10-04 | `providers/ai/prompts/*` | Verziózva |
| T-10-08 | Use case + API + rate limit | CRITICAL | BACKLOG | T-10-03…07 | `generate-ai-analysis.ts`, `api/ai/analyze` | 31. kérés 429 |
| T-10-09 | AI-fül + Minőségi elemzés fül | HIGH | BACKLOG | T-10-08 | `features/ai-analysis/*` | FR-AI-02/03/08, FR-STK-08 |
| T-10-10 | Beállítások: engedélyek | MEDIUM | BACKLOG | T-10-02 | `ai-permissions-card.tsx` | – |
| T-10-11 | Tesztek + kézi értékelés + commit | HIGH | BACKLOG | T-10-01…10 | `DEVELOPMENT_LOG.md` | 0 kitalált adat |

## Phase 11 – Portfólió

| ID | Cél | Prio | Státusz | Függőség | Érintett fájlok | Elfogadási kritérium |
|---|---|---|---|---|---|---|
| T-11-01 | M06 + RLS-tesztek | CRITICAL | BACKLOG | Phase 10 | `supabase/*` | B nem fér A adataihoz |
| T-11-02 | Portfólió CRUD | HIGH | BACKLOG | T-11-01 | `use-cases/portfolio/*` | FR-PF-01 |
| T-11-03 | Tranzakció-űrlap + validáció | CRITICAL | BACKLOG | T-11-02 | `transaction-form.tsx` | FR-PF-02, FR-PF-10 |
| T-11-04 | Pozíció read model | CRITICAL | BACKLOG | T-11-03 | `get-portfolio-overview.ts` | FR-PF-03/04 |
| T-11-05 | FX alapdevizára | CRITICAL | BACKLOG | T-11-04 | `domain/fx`, use case | FR-PF-09, FR-FX-02 |
| T-11-06 | Értékidősor + TWR/XIRR | CRITICAL | BACKLOG | T-11-05 | `get-portfolio-performance.ts` | FR-PF-05; < 1 s |
| T-11-07 | Eloszlás + look-through | HIGH | BACKLOG | T-11-04 | `allocation` | FR-PF-06 |
| T-11-08 | Kockázat | HIGH | BACKLOG | T-11-06 | `risk` | FR-PF-07 |
| T-11-09 | Grafikonok | HIGH | BACKLOG | T-11-06…08 | `features/portfolio/*` | FR-PF-08 |
| T-11-10 | Figyelőlista | MEDIUM | BACKLOG | T-11-01 | `features/watchlist/*` | FR-WL-01 |
| T-11-11 | Valós dashboard | HIGH | BACKLOG | T-11-04…10 | `(app)/page.tsx` | FR-DASH-01; DEMO eltávolítva |
| T-11-12 | Beállítások + CSV-export | MEDIUM | BACKLOG | T-11-04 | `settings`, `api/portfolio/*/export` | FR-SET-01 |
| T-11-13 | Pozíció- és portfólió-AI | MEDIUM | BACKLOG | T-11-04, Phase 10 | `generate-ai-analysis.ts` | FR-AI-04, FR-AI-07, csak engedéllyel |
| T-11-15 | Kézi záróár-bevitel (ingyenes forrás nélküli jegyzésekhez) | HIGH | BACKLOG | T-11-01 | `features/prices/*`, `market_data` | FR-PF-11; D szint, forrás-URL kötelező |
| T-11-14 | Tesztek + commit | HIGH | BACKLOG | T-11-01…13, T-11-15 | – | PASS |

## Phase 12 – Minőség

| ID | Cél | Prio | Státusz | Függőség | Érintett fájlok | Elfogadási kritérium |
|---|---|---|---|---|---|---|
| T-12-01 | Lefedettségi audit | HIGH | BACKLOG | Phase 11 | tesztek | Célok teljesülnek |
| T-12-02 | Teljes E2E-készlet | HIGH | BACKLOG | Phase 11 | `e2e/*` | E2E-01…11 PASS |
| T-12-03 | Akadálymentesség | HIGH | BACKLOG | – | `e2e/a11y.spec.ts` | 0 serious/critical |
| T-12-04 | Teljesítmény | MEDIUM | BACKLOG | – | – | LCP ≤ 2,5 s |
| T-12-05 | Biztonsági review + fejlécek/CSP | CRITICAL | BACKLOG | – | `next.config.ts` | Ellenőrzőlista kész |
| T-12-06 | Függőség-audit | HIGH | BACKLOG | – | `package.json` | 0 kritikus/magas |
| T-12-07 | Kódreview | HIGH | BACKLOG | – | – | Találatok feladatként |
| T-12-08 | Dokumentáció-konzisztencia | MEDIUM | BACKLOG | – | `scripts/check-docs.ps1` | PASS |
| T-12-09 | Hibajavítás | CRITICAL | BACKLOG | T-12-01…08 | – | Nincs nyitott CRITICAL/HIGH |
| T-12-10 | CI | LOW | BACKLOG | GitHub | `.github/workflows/ci.yml` | Zöld |

## Phase 13 – Élesítés

| ID | Cél | Prio | Státusz | Függőség | Érintett fájlok | Elfogadási kritérium |
|---|---|---|---|---|---|---|
| T-13-01 | Supabase felhőprojekt | CRITICAL | BACKLOG | Phase 12 | – | EU-régió |
| T-13-02 | Migrációk élesre (**jóváhagyással**) | CRITICAL | BACKLOG | T-13-01 | – | `db push` PASS |
| T-13-03 | Auth-beállítás, regisztráció kikapcsolva | CRITICAL | BACKLOG | T-13-02 | – | Új fiók nem hozható létre |
| T-13-04 | Vercel + env (**jóváhagyással**) | CRITICAL | BACKLOG | T-13-03 | – | Build zöld |
| T-13-05 | Cron | HIGH | BACKLOG | T-13-04 | `vercel.json`, cron route | Titok nélkül 401 |
| T-13-06 | Domain (opcionális) | LOW | BACKLOG | T-13-04 | – | HTTPS működik |
| T-13-07 | Füstteszt | CRITICAL | BACKLOG | T-13-04 | `DEVELOPMENT_LOG.md` | Minden PASS |
| T-13-08 | Monitorozás | MEDIUM | BACKLOG | T-13-04 | – | Elavultadat-figyelmeztetés |
| T-13-09 | Mentés + visszaállítási próba | HIGH | BACKLOG | T-13-02 | `scripts/backup.ps1` | Az adatok egyeznek |
| T-13-10 | Karbantartási rend, runbook, v1.0.0 | MEDIUM | BACKLOG | T-13-07 | `docs/project/*` | Projektzáró összefoglaló |
