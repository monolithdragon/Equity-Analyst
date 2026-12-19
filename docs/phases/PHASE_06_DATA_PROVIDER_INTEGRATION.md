# PHASE 06 – Data Provider Integration (adatforrások, keresés, cache, kvóta, fallback)

| Mező | Érték |
|---|---|
| Fázis | 06 |
| Státusz | BACKLOG |
| Becsült idő | 20–30 óra |
| Dokumentum állapota | **TERV** – a szolgáltatóválasztás a fázis első feladatában (T-06-01), valós próbalekérésekkel véglegesül; utána ez a dokumentum és az ADR-0006 frissül |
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

## 19. Ellenőrzőlista

- [ ] T-06-01 lefedettségi mátrix + ADR-0006 frissítve (Elfogadva).
- [ ] M02 + seed + kvóta függvény, tesztekkel.
- [ ] Minden tervezett adapter: séma, normalizáló, fixture-teszt.
- [ ] Registry fallback + napló.
- [ ] Keresés és hozzáadás működik (élő és fixture módban is).
- [ ] Adatforrás-állapot a beállításokban.
- [ ] `npm run verify`, `npx supabase test db`, `npm run test:e2e` PASS.

## 20. Definition of Done

A 19. fejezet teljesül, a tesztek ténylegesen PASS státuszúak, nincs valódi kulcs a repositoryban, a [07_DATA_SOURCES.md](../07_DATA_SOURCES.md) frissítve a tényleges eredményekkel, `docs/project/` frissítve.

## 21. A következő fázis előkészítése

- Olvasd el: [PHASE_07_STOCK_ANALYSIS.md](PHASE_07_STOCK_ANALYSIS.md) és a [09_UI_UX_DESIGN.md 4.2](../09_UI_UX_DESIGN.md#42-részvény-oldal-stocksinstrumentid) fejezetét.
- Legyen legalább egy USA- és egy EU-részvény betöltve az adatbázisba (pl. AAPL, SAP).
