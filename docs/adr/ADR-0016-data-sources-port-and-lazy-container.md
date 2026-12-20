# ADR-0016: A szolgáltatói láncok egy `DataSources` porton át érhetők el; a kompozíciós gyökér lusta

- **Státusz:** Elfogadva
- **Dátum:** 2026-12-20
- **Döntéshozó:** fejlesztő (Phase 06, T-06-12)
- **Kapcsolódó:** [ADR-0005](ADR-0005-provider-adapters-with-fallback.md) · [ADR-0006](ADR-0006-mvp-data-source-selection.md) · [04_SYSTEM_ARCHITECTURE.md](../04_SYSTEM_ARCHITECTURE.md) 2. és 8. fejezet

## Kontextus

A fallback-lánc futtatója (`runChain`, T-06-04) az infrastruktúrában van, mert kvótát és naplót ír. A use case-ek
viszont az application rétegben vannak, és nem importálhatnak infrastruktúrát (ESLint-rétegszabály).

A láncok lépései jegyzésenként más-más paramétert kapnak: szolgáltatónként saját szimbólumot (`SAP.DEX`, `SAP:XETR`),
kimutatásnál pedig CIK-et, LEI-t vagy szimbólumot. A port szintű `MarketDataProvider` viszont egyetlen szolgáltatói
szimbólumot vár.

A tőzsdekód-megfeleltetés (`provider_exchange_codes`) az adatbázisban van, így az adapterek felépítése aszinkron.

## Döntés

1. **`DataSources` port** (`src/application/ports/data-sources.ts`): képességenként egy metódus (keresés, ár, idősor,
   osztalék, kimutatás, deviza, CIK, LEI, szimbólum-származtatás). A bemenet a tárolt jegyzés kontextusa
   (`ListingContext`: szolgáltatónkénti szimbólumokkal) vagy az instrumentum (`InstrumentContext`: azonosítókkal).
2. **Megvalósítás** (`src/infrastructure/providers/data-sources.ts`): az ADR-0006 láncai egy helyen. Minden lépés egy
   előre paraméterezett „feladat”. Egy szolgáltató szimbólum vagy azonosító nélkül kimarad (`UNSUPPORTED`). Kvótaköltség:
   FMP-kimutatás 3 × időszaktípus, AV-kimutatás 3, ESEF 1 + a jelentések száma, FMP-keresés 2.
3. **A szolgáltatói szimbólumok** a jegyzés tőzsdéjéből és tickeréből származnak (`deriveProviderSymbols`), nem a
   keresési találatból: összefésült keresésnél egy jelölt más szolgáltatótól jöhet, mint a találat elsődleges forrása.
4. **Lusta, egyszeri kompozíciós gyökér** (`getContainer()`): az első hívás betölti a tőzsdekódokat, és felépíti az
   adaptereket, a láncokat és a use case-eket. Hibánál a következő hívás újrapróbálja. A gyorsítótár a folyamat
   élettartamáig él: a tőzsdekód csak migrációval változik, ami újratelepítéssel jár.

## Megfontolt alternatívák

| Alternatíva | Előny | Hátrány | Miért nem? |
|---|---|---|---|
| A use case-ek maguk hívják a `runChain`-t | Kevesebb réteg | Az application függne az infrastruktúrától | Rétegszabály-sértés |
| „Láncolt” adapter a meglévő portokon (`MarketDataProvider`) | Nincs új port | A port egy szimbólumot vár, a lánc szolgáltatónként mást | A paraméterezés nem fér bele |
| A tőzsdekódok kódba égetve (nem DB) | Szinkron felépítés | Két igazságforrás (ADR-0014 a migrációba tette) | Eltérési kockázat |

## Következmények

- Pozitív: a use case-ek hamis `DataSources`-szal tesztelhetők; a láncok sorrendje egy fájlban, saját tesztekkel.
- Negatív: a `DataSources` széles interfész. Új képességnél (pl. ETF-profil, Phase 09) bővíteni kell.
- Teendő: a fixture mód (T-06-14) a `DataSources` szintjén vagy az adapterek `fetchJson`-jánál cserélhető.
