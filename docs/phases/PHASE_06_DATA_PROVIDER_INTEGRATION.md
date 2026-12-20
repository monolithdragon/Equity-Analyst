# PHASE 06 – Data Provider Integration (adatforrások, keresés, cache, kvóta, fallback)

| Mező | Érték |
|---|---|
| Fázis | 06 |
| Státusz | DONE (2026-12-20, commit `fca70d6`) |
| Becsült idő | 20–30 óra |
| Dokumentum állapota | **MEGVALÓSÍTVA** – a tényleges eltérések a 18. fejezetben, az élő próba eredménye a [07_DATA_SOURCES.md 6.3](../07_DATA_SOURCES.md) fejezetében |
| Backlog | T-06-01 … T-06-16 |
| Kapcsolódó | [07_DATA_SOURCES.md](../07_DATA_SOURCES.md) · [ADR-0005](../adr/ADR-0005-provider-adapters-with-fallback.md) · [ADR-0006](../adr/ADR-0006-mvp-data-source-selection.md) |

## 1. Fázis célja

Automatikus adatlekérés: instrumentumkeresés (több tőzsde, pénznem a forrásból), árfolyam és előzmény, pénzügyi kimutatások (USA: SEC, EU: ESEF),
osztalék, devizaárfolyam. Minden külső válasz validálva és normalizálva, provenance-szel tárolva, megosztott kvótával, cache-sel és fallback-lánccal.

## 2. Mit fogunk elkészíteni?

- T-06-01: szolgáltató-ellenőrzés (kulcsok, ToS, próbakészlet, lefedettségi mátrix) → a [07_DATA_SOURCES.md](../07_DATA_SOURCES.md) és az [ADR-0006](../adr/ADR-0006-mvp-data-source-selection.md) frissítése.
- M02 migráció (`market_data`) + seed (tőzsdék MIC-kel, szolgáltatók, tőzsdekód-megfeleltetések).
- `consume_provider_quota()` + integrációs teszt.
- `ProviderResult`, provider registry fallback-lánccal, `data_update_logs` naplózás.
- Adapterek: Frankfurter, OpenFIGI, SEC EDGAR, filings.xbrl.org, Alpha Vantage, FMP (opcionálisan Twelve Data), mindegyik Zod-sémával, normalizálóval és fixture-tesztekkel.
- Repository-k: instrument, listing, market-data, statements, fx, update-log.
- Use case-ek: `SearchInstruments`, `AddInstrument`, `RefreshInstrumentData`, `GetFxRate`.
- `/api/instruments/search` Route Handler + globális kereső (Command párbeszédablak, `Ctrl+K`, TanStack Query, debounce).
- „Hozzáadás” folyamat: jegyzés kiválasztása → automatikus lekérés → átirányítás az instrumentum oldalára (a Phase 07-ig egy egyszerű összefoglaló nézet).
- Fixture mód (`DATA_PROVIDER_MODE=fixture`) MOCK-jelöléssel.
- Beállítások → „Adatforrások” kártya: állapot, napi kvóta, utolsó hiba.

## 3. Miért van szükség erre?

A felhasználói alapigény, hogy a ticker megadása után az adatok **maguktól** megérkezzenek. A szűk ingyenes keretek miatt a cache és a kvótakezelés
nélkül az alkalmazás egy-két nap alatt használhatatlanná válna. A normalizálás garantálja, hogy egy szolgáltató cseréje nem érinti a képleteket.

## 4. Előfeltételek

- A Phase 05 DONE.
- Az API-kulcsok és a `SEC_USER_AGENT` a `.env.local`-ban (te töltöd ki).
- A helyi Supabase fut.

## 5. Szükséges programok és eszközök

| Csomag | Verzió | Megjegyzés |
|---|---|---|
| `@tanstack/react-query` | 5.108.9 | Kliensoldali keresési cache |
| További csomag nem tervezett | – | A HTTP a beépített `fetch`-csel (Phase 04 `fetchJson`) működik |

## 6. Új fogalmak magyarázata

| Fogalom | Magyarázat |
|---|---|
| **Adapter** | Egy szolgáltató API-jának „fordítója” a belső modellre |
| **Normalizálás** | Eltérő formátumok egységesítése (mezőnevek, előjelek, mértékegységek, dátumok) |
| **Fallback-lánc** | Sorrendezett szolgáltatólista: ha az első nem ad adatot, a második jön |
| **TTL** | Time To Live – ennyi ideig tekintjük frissnek a tárolt adatot |
| **Debounce** | A keresés csak akkor indul, ha a gépelés 300 ms-ig szünetel (kevesebb kérés) |
| **Fixture** | Rögzített API-válasz fájlban; internet és kvóta nélküli teszteléshez |
| **XBRL** | Géppel olvasható pénzügyi jelentésformátum (a SEC és az ESEF használja) |
| **Upsert** | Beszúrás vagy frissítés egy lépésben (ha a sor már létezik) |

## 7. A létrehozandó fájlok listája

| Terület | Fájlok (minta) |
|---|---|
| Migráció | `supabase/migrations/<ts>_market_data.sql`, `supabase/seed.sql` (bővítés), `supabase/tests/quota.test.sql` |
| Infrastruktúra | `src/infrastructure/quota/provider-quota.ts`, `src/infrastructure/providers/registry.ts`, `src/infrastructure/providers/<név>/{client.ts,schemas.ts,normalize.ts,adapter.ts,adapter.test.ts,__fixtures__/*.json}` szolgáltatónként |
| Repository-k | `src/infrastructure/db/repositories/{instrument,listing,market-data,statement,fx,update-log}-repository.ts` |
| Application | `src/application/use-cases/{search-instruments,add-instrument,refresh-instrument-data,get-fx-rate}.ts` + tesztek |
| API | `src/app/api/instruments/search/route.ts`, `src/app/api/instruments/[instrumentId]/refresh/route.ts` |
| UI | `src/components/providers/query-provider.tsx`, `src/features/search/{command-search.tsx,search-result-item.tsx,use-instrument-search.ts}`, `src/features/settings/provider-status-card.tsx` |
| Szerver | `src/server/container.ts` (bővítés), `src/server/actions/add-instrument.ts` |

## 8. A fájlok és mappák pontos helye

Lásd a [04_SYSTEM_ARCHITECTURE.md 3. fejezetét](../04_SYSTEM_ARCHITECTURE.md#3-mappastruktúra-célállapot). Egy szolgáltató minden fájlja a saját mappájában van (pl. `src/infrastructure/providers/sec-edgar/`).

## 9. Részletes, lépésenkénti útmutató

1. **T-06-01 Ellenőrzés:** a [07_DATA_SOURCES.md 6. fejezet](../07_DATA_SOURCES.md#6-ellenőrzési-protokoll-a-phase-06-elején) protokollja. A próbalekéréseket egy ideiglenes szkript végzi a scratch mappában (nem a projektben). Az eredményt a felhasználóval egyeztetjük, majd frissítjük az ADR-0006-ot.
2. **T-06-02 M02:** a [05_DATABASE_DESIGN.md 5. fejezet](../05_DATABASE_DESIGN.md#5-referencia--és-piaci-adattáblák-megosztott-csak-szerver-írja) táblái + RLS; `npx supabase db reset`; típusgenerálás.
3. **T-06-03 Kvóta:** `consume_provider_quota()` + pgTAP-teszt (limitig enged, utána elutasít).
4. **T-06-04 Registry:** képességenkénti lánc, kihagyási okok (nincs kulcs / kvóta / nem támogatott piac / hiba), mezőnkénti pótlás, napló.
5. **T-06-05 … T-06-10 Adapterek** ebben a sorrendben (a legegyszerűbbtől): Frankfurter → OpenFIGI → SEC EDGAR → filings.xbrl.org → Alpha Vantage → FMP. Adapterenként: (a) valódi válasz mentése fixture-ként (kulcsok és személyes adatok nélkül!), (b) Zod-séma, (c) normalizáló + tesztek, (d) adapter + hibaesetek tesztje.
6. **T-06-11 Repository-k:** upsert provenance-szel; numeric oszlopok `::text`-ként olvasva.
7. **T-06-12 Use case-ek:** `RefreshInstrumentData` képességenként a TTL alapján dönt („friss → kihagyás”); a részhibák nem állítják meg a teljes frissítést (`partial`).
8. **T-06-13 Keresés:** Route Handler (Zod: `q` 1–64 karakter), `QueryProvider`, `CommandSearch` (`Ctrl+K`), találatonként név, ticker, MIC + tőzsdenév, pénznem, típus, ISIN.
9. **T-06-14 Fixture mód:** a registry a `__fixtures__` válaszait adja; a felületen „MOCK” jelvény jelenik meg.
10. **T-06-15 Adatforrás-állapot** a beállítások oldalon.
11. **T-06-16 Dokumentáció, tesztek, commit.**

## 10. Minden szükséges terminálparancs

```powershell
npm install --save-exact @tanstack/react-query@5.108.9
npx supabase migration new market_data
npx supabase db reset
npx supabase gen types typescript --local | Out-File -Encoding utf8 src\infrastructure\db\database.types.ts
npx supabase test db
npm run verify
npm run test:e2e
# Fixture móddal futtatás (PowerShell):
$env:DATA_PROVIDER_MODE = 'fixture'; npm run dev
Remove-Item Env:\DATA_PROVIDER_MODE
git add .
git commit -m "feat: data provider adapters, search, quota and refresh pipeline"
```

## 11. A terminálparancsok részletes magyarázata

| Parancs | Magyarázat |
|---|---|
| `$env:DATA_PROVIDER_MODE = 'fixture'` | Csak az adott PowerShell-ablakban állít be környezeti változót (CMD: `set DATA_PROVIDER_MODE=fixture`; Bash: `DATA_PROVIDER_MODE=fixture npm run dev`) |
| `Remove-Item Env:\DATA_PROVIDER_MODE` | Visszaállítja (törli) az ideiglenes változót |
| `npx supabase test db` | A kvóta- és RLS-tesztek futtatása |

## 12. A szükséges kód

### 12.1. Adapter-felépítés (minta: Frankfurter)

```ts
// src/infrastructure/providers/frankfurter/schemas.ts – a pontos válaszformát a T-06-01 rögzíti
import { z } from 'zod';
export const FrankfurterRateSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  base: z.string().length(3),
  quote: z.string().length(3),
  rate: z.union([z.number(), z.string()]),
});
```

```ts
// src/infrastructure/providers/frankfurter/adapter.ts – vázlat
import 'server-only';
export function createFrankfurterProvider(deps: { fetchJson: FetchJson; clock: Clock }): CurrencyExchangeProvider {
  return {
    id: 'frankfurter',
    async getRates(base, quotes, date) {
      // 1) hívás → 2) Zod-validálás → 3) normalizálás: a rate-et SZÖVEGKÉNT adjuk tovább (Decimal a domainben)
      // 4) provenance: { providerId: 'frankfurter', fetchedAt: clock.nowIso(), asOf: date, delay: 'periodic', quality: 'A' }
    },
  };
}
```

> **Szám → szöveg figyelmeztetés:** ha egy API a számot JSON-számként adja (pl. `0.0020`), a `JSON.parse` már `number`-ré alakította. Ahol a pontosság számít,
> a normalizáló a számot a **legrövidebb pontos decimális alakra** alakítja (`String(value)`), és ezt dokumentálja. Ez a forrás saját pontosságán belül nem okoz veszteséget.

### 12.2. Registry – vázlat

```ts
// src/infrastructure/providers/registry.ts
export interface ChainStep<P> { provider: P; isEnabled(): boolean; supports(ref: ProviderListingRef): boolean; quotaCost: number }

export async function runChain<P, T>(
  steps: ChainStep<P>[],
  call: (provider: P) => Promise<ProviderResult<T>>,
  log: (entry: UpdateLogEntry) => Promise<void>,
): Promise<ProviderResult<T>> {
  // sorban: kihagyás (nincs kulcs / nem támogatott / kvóta) → hívás → siker: return; hiba: napló + következő
  // a végén: az utolsó hiba (vagy NOT_FOUND)
}
```

### 12.3. Kereső Route Handler – vázlat

```ts
// src/app/api/instruments/search/route.ts
import { z } from 'zod';
const QuerySchema = z.object({ q: z.string().trim().min(1).max(64) });
export async function GET(request: Request) {
  // 1) munkamenet ellenőrzése (401, ha nincs) 2) Zod 3) container.searchInstruments.execute(q) 4) JSON (decimálisok szövegként)
}
```

## 13. A kód részletes, kezdőknek szóló magyarázata

- Minden adapter **ugyanazt a négy lépést** követi: lekér, validál, normalizál, provenance-t csatol. A Zod-séma a „biztonsági kapu”: ha a szolgáltató megváltoztatja a formátumot, a séma hibát jelez ahelyett, hogy hibás szám kerülne az adatbázisba.
- A **registry** sorban próbálkozik. A szűkös kvótájú szolgáltatót (Alpha Vantage, napi 25) csak akkor hívja, ha a jobb keretű nem ad adatot.
- A **kvóta** az adatbázisban él, mert a Vercel több példányban futtathatja a kódot, és a memóriájuk nem közös.
- A **TTL** miatt egy friss adatra nem megy ki új kérés. A „Frissítés” gomb a TTL-t figyelmen kívül hagyja, de a kvótát nem.

## 14. A komponensek közötti kapcsolat

```text
CommandSearch (Client, TanStack Query) → /api/instruments/search → SearchInstruments → [DB helyi találatok] → registry → adapterek
AddInstrument (Server Action) → RefreshInstrumentData → registry (képességenként) → repository-k (upsert + provenance) → data_update_logs
consume_provider_quota() ← registry minden hívás előtt
```

## 15. A hibakezelés

| Helyzet | Viselkedés |
|---|---|
| Kvóta kimerült | `QUOTA_EXHAUSTED` → következő szolgáltató; ha nincs több: az utolsó tárolt adat a dátumával + `StaleDataBanner` |
| Minden forrás hibás | `ErrorState` az érintett kártyán; a többi kártya működik |
| Érvénytelen válasz | `INVALID_RESPONSE`, naplózás (rövidített válaszminta, kulcs nélkül) |
| Keresés túl rövid/hosszú | 400 + magyar üzenet |
| Nincs bejelentkezve | 401 |

## 16. Tesztelési útmutató

| # | Teszt | Elvárt |
|---|---|---|
| 1 | Normalizálók fixture-ökkel (adapterenként) | PASS; előjel-konvenció, `null` a hiányzó mezőkre |
| 2 | Adapter-hibaesetek: 429, időtúllépés, rossz JSON, Alpha Vantage „Note” | megfelelő `ProviderError` |
| 3 | Fallback: az elsődleges hibája után a tartalék adata mentődik, a provenance a tartalékot mutatja | PASS |
| 4 | Kvóta (pgTAP és párhuzamos hívás) | a limit nem lépődik túl |
| 5 | TTL: friss adatnál nincs külső hívás | PASS |
| 6 | E2E (fixture mód): keresés „SAP” → több tőzsdei találat pénznemmel → hozzáadás → instrumentumoldal | PASS |
| 7 | Kézi (élő): a próbakészlet 8 instrumentuma | a lefedettségi mátrix szerint |

## 17. A várt eredmény

Egy tickerre vagy névre a kereső több tőzsdei találatot ad, a saját pénznemükkel. A kiválasztás után az adatok automatikusan
letöltődnek és eltárolódnak, provenance-szel. A beállítások oldalon látszik a szolgáltatók állapota és a kvóták.

## 18. Gyakori hibák és megoldásuk

| Hiba | Megoldás |
|---|---|
| SEC: 403 Forbidden | Hiányzik vagy hibás a `SEC_USER_AGENT` |
| Alpha Vantage: 200-as válasz „Note” szöveggel | Kvótaüzenet → `RATE_LIMITED`; másnap újra |
| A pénznem üres a találatban | Az adott forrás nem adja → a registry a következő forrásból pótolja; ha egyik sem, a találat „pénznem ismeretlen” jelölést kap, és **nem** adható hozzá a portfólióhoz |
| Fixture-ben kulcs maradt | A mentés előtt ellenőrizd: `Select-String -Path src\infrastructure\providers\*\__fixtures__\* -Pattern 'apikey|token'` |
| A `db:types` után a `database.types.ts` formázatlan | Várt: a Supabase CLI így generálja, a fájl szándékosan ki van zárva a Prettierből és az ESLintből (`.prettierignore`, `eslint.config.mjs`) – ne formázd kézzel |

**Végrehajtási eltérések (2026-12-19, tény):**

| # | Terv | Tényleges | Ok |
|---|---|---|---|
| 1 | T-06-01: a VWCE/IWDA árfolyamát is próbáljuk | NOT RUN | Az Alpha Vantage napi 25-ös keretének kímélése (az első futás 6 kérése a túl sűrű hívás miatt elveszett) |
| 2 | T-06-02: tőzsdék és szolgáltatók a `seed.sql`-ben (7. és 9. fejezet) | Az M02 migrációban | ADR-0014 (a seed élesben nem fut le) |
| 3 | M02 tartalmazza a `consume_provider_quota()`-t (05_DATABASE_DESIGN.md 9.) | Külön migráció a T-06-03-ban | A lefuttatott migráció nem szerkeszthető; a függvény a saját tesztjével együtt véglegesül |
| 4 | Tőzsdelista (05_DATABASE_DESIGN.md 9.) | 27 tőzsde: +ARCX, XASE, BATS (USA ETF-ek), XFRA, XBRU, XLIS, XMAD, XWAR, XPRA, XOSL; Dublin nélkül | A próbakészlet (SPY: ARCX) és a T-06-01-ben látott jegyzések; a dublini MIC nem volt egyértelmű |
| 5 | `exchanges.operating_mic` kötelező (implicit) | NULL is lehet | Csak a biztosan ismert üzemeltetői MIC-et rögzítjük |
| 6 | `instrument_identifiers`: egyedi (`id_type`, `value`) | Ez az elsődleges kulcs + formátum-CHECK (ISIN, CIK 10 jegy, LEI, FIGI) | Nincs szükség külön `id` oszlopra |
| 7 | `dividends` oszlopai | + `declaration_date` | Az FMP és az Alpha Vantage is adja |
| 8 | `historical_prices` külön index (`listing_id`, `price_date desc`) | Nincs külön index | A PK (`listing_id`, `interval`, `price_date`) kiszolgálja a lekérdezést |
| 9 | – | `listings`: legfeljebb egy elsődleges jegyzés instrumentumonként; egyedi FIGI | Adatintegritás |
| 10 | T-06-03: a kvótafüggvény túllépéskor kivételt dob, `security definer` (05_DATABASE_DESIGN.md 8.) | `false`-t ad (alblokk-visszagördítéssel), `security invoker`, csak a `service_role` hívhatja | Egyszerűbb hívó oldal; nem kell emelt jog |
| 11 | Napi ablak: `date_trunc('day', now() at time zone 'utc')` | `date_trunc('day', now(), 'UTC')` | A tervezett forma nem UTC-s munkamenetben eltolt napkezdetet ad (ellenőrizve) |
| 12 | 16. fejezet, 4. teszt: „pgTAP és párhuzamos hívás” | pgTAP (24 állítás) + párhuzamos hívás kézi szkripttel (30 egyidejű `psql`-kapcsolat) | A pgTAP egy munkamenetben fut, párhuzamosságot nem tud mérni |
| 13 | 12.2: `ChainStep { isEnabled(), supports(ref) }`, `runChain(steps, call, log)` | `ChainStep { isConfigured, supports?, quotaCost? }` (értékek, nem függvények); `runChain(request, { quota, log })` + `supplement` a mezőnkénti pótláshoz; `ChainResult` `attempts` listával | A hívó lépésenként úgyis ismeri a tárgyat; így a lánc tiszta és fake-kel tesztelhető |
| 14 | A naplózó repository a T-06-11-ben | `update-log-repository.ts` már a T-06-04-ben | A registry „+ napló” elfogadási kritériuma igényli |
| 15 | – | `provider-catalog.ts`: zárt `KnownProviderId` és `ProviderCapability`; a teszt az M02 SQL-jével veti össze | A napló CHECK-megszorításával egyező értékek fordítási időben |
| 16 | 12.1: `createFrankfurterProvider({ fetchJson, clock })`, `FrankfurterRateSchema` `quote`-tal | `createFrankfurterProvider({ source: 'ECB' \| 'MNB', clock, fetchJson?, baseUrl? })`; a lánc két lépése (ECB → MNB) ugyanazzal a `frankfurter` azonosítóval, közös kvótával | A forrás (jegybank) kötelező paraméter (T-06-01); a tartalék ugyanannak az API-nak a másik forrása |
| 17 | – | Közös segédek: `providers/shared/decimal-input.ts` (JSON-szám → pontos decimális szöveg, az exponenst is kiírja; `"None"` → `null`) és `providers/shared/provider-errors.ts` (`fetchJson`-hiba → `ProviderError`) | A `String(1e-7)` = `"1e-7"`, amit a `dec()` elutasítana; minden adapter ugyanígy képezi le a hibákat |
| 18 | – | A Frankfurter-válasz jövőbeli dátuma `INVALID_RESPONSE` | A `providers` nélküli, kevert válasz jele volt (T-06-01) |
| 19 | `InstrumentCandidate` (Phase 04-es vázlat) | + `figi`, `shareClassFigi` | A részvényosztály-FIGI fogja össze egy instrumentum jegyzéseit a tőzsdék között; a jegyzés-FIGI a `listings.figi`-be kerül |
| 20 | – | `src/domain/shared/isin.ts` (`isValidIsin`, Luhn-ellenőrzés) | Az ISIN-keresés csak valódi ISIN-re induljon (egy 12 karakteres szó ne menjen a `mapping` végpontra) |
| 21 | A tőzsdekód-betöltő a T-06-11-ben | `db/repositories/exchange-code-repository.ts` (`loadExchangeCodeMaps`) már a T-06-06-ban | Az OpenFIGI-adapter igényli; a többi repository a T-06-11-ben készül |
| 22 | – | Az OpenFIGI csak az első találati oldalt (≤ 100) kéri, és csak a kezelt típusú (`Common Stock`, `ADR`, `GDR`, `REIT`, `ETP`), MIC-re leképezhető sorokat tartja meg | A keresés zajmentes; az összevont kódoknak (`US`, `GR`) nincs MIC-jük |
| 23 | `NormalizedStatementPeriod` (Phase 04-es vázlat) | + `filedAt`, `isRestated`, `lineSources` (sor → forráscímke) | A DB `filed_at` / `is_restated` oszlopai és az NFR-02 visszakövethetőség. **Nyitott (T-06-11):** a `lineSources` tárolási helye – a DB-ben jelenleg csak egy `source_ref` van időszakonként |
| 24 | – | Új port: `CompanyIdentifierProvider` (ticker → CIK); megvalósítás: `createSecTickerDirectory` | Az USA-részvény hozzáadásakor (T-06-12) a SEC-kimutatásokhoz CIK kell |
| 25 | – | A SEC-normalizáló nem számol: nincs `ebitda`, `free_cash_flow_reported`, Q4- és negyedéves cash-flow-származtatás, `change_in_working_capital` | A pénzügyi számítás csak a domainben lehet; a `IncreaseDecreaseInOperatingCapital` előjele félreérthető |
| 26 | – | A SEC-fixture-ök szűrtek: csak a megfeleltetett címkék (AAPL: 2024 óta beadott bejelentések), az értékek változatlanok | A teljes AAPL-válasz 3,9 MB; így 197 KB |
| 27 | Az adapter 5 kérés/s-re korlátoz (07_DATA_SOURCES.md 3.2) | Nincs külön szálfékező; a `data_providers.per_minute_limit = 300` kvóta korlátoz | Egy kimutatás-lekérés = 1 kérés; a percenkénti kvóta a 10/s alatt tart |
| 28 | `sec-edgar/tag-mapping.ts` | Közös: `providers/shared/xbrl-line-mapping.ts` (+ `OUTFLOW_LINES`) és `providers/shared/fiscal-calendar.ts` | Az `ifrs-full` címkék a SEC-ben és az ESEF-ben azonosak; egy megfeleltetés, egy szabály |
| 29 | A normalizáló „igazítja az előjelet” (05_DATABASE_DESIGN.md 1.5) | A kiáramlás-sorokra abszolút érték (SEC és ESEF) | A kibocsátók eltérően tagolnak (OTP: adó negatív, osztalék pozitív). Ismert korlát: egy valódi nettó visszatérítés is kiáramlásként látszik |
| 30 | – | ESEF: egy lekérés legfeljebb 4 jelentést tölt le (30 s időkorláttal), csak annyit, amennyi a kért évszámhoz kell; ugyanazon a jelentésen belüli ellentmondó érték → `null` | Egy jelentés 10–22 MB; nem kerülhet be bizonytalan szám |
| 31 | – | **T-06-12-höz:** a filings.xbrl.org lánclépés `quotaCost`-ja = 1 + a letöltött jelentések száma (legfeljebb 5) | Egy `getStatements` több HTTP-kérés |
| 32 | `EtfProfile.name: string` | `string \| null` | Az Alpha Vantage `ETF_PROFILE` nem ad nevet; a Phase 09 véglegesíti |
| 33 | Adapterenként egy port | Az Alpha Vantage egy objektum négy porttal (`createAlphaVantageProvider`), közös kérésfékezővel | A ≤ 1 kérés/s korlát példányszinten csak így tartható |
| 34 | – | **T-06-12-höz:** az AV-kimutatás lánclépés `quotaCost`-ja 3; a mérleg / cash flow hibája nem állítja meg a lekérést, kvótaüzenetnél a maradék kérés elmarad | A napi 25-ös keret védelme |
| 35 | – | AV-fixture-ök: a T-06-01 saját kulcsos válaszai + a nyilvános `demo` kulcsos IBM-kimutatások; rövidítve (értékek változatlanok) | A mérleg- és cash-flow-mintához nem kellett a felhasználó kulcsa és kerete |
| 36 | – | Közös `providers/shared/currency-input.ts` (`toCurrencyCode`: `GBp` → `GBX`; `ZAc`, `ILA` → `null`; nincs nagybetűsítés). Az AV-adapter is erre állt át | A vak nagybetűsítés (`GBp` → `GBP`) 100-szoros árhibát okozna |
| 37 | FMP: kimutatások | Eredménykimutatás + mérleg + cash flow (időszaktípusonként 3 kérés; **T-06-12-höz: `quotaCost` 3**). A mérleg- és cash-flow-minta a felhasználó jóváhagyásával 2 saját kulcsos kéréssel készült | Az ellenőrzött minta nélkül nem találgattunk mezőneveket |
| 38 | – | FMP és Twelve Data: csak napi idősor (`1wk`/`1mo` → `UNSUPPORTED`) | A heti gyertya dátumkonvenciója szolgáltatónként eltér |
| 39 | – | Twelve Data szolgáltatói szimbólum: `SYMBOL:MIC` | A `provider_symbols (provider_id, provider_symbol)` egyedi; a ticker tőzsdék között nem az |
| 40 | – | FMP: a pontosan 0 kimutatásérték `null` | Az FMP a hiányt 0-val tölti ki (AAPL, SEC-kel összevetve) |
| 41 | `lineSources` tárolása (nyitott a T-06-07 óta) | M02c: `line_sources jsonb` mindhárom kimutatás-táblán | NFR-02; a `source_ref` (accession / hash) időszakonként marad |
| 42 | Repository-k csak az infrastruktúrában | Portok: `src/application/ports/repositories.ts`; megvalósítás: `src/infrastructure/db/repositories/*` | A use case-ek (T-06-12) nem importálhatnak infrastruktúrát |
| 43 | – | `numeric` írása pontos szövegként (`src/infrastructure/db/numeric.ts`, `toNumeric`), olvasás `::text`-tel; a generált `number` típus csak itt szűkül | A PostgreSQL a JSON-szöveget pontosan alakítja numeric-ké – az integrációs teszt 36 értékes jegyet ellenőriz |
| 44 | – | Integrációs tesztek: `*.int.test.ts`, külön Vitest-projekt, `npm run test:int` (csak 127.0.0.1 / localhost; a `verify` nem futtatja) | A repository-k valódi PostgREST-viselkedése (lapozás, upsert, cast) csak élő adatbázison ellenőrizhető |
| 45 | – | Az idősor olvasása 1000-es lapokban, az írás 500-as darabokban | A PostgREST `max_rows = 1000`; 10 év napi adat ≈ 2 500 sor |
| 46 | – | A kimutatás-repository az üres kimutatást (minden sor `null`) nem írja be | Pl. az FMP mérlege hiányzik → ne legyen „üres” mérlegsor |
| 47 | – | `fx_rates`: az ECB és az MNB ugyanazzal a `frankfurter` azonosítóval → ugyanarra a párra és napra a később írt forrás felülír; a `source_ref` mutatja, melyik | A PK (`base`, `quote`, `rate_date`, `provider_id`); az MNB csak tartalék |
| 48 | Use case-ek közvetlenül a registryvel (14. fejezet ábrája) | `DataSources` port + `createDataSources` (infrastruktúra) + lusta `getContainer()` | Rétegszabály; ADR-0016 |
| 49 | – | LEI-feloldás: `providers/gleif/lei-resolver.ts` (GLEIF ISIN → filings.xbrl.org pontos név), csak egyértelmű találattal | A GLEIF ISIN-megfeleltetés az OTP-re nem működik, a névkeresés pedig kétértelmű |
| 50 | – | A szolgáltatói szimbólumok a MIC-ből és a tickerből származnak (`provider-symbols.ts`), nem a keresési találatból; a Twelve Data USA-ban MIC nélküli tickert kap | Összefésült keresésnél a jelölt forrása eltérhet; a belső XNAS ≠ a TD XNGS-e |
| 51 | – | `AddInstrument`: CIK csak USA-jegyzésnél (ticker → SEC); LEI csak nem USA-részvénynél. **Ismert korlát:** a Xetrán felvett SAP-hoz nem kerül CIK (ezért SEC-kimutatás sem) – a ticker tőzsdék között nem egyértelmű (Xetra `ALV` = Allianz, SEC `ALV` = Autoliv) | Rossz CIK rossz kimutatást hozna |
| 52 | TTL-ek (04_SYSTEM_ARCHITECTURE.md 9.) | Egyszerűsítve: ár 24 óra; kimutatás és osztalék 7 nap; napi idősor növekményes (az első letöltés 5 év); nem USA-jegyzésnél heti idősor 25 évre, 7 naponként. A „Frissítés” (`force`) a TTL-t felülírja, de a napi idősort csak növekményesen kéri | Kvótakímélés (AV: 25/nap); a tőzsdezárás-alapú TTL a Phase 13 cronjával jön |
| 53 | `GetFxRate` | EUR-bázison át (ECB), a domain `crossRate`-jével; alegységet (GBX) nem fogad (azt a domain `convert` kezeli) | A pénzügyi számítás a domainben marad |
| 54 | 7. fejezet: `src/app/api/instruments/[instrumentId]/refresh/route.ts`, `src/server/actions/add-instrument.ts` | Server Actionök: `src/server/actions/instruments.ts` (`addInstrumentAction`, `refreshInstrumentAction`); nincs refresh Route Handler | A „Frissítés” és a „Hozzáadás” is űrlap- / gombművelet; egy helyen, közös hibakezeléssel |
| 55 | – | A Proxy (`update-session.ts`) bejelentkezés nélküli `/api/*` hívásra **JSON 401**-et ad (nem átirányítást) | A `fetch` az átirányítást nem tudná értelmezni |
| 56 | – | `GetInstrumentOverview` use case és összefoglaló oldal: `/stocks/[instrumentId]`, `/etfs/[instrumentId]` (`features/instruments/*`) | A „Hozzáadás” után ide visz (a teljes elemzőoldal a Phase 07-ben) |
| 57 | – | A `SidebarNav` `<Suspense>`-be került (tartalék: aktív jelölés nélküli menü) | A dinamikus útvonalon a `usePathname()` csak kérésidőben ismert (a build ezt hibaként jelezte) |
| 58 | 16. fejezet, 6. teszt (E2E fixture módban) | A T-06-13 E2E-je a keresési API-t a böngészőben helyettesíti (`page.route`); a fixture módú keresés → hozzáadás → oldal folyamat a T-06-14-ben | A fixture mód még nincs kész; így nincs külső hívás és kvótafogyasztás |
| 59 | – | Ismert, nem ehhez a feladathoz tartozó dev-figyelmeztetés: „unstable value `Date.now()`” a meglévő `UserMenu`-ban (dev „Instant Navigation” validáció; a build és az E2E rendben). Külön munkamenetre javasolva | A feladathoz nem kapcsolódó javítás tilos ugyanabban a változtatásban |
| 60 | 9. lépés: „a registry a `__fixtures__` válaszait adja” | A fixture mód a `fetchJson` szintjén cserél (`providers/fixtures/fixture-fetch.ts` + `fixture-routes.ts`, 40 útvonal): a valódi adapterek, normalizálók és láncok futnak; nem rögzített kérésre 404, nincs hálózat | Így a fixture mód az adapterek kérésformátumát is teszteli; egy fájlformátum-változás azonnal kiderül |
| 61 | – | Fixture módban a kvótakapu mindig enged, a napló nem ír; a container csak helyi Supabase mellett indul fixture módban (különben hiba) | A rögzített válasz ne fogyasszon valódi kvótát, és MOCK adat ne kerülhessen éles adatbázisba |
| 62 | – | „MOCK – tesztadat” jelvény a felső sávban és az instrumentum-oldalon (`DemoBadge kind="MOCK"`, `data-kind` attribútummal) | Phase 06 9. lépés; az E2E így különbözteti meg a DEMO-tól |
| 63 | – | A Playwright saját dev-szervere `DATA_PROVIDER_MODE=fixture`-rel indul; a fixture-forgatókönyv élő módú szerveren kimarad | Az E2E soha ne fogyasszon valódi kvótát |
| 64 | – | **Hibajavítás (a fixture-teszt találta):** ISIN-keresésnél a Twelve Data az OpenFIGI leggyakoribb tickerével kap kérést (`mostCommonSymbol`), nem az ISIN-nel | Különben ISIN-keresés után egyetlen találatnak sem lett volna pénzneme, így egyik sem lett volna hozzáadható |
| 65 | – | **Hibajavítás (az E2E találta):** sikeres hozzáadás után a kereső érvényteleníti a keresési gyorsítótárat | Különben 5 percig a hozzáadás előtti találatok látszottak volna („Már hozzáadott” nélkül) |
| 66 | 7. fejezet: `features/settings/provider-status-card.tsx` | + `provider-status-table.tsx` (tiszta nézet), `GetProviderStatus` use case és `ProviderStatusRepository`; az utolsó siker / hiba az utolsó 1000 naplósorból | Az application réteg ne közvetlenül olvasson üzemeltetési táblát; a nézet propokból tesztelhető |
| 67 | 16. fejezet 7. teszt: a próbakészlet 8 instrumentuma | Élőben 4 (SAP, AAPL, OTP, SPY) – az Alpha Vantage napi 25-ös kerete miatt; a VWCE, IWDA, CSPX, 7203 NOT RUN (a 6.2 szolgáltatói próbája lefedi) | Kvótakímélés; az eredmény: [07_DATA_SOURCES.md 6.3](../07_DATA_SOURCES.md) |
| 68 | Alpha Vantage kérésköz ≥ 1,1 s | **Hibajavítás (az élő próba találta):** 2 s (`MIN_REQUEST_INTERVAL_MS`) | 1,1 s mellett a 2. kérés `Information` választ kapott (a SAP napi idősora kimaradt) |
| 69 | Közös 10 s-os időkorlát | **Hibajavítás:** a filings.xbrl.org lista- és entitáskérése 20 s, 1 újrapróbálás (`XBRL_API_REQUEST_OPTIONS`) | Az API élőben 9–13 s alatt válaszolt → rendszeres `TIMEOUT` |
| 70 | – | **Hibajavítás:** a hívó által megszakított kérés (tovább gépelés) nem kerül a naplóba, és a lánc megáll | Hamis „Szolgáltatói hiba” jelent meg a Beállítások oldalon |
| 71 | – | **Ismert korlátok** (nem javítva, döntés kell): a Xetra SAP-nak nincs kimutatása (CIK / amerikai ticker nélkül), az OTP LEI-je nem oldódik fel („OTP Bank Plc” ≠ „OTP Bank Nyrt.”; a LEI-t csak hozzáadáskor keressük); a fixture-E2E törli a helyi Xetra SAP-ot. **2026-12-20:** az első kettő megoldva (72–74.), a harmadik is (77.). Részletek: 07 6.3 | A javítás új egyeztetési szabályt kíván (rossz CIK / LEI rossz kimutatást hozna) |
| 72 | 51. pont: CIK csak USA-jegyzésnél | **T-06-17 (a felhasználó döntése, ADR-0017):** nem USA-részvénynél a CIK a LEI-hez tartozó hivatalos név pontos, egyedi egyezéséből jön a SEC-listában (`findByLegalName`); ticker alapján továbbra sem | A SAP (Xetra) SEC-kimutatást kap, az `ALV`-típusú tévedés kizárva |
| 73 | LEI: GLEIF ISIN → filings.xbrl.org pontos név | **T-06-18 (a felhasználó döntése):** 3. lépés csak ISIN mellett – GLEIF-név az ISIN országára szűrve, pontos alapnév (jogi forma nélkül: Plc = Nyrt.), csak aktív, csak egy találat; a feloldó a hivatalos nevet is visszaadja (`IssuerLei`) | Az OTP LEI-je feloldódik („OTP Bank Plc” → „OTP Bank Nyrt.”) |
| 74 | Létező jegyzés: változatlanul visszaadva | Újbóli kiválasztáskor (pl. ISIN-es keresés után) az új ISIN és a hiányzó LEI/CIK pótlódik; másik instrumentum ISIN-jét vagy ütköző LEI-t nem vesz át | A tickerrel felvett jegyzés így utólag javítható |
| 75 | – | **Hibajavítás (élő próba):** a SEC-normalizáló típusonként és fordulónaponként egy időszakot ad (`keepOnePerPeriodEnd`) | A SAP FY2017 két kezdőnappal szerepel a SEC-ben → a mentés minden évet eldobott |
| 76 | – | A frissítés belső (adatbázis-) hibája JSON-sorként a szerver naplójába kerül (`refresh_task_failed`) | Eddig csendben „failed” lett, naplóbejegyzés nélkül |
| 77 | 63. pont: a Playwright saját dev szervere a helyi Supabase-hez kapcsol | **T-06-19 (a felhasználó döntése, ADR-0018):** külön E2E Supabase-példány (`scripts/e2e-db.mjs`, `.e2e-db/`, 554xx portok, minden futás előtt `db reset`); az adatot törlő segéd és a fixture-teszt csak ott fut | A fixture-teszt törölte a fejlesztői adatbázis élő Xetra SAP-ját |

## 19. Ellenőrzőlista

- [x] T-06-01 lefedettségi mátrix + ADR-0006 frissítve (Elfogadva).
- [x] M02 + seed + kvóta függvény, tesztekkel.
- [x] Minden tervezett adapter: séma, normalizáló, fixture-teszt.
- [x] Registry fallback + napló.
- [x] Keresés és hozzáadás működik élő módban (2026-12-19/20: SAP, AAPL, OTP, SPY) és fixture módban (E2E PASS, 2026-12-20).
- [x] Adatforrás-állapot a beállításokban.
- [x] `npm run verify` PASS (857) · `npx supabase test db` PASS (63/63) · `npm run test:int` PASS (10/10) · `npm run build` PASS · `npm run test:e2e` PASS (25/25; a felhasználó jóváhagyásával – a takarítás törölte a helyi Xetra SAP-ot, utána élőben újra felvéve).

## 20. Definition of Done

A 19. fejezet teljesül, a tesztek ténylegesen PASS státuszúak, nincs valódi kulcs a repositoryban, a [07_DATA_SOURCES.md](../07_DATA_SOURCES.md) frissítve a tényleges eredményekkel, `docs/project/` frissítve.

**Állapot (2026-12-20):** nincs valódi kulcs a repositoryban (mintakeresés a módosított és új fájlokon: csak a teszt hamis `SECRET123` értéke; a `.env.local` git-ignorált); a 07 dokumentum (6.3) és a `docs/project/` frissítve. A 19. fejezet teljesül → **DONE**.

## 21. A következő fázis előkészítése

- Olvasd el: [PHASE_07_STOCK_ANALYSIS.md](PHASE_07_STOCK_ANALYSIS.md) és a [09_UI_UX_DESIGN.md 4.2](../09_UI_UX_DESIGN.md#42-részvény-oldal-stocksinstrumentid) fejezetét.
- Legyen legalább egy USA- és egy EU-részvény betöltve az adatbázisba (pl. AAPL, SAP). **Állapot:** a helyi adatbázisban AAPL (ár, 1255 napi pont, osztalék, 5 év SEC-kimutatás), SAP (ár, 100 napi + 1154 heti pont, 2021–2025 SEC-kimutatás EUR-ban), OTP (ár nélkül – kézi ár a Phase 11-ben; 2021–2025 ESEF-kimutatás HUF-ban) és SPY (ár, idősor, osztalék).
