# ADR-0010: Instrument + Listing azonosítási modell

- **Státusz:** Elfogadva
- **Dátum:** 2026-12-19
- **Kapcsolódó:** FR-SRCH-02…05, [05_DATABASE_DESIGN.md 5.4](../05_DATABASE_DESIGN.md#54-instruments-instrument_identifiers-listings-provider_symbols)

## Kontextus

Egy ticker nem egyedi: ugyanaz a szimbólum több tőzsdén más-más értékpapírt jelölhet, és ugyanaz az értékpapír több tőzsdén, több devizában is forog
(pl. SAP: XETR/EUR és NYSE/USD; CSPX: XLON/USD, de ugyanott GBP-jegyzés is létezhet). A felhasználó kifejezetten kéri, hogy a pénznemet ne a tickerből vezessük le.

## Döntés

- **`instruments`**: a gazdasági értékpapír (név, típus, ország, szektor, azonosítók: ISIN, CIK, LEI, FIGI).
- **`listings`**: egy tőzsdei jegyzés = (`exchange_mic`, `symbol`) + **`trading_currency`** (a forrás metaadatából).
- **`provider_symbols`**: szolgáltatónkénti szimbólum (pl. Alpha Vantage `SAP.DEX`) → listing.
- **`provider_exchange_codes`**: szolgáltatói tőzsdekód → MIC.
- Árfolyam, osztalék, portfólió-tranzakció és figyelőlista-elem a **listinghez** kapcsolódik; a kimutatások és az ETF-összetétel az **instrumentumhoz**.
- Alegység-deviza (GBX) a `currencies.parent_code`/`parent_factor` mezőkkel.
- A belső URL-azonosító az instrumentum UUID-ja; a jegyzés választható az oldalon.

## Következmények

- A keresés minden jegyzést külön találatként mutat.
- A kimutatás pénzneme (`reporting_currency`) és a kereskedési pénznem eltérhet → az ár-alapú mutatóknál devizaátváltás kell ([06_FINANCIAL_FORMULAS.md 0/6. pont](../06_FINANCIAL_FORMULAS.md)).

## Felülvizsgálat

Nincs tervezett felülvizsgálat.
