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
