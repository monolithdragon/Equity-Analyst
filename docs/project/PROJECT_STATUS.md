# Projektállapot

| Mező | Érték |
|---|---|
| Utolsó frissítés | 2026-12-19 |
| Aktuális fázis | **Phase 01 – Environment Setup: REVIEW** (2026-12-19; commit kész; hátra: a Docker motor ellenőrzése) |
| Következő fázis | Phase 02 – Next.js Foundation (a Phase 01 lezárása és a felhasználó utasítása után) |
| Verzió | 0.0.0 (üres Next.js 16.5.3 váz) |

## Fázisok állapota

| Fázis | Név | Státusz |
|---|---|---|
| 00 | Project Planning | DONE |
| 01 | Environment Setup | REVIEW |
| 02 | Next.js Foundation | BACKLOG |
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
- **Phase 01:** Next.js 16.5.3 váz a gyökérben, pontos verziók (`npm ls` tiszta), `.npmrc`, `.gitattributes`, Prettier, `.vscode/*`, `.env.example`; lint / typecheck / build / format:check PASS; `npm run dev` HTTP 200. Eltérések: [ADR-0011](../adr/ADR-0011-eslint-9-and-tailwind-turbopack.md).

## Rögzített döntések

Személyes használat · globális piacok lefedettségi szintekkel · UCITS holdings: hivatalos fájlimport · magyar felület és dokumentáció, angol kód ·
alapdeviza HUF (feltételezés) · 0 Ft költségkeret · TypeScript 6.0.3 · Decimal.js · moduláris monolit.

## Nyitott pontok (fázishoz rendelve)

| Pont | Hol dől el |
|---|---|
| Az elsődleges és tartalék adatszolgáltatók végleges kiválasztása (FMP, Finnhub ELLENŐRIZENDŐ) | Phase 06, T-06-01 |
| AI-szolgáltató (Gemini / Groq feltételei) | Phase 10, T-10-01 |
| CSV/XLSX-feldolgozó könyvtár | Phase 09, T-09-04 |
| A `shadcn` CLI kapcsolói (a `create-next-app` kapcsolói a Phase 01-ben ellenőrizve) | Phase 03 eleje |
| A generált `cacheComponents` / `partialPrefetching` beállítás hatása | Phase 02 eleje |
| A Vercel Hobby cron-korlátai, a Supabase Free mentési lehetőségei | Phase 13 |

## Blokkoló tényezők

- Docker Desktop motorja nem futott (`docker info` hiba) – a Phase 04-ig kell rendezni.
