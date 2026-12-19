# Projektállapot

| Mező | Érték |
|---|---|
| Utolsó frissítés | 2026-12-19 |
| Aktuális fázis | **Phase 02 – Next.js Foundation: REVIEW** (2026-12-19; minden ellenőrzés PASS, a commit jóváhagyásra vár) |
| Következő fázis | Phase 03 – UI/UX Foundation (a Phase 02 commitja után READY; a felhasználó utasítására indul) |
| Verzió | 0.0.0 (alkalmazásváz: 7 DEMO-oldal, formázók, tesztkeret) |

## Fázisok állapota

| Fázis | Név | Státusz |
|---|---|---|
| 00 | Project Planning | DONE |
| 01 | Environment Setup | DONE |
| 02 | Next.js Foundation | REVIEW |
| 03 | UI/UX Foundation | BACKLOG |
| 04 | Core Architecture | BACKLOG |
| 05 | Financial Calculations | BACKLOG |
| 06 | Data Provider Integration | BACKLOG |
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

## Rögzített döntések

Személyes használat · globális piacok lefedettségi szintekkel · UCITS holdings: hivatalos fájlimport · magyar felület és dokumentáció, angol kód ·
alapdeviza HUF (feltételezés) · 0 Ft költségkeret · TypeScript 6.0.3 · Decimal.js · moduláris monolit · Cache Components bekapcsolva (ADR-0012).

## Nyitott pontok (fázishoz rendelve)

| Pont | Hol dől el |
|---|---|
| Az elsődleges és tartalék adatszolgáltatók végleges kiválasztása (FMP, Finnhub ELLENŐRIZENDŐ) | Phase 06, T-06-01 |
| AI-szolgáltató (Gemini / Groq feltételei) | Phase 10, T-10-01 |
| CSV/XLSX-feldolgozó könyvtár | Phase 09, T-09-04 |
| A `shadcn` CLI kapcsolói (a `create-next-app` kapcsolói a Phase 01-ben ellenőrizve) | Phase 03 eleje |
| A Vercel Hobby cron-korlátai, a Supabase Free mentési lehetőségei | Phase 13 |

## Blokkoló tényezők

Nincs.
