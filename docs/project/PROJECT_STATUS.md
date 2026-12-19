# Projektállapot

| Mező | Érték |
|---|---|
| Utolsó frissítés | 2026-12-19 |
| Aktuális fázis | **Phase 00 – Project Planning: DONE** (konzisztencia-ellenőrzés PASS, 2026-12-19) |
| Következő fázis | Phase 01 – Environment Setup (READY; a felhasználó utasítására indul) |
| Verzió | 0.0.0 (nincs kód) |

## Fázisok állapota

| Fázis | Név | Státusz |
|---|---|---|
| 00 | Project Planning | DONE |
| 01 | Environment Setup | READY |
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

## Rögzített döntések

Személyes használat · globális piacok lefedettségi szintekkel · UCITS holdings: hivatalos fájlimport · magyar felület és dokumentáció, angol kód ·
alapdeviza HUF (feltételezés) · 0 Ft költségkeret · TypeScript 6.0.3 · Decimal.js · moduláris monolit.

## Nyitott pontok (fázishoz rendelve)

| Pont | Hol dől el |
|---|---|
| Az elsődleges és tartalék adatszolgáltatók végleges kiválasztása (FMP, Finnhub ELLENŐRIZENDŐ) | Phase 06, T-06-01 |
| AI-szolgáltató (Gemini / Groq feltételei) | Phase 10, T-10-01 |
| CSV/XLSX-feldolgozó könyvtár | Phase 09, T-09-04 |
| A `create-next-app` és a `shadcn` CLI kapcsolói | Phase 01 / 03 eleje |
| A Vercel Hobby cron-korlátai, a Supabase Free mentési lehetőségei | Phase 13 |

## Blokkoló tényezők

Nincs.
