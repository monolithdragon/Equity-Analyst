# Projektállapot

| Mező | Érték |
|---|---|
| Utolsó frissítés | 2026-12-19 |
| Aktuális fázis | **Phase 05 – Financial Calculations: DONE** (2026-12-19, commit `22eb54f`) |
| Következő fázis | Phase 06 – Data Provider Integration (READY; a felhasználó utasítására indul) |
| Verzió | **0.3.0** (`package.json`; a felhasználó döntése, 2026-12-19) – design system, DEMO dashboard, Auth + RLS, pénzügyi motor |

## Fázisok állapota

| Fázis | Név | Státusz |
|---|---|---|
| 00 | Project Planning | DONE |
| 01 | Environment Setup | DONE |
| 02 | Next.js Foundation | DONE |
| 03 | UI/UX Foundation | DONE |
| 04 | Core Architecture | DONE |
| 05 | Financial Calculations | DONE |
| 06 | Data Provider Integration | READY |
| 07 | Stock Analysis | BACKLOG |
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

## Rögzített döntések

Személyes használat · globális piacok lefedettségi szintekkel · UCITS holdings: hivatalos fájlimport · magyar felület és dokumentáció, angol kód ·
alapdeviza HUF (feltételezés) · 0 Ft költségkeret · TypeScript 6.0.3 · Decimal.js · moduláris monolit · Cache Components bekapcsolva (ADR-0012) · shadcn `radix-nova` + `cn` (ADR-0013) · rendszerbetűtípus, nincs webfont · referenciaadat a migrációkban (ADR-0014) · nincs nyilvános regisztráció · helyi Supabase a 553xx portokon · pénzügyi motor: `Money`-bemenetek, zárt `FormulaId`, központi figyelmeztetéslista (ADR-0015).

## Nyitott pontok (fázishoz rendelve)

| Pont | Hol dől el |
|---|---|
| Az elsődleges és tartalék adatszolgáltatók végleges kiválasztása (FMP, Finnhub ELLENŐRIZENDŐ) | Phase 06, T-06-01 |
| AI-szolgáltató (Gemini / Groq feltételei) | Phase 10, T-10-01 |
| CSV/XLSX-feldolgozó könyvtár | Phase 09, T-09-04 |
| A Vercel Hobby cron-korlátai, a Supabase Free mentési lehetőségei | Phase 13 |

## Blokkoló tényezők

Nincs.
