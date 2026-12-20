# ADR-0019: Részvényfelosztás-igazítás – Alpha Vantage SPLITS + részvényszám-alapú ellenőrzés (X-16)

- **Státusz:** Elfogadva
- **Dátum:** 2026-12-20
- **Döntéshozó:** felhasználó („igazítsd ki az EPS-t a felosztásokhoz”) és fejlesztő (T-07-14)
- **Kapcsolódó:** [ADR-0006](ADR-0006-mvp-data-source-selection.md) · [06_FINANCIAL_FORMULAS.md](../06_FINANCIAL_FORMULAS.md) X-16 · [05_DATABASE_DESIGN.md](../05_DATABASE_DESIGN.md) M02d

## Kontextus

A SEC companyfacts minden időszakból a legkésőbbi bejelentés értékét adja. A felosztás előtti éveket egy későbbi
bejelentés csak akkor közli újra (igazítva), ha az a bejelentés még tartalmazza őket. Az AAPL FY 2017-es hígított EPS-e
így 9,21 (a 2020-as 4:1 felosztás előtti érték), a FY 2018-as már 2,98 (igazított). Az EPS-növekedés (S-09) ezért
−68%-ot mutatna. Az időszak `filed_at` mezője nem segít: az az időszak bármely sorának legkésőbbi bejelentése
(AAPL FY 2017: 2020-10-30, a felosztás utáni nap), nem az EPS-é.

## Döntés

1. **Forrás:** az Alpha Vantage `SPLITS` függvénye (ingyenes kulccsal élőben ellenőrizve 2026-12-20-án: AAPL 4 esemény).
   A lánc egylépéses (`DataSources.splits`). Az FMP `stable/splits` ingyenes elérése nem volt ellenőrizhető
   (a dokumentációs oldal 403), ezért nincs a láncban.
2. **Tárolás:** `stock_splits` (az események, a nyers szorzóval) és új `stock_split_checks` tábla (M02d) a lekérés tényével,
   hogy a felosztás nélküli cégnél se kérjük le minden frissítéskor (TTL: 30 nap; az AV napi kerete 25 kérés).
3. **Értelmezés a domainben (X-16, `domain/financials/split-adjustment.ts`):**
   - csak a valódi felosztásnak látszó arány számít (≥ 25%-os változás, két ≤ 20 egész hányadosa) – az AV a leválás miatti
     árigazítást is „split”-ként adja (IBM 2021: 1,046);
   - időszakonként és felosztásonként eldöntjük, hogy a forrás értéke már igazított-e: az időszak részvényszáma
     (hígított súlyozott → alap súlyozott → forgalomban lévő) a szorzóval vagy anélkül van-e közelebb (log-távolság)
     az első, a felosztás után végződő időszakéhoz; ha ilyen nincs, a forrás nem igazíthatott → igazítunk;
   - ha ellenőrizni kellene, de nincs részvényszám → `MISSING_INPUT` (a cella „—” az okkal, nem félrevezető érték).
4. **Soronkénti csoportok (kiegészítés, T-07-07):** az EPS és a súlyozott részvényszám a súlyozott idősor, a forgalomban
   lévő részvényszám a saját idősora alapján dől el – egy időszakon belül a kettő más bejelentésből származhat
   (AAPL FY 2018: a súlyozott már igazított, a forgalomban lévő 4 754 986 000 még nem).
5. **Árfolyam-idősor (kiegészítés, T-07-11):** `splitAdjustedPrices` – a felosztás előtti pontok ÷ szorzó, de csak ha a
   sorban a felosztás napján a szorzónak megfelelő ugrás látszik (a már igazított forrást nem igazítja kétszer). Ha a
   felosztástörténet még nincs lekérve, a grafikon figyelmeztet.
6. **Alkalmazás:** a `GetStockAnalysis` minden időszak-betöltésnél igazít (EPS ÷ szorzó; súlyozott és forgalomban lévő
   részvényszám × szorzó), mielőtt bármi számolna. Az igazított cella `derived`, X-16 képlettel, az eredeti értékkel és a
   szorzóval a bemenetek között, `SPLIT_ADJUSTED` figyelmeztetéssel.

## Megfontolt alternatívák

| Alternatíva | Előny | Hátrány | Miért nem? |
|---|---|---|---|
| A `filed_at` alapján igazítani | Nincs új forrás | Az időszak szintű dátum nem az EPS-é (AAPL FY 2017 hibás lenne) | Megbízhatatlan |
| A SEC bejelentései közti arányugrásból kikövetkeztetni | Kulcs és kvóta nélkül | Heurisztika; soronkénti bejelentés-előzmény kellene | Törékeny |
| FMP `stable/splits` | 250 kérés/nap | Az ingyenes elérés nem ellenőrzött | Később második lépésként felvehető |
| Mindig igazítani a felosztás előtti időszakot | Egyszerű | A már igazított évek (AAPL FY 2018–2019) kétszer igazítódnának | Hibás |

## Következmények

- Pozitív: az EPS és a részvényszám az időszakok között összevethető; a növekedés, a P/E és a TTM is az igazított értékből
  számol; minden igazítás visszakövethető.
- Negatív: egy AV-kérés instrumentumonként 30 naponta; nem USA-jegyzésnél az AV `SPLITS` lefedettsége nem ismert.
- Nem igazított (ELLENŐRIZENDŐ): az osztalék részvényenként (az AV szerint nem igazított, de a TTM 12 hónapos ablaka
  ritkán ér felosztást), az 52 hetes sáv (egy éven belüli felosztásnál), az aggregátor-kimutatások (FMP, AV), ha egyszer
  elsődleges forrásként szerepelnek.
