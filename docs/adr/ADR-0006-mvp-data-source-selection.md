# ADR-0006: MVP-adatforrások kiválasztása

- **Státusz:** Javasolt – a Phase 06 elején, próbalekérésekkel véglegesül
- **Dátum:** 2026-12-19
- **Kapcsolódó:** [07_DATA_SOURCES.md](../07_DATA_SOURCES.md)

## Kontextus

A felhasználó döntése: **globális** piaci cél, személyes használat, 0 Ft-os költségkeret, UCITS holdings esetén hivatalos kibocsátói fájl importja.
A 2026-12-19-i kutatás szerint ingyenes, globális, fundamentumokat is adó API nincs; a hivatalos bejelentés-alapú források (SEC, ESEF) a legmegbízhatóbbak.

## Döntés (javaslat)

| Képesség | Elsődleges | Tartalék |
|---|---|---|
| Fundamentumok – USA | SEC EDGAR (A) | FMP → Alpha Vantage (B) |
| Fundamentumok – EU (éves) | filings.xbrl.org (A) | FMP → Alpha Vantage (B) |
| Azonosítás | OpenFIGI | GLEIF |
| Keresés | helyi DB → FMP | Alpha Vantage |
| Árfolyam – USA | FMP | Twelve Data → Alpha Vantage |
| Árfolyam – nem USA | Alpha Vantage | FMP |
| ETF – USA | Alpha Vantage `ETF_PROFILE` | FMP |
| ETF – UCITS | kibocsátói fájlimport (C) + kézi metaadat (D) | – |
| Deviza | Frankfurter (ECB) | Frankfurter (MNB) |

**Kizárva:** Stooq (tisztázatlan feltételek), nem hivatalos Yahoo-végpontok, weboldal-scraping, EODHD (túl szűk ingyenes keret).

## Következmények

- Három lefedettségi szint ([07_DATA_SOURCES.md 4.1](../07_DATA_SOURCES.md#41-lefedettségi-szintek-globális-döntés-megvalósítása)); a felület mindig jelzi a szintet és a hiányzó adatcsoportokat.
- A nem USA-jegyzések napi frissítése ~20 instrumentumra korlátozódik (Alpha Vantage 25/nap).

## Felülvizsgálat

**Kötelező a Phase 06 elején:** a 07-es dokumentum 6. fejezetének ellenőrzési protokollja alapján frissíteni kell ezt az ADR-t (státusz → Elfogadva).
Ezután negyedévente, illetve bármely szolgáltató feltételeinek változásakor.
