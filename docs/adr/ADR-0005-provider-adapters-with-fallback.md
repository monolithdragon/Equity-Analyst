# ADR-0005: Adatforrás-adapterek fallback-lánccal és megosztott kvótával

- **Státusz:** Elfogadva
- **Dátum:** 2026-12-19
- **Kapcsolódó:** FR-DATA-01…07, [04_SYSTEM_ARCHITECTURE.md 8–9. fejezet](../04_SYSTEM_ARCHITECTURE.md), [07_DATA_SOURCES.md](../07_DATA_SOURCES.md)

## Kontextus

Az ingyenes adatforrások lefedettsége részleges, a kereteik szűkek, a válaszformátumaik eltérőek, és bármikor változhatnak.
A Vercel serverless függvényei nem osztanak memóriát, így egy memóriában tartott rate limiter nem működne megbízhatóan.

## Döntés

1. Képességenként egy-egy **port** (interfész) az `application` rétegben: `InstrumentSearchProvider`, `MarketDataProvider`, `FinancialStatementsProvider`, `EtfDataProvider`, `CurrencyExchangeProvider`, `AiAnalysisProvider`.
2. Szolgáltatónként egy **adapter** az `infrastructure/providers/<név>/` mappában: HTTP-hívás → **Zod-validálás** → **normalizálás** a belső modellre → `ProviderResult` (provenance-szel).
3. A **provider registry** képességenként sorrendezett láncot tart, és a következő szolgáltatóra lép, ha: nincs kulcs, kimerült a kvóta, a piac nem támogatott, időtúllépés vagy hibás válasz történt. Részleges adatnál mezőnkénti pótlás, mezőnkénti provenance-szel.
4. **Kvóta a Postgresben** (`provider_quota_usage` + atomi `consume_provider_quota()`), így minden szerverpéldány ugyanazt a számlálót látja.
5. Minden próbálkozás bekerül a `data_update_logs` táblába.

## Következmények

- Új forrás bevezetése: új adapter és egy registry-bejegyzés; a domain és a UI változatlan.
- Minden adapterhez fixture-alapú teszt kell (formátumváltozás esetén a teszt jelez).
- A kvótafüggvény minden hívás előtt egy adatbázis-kérést jelent; a személyes forgalomnál ez elhanyagolható.

## Felülvizsgálat

Fizetős adatforrás bevezetésekor.
