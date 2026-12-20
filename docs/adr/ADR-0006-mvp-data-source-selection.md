# ADR-0006: MVP-adatforrások kiválasztása

- **Státusz:** Elfogadva (2026-12-19, a T-06-01 próbalekérései alapján, a felhasználó jóváhagyásával)
- **Dátum:** 2026-12-19 (javaslat: Phase 00; elfogadás: Phase 06)
- **Kapcsolódó:** [07_DATA_SOURCES.md](../07_DATA_SOURCES.md) (6.1–6.2: próbaeredmények, lefedettségi mátrix) · [ADR-0005](ADR-0005-provider-adapters-with-fallback.md)

## Kontextus

A felhasználó döntése: **globális** piaci cél, személyes használat, 0 Ft-os költségkeret, UCITS holdings esetén hivatalos kibocsátói fájl importja.
Ingyenes, globális, fundamentumokat is adó API nincs; a hivatalos bejelentés-alapú források (SEC, ESEF) a legmegbízhatóbbak.

A 2026-12-19-i próbák (saját ingyenes kulcsokkal) döntő tényei:

- Az **FMP** és a **Twelve Data** ingyenes kerete árfolyamot **csak USA-jegyzésre** ad (nem USA-ra HTTP 402 / „Grow plan”). A Twelve Data `symbol_search` viszont globálisan ad **MIC-kódot és pénznemet**.
- Az **Alpha Vantage** ad nem USA-árfolyamot (Xetra `SAP.DEX`, London `CSPX.LON`), napi 100 pontot, és hosszú **heti** idősort (SAP: 2005-től). **Budapestre és Tokióra nem ad árfolyamot.** Az `ETF_PROFILE` ingyenes. Korlát: 25 kérés/nap, ≤ 1 kérés/s.
- A **filings.xbrl.org**-on **nincs német és ír** bejelentés (DE = 0, IE = 0); a többi EU-piac lefedett (pl. HU: OTP).
- A **SEC EDGAR** a 20-F-et beadó külföldi cégeket (pl. SAP) is tartalmazza, `ifrs-full` taxonómiában, a beszámolási pénznemben.
- A **Frankfurter** `providers` paraméter nélkül több jegybank árfolyamát keveri → mindig `providers=ECB` kell.

## Döntés

| Képesség | Lánc (sorrendben) | Megjegyzés |
|---|---|---|
| Keresés | helyi DB → Twelve Data `symbol_search` (MIC + pénznem) + OpenFIGI (ISIN, FIGI) → FMP `search-symbol`/`search-name` → Alpha Vantage `SYMBOL_SEARCH` | A pénznem forrásmetaadatból jön (FR-SRCH-04) |
| Azonosítás | OpenFIGI → GLEIF (LEI) | A Bloomberg `exchCode` → MIC megfeleltetés seed-táblában |
| Árfolyam – USA | FMP → Twelve Data → Alpha Vantage | FMP: ~5 év napi előzmény |
| Árfolyam – nem USA | Alpha Vantage | Napi 100 pont + heti idősor a hosszú előzményhez; a kvóta miatt célzottan |
| Árfolyam – nincs ingyenes forrás (pl. XBUD, XTKS) | – | „Nincs adat – ingyenes forrásból nem elérhető”; **kézi záróár-bevitel** (D szint, forrás-URL és dátum kötelező) a Phase 11-ben (FR-PF-11) |
| Fundamentumok | SEC EDGAR (USA + 20-F-es külföldi cégek) → filings.xbrl.org (EU/EGT, éves; DE/IE nélkül) → FMP (csak USA) → Alpha Vantage | A, A, B, B minőségi szint |
| Osztalék | FMP (USA) → Alpha Vantage `DIVIDENDS` | |
| ETF – USA | Alpha Vantage `ETF_PROFILE` | Az FMP ETF-végpontjai nem ingyenesek |
| ETF – UCITS | kibocsátói fájlimport (C) + kézi metaadat (D) | |
| Deviza | Frankfurter (`providers=ECB`) → Frankfurter (`providers=MNB`) | ECB forrásmegjelöléssel |

**Kizárva:** Stooq (tisztázatlan feltételek), nem hivatalos Yahoo-végpontok, weboldal-scraping, EODHD (túl szűk ingyenes keret), Finnhub (nem indokolt: a fenti láncok nem igénylik).

## Következmények

- Három lefedettségi szint ([07_DATA_SOURCES.md 4.1](../07_DATA_SOURCES.md#41-lefedettségi-szintek-globális-döntés-megvalósítása)); a felület mindig jelzi a szintet és a hiányzó adatcsoportokat.
- A nem USA-jegyzések napi frissítése ~20 instrumentumra korlátozódik (Alpha Vantage 25/nap); az adapter ≥ 1 s szünetet tart a kérések között.
- Budapesti és tokiói jegyzésnél (és minden olyan piacnál, amelyre nincs ingyenes forrás) a portfólióértékelés kézi záróárra épül.
- **Későbbi lehetőség (post-MVP):** fizetős szolgáltató adapterként (pl. FMP vagy Twelve Data csomag) – ez a 0 Ft-os keretet felülírná, ezért külön felhasználói döntés kell hozzá.

## Felülvizsgálat

Negyedévente, illetve bármely szolgáltató feltételeinek vagy ingyenes keretének változásakor. Nyitott (ELLENŐRIZENDŐ): az FMP árazási oldala és ToS-a (HTTP 403), az Alpha Vantage ToS-a (PDF), a Twelve Data tárolási időkorlátja.
