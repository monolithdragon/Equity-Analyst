# 04 – Rendszerarchitektúra

| Mező | Érték |
|---|---|
| Dokumentum verziója | 1.0 |
| Utolsó frissítés | 2026-12-19 |
| Kapcsolódó ADR-ek | [ADR-0001](adr/ADR-0001-modular-monolith-layered-architecture.md), [ADR-0004](adr/ADR-0004-decimal-arithmetic-for-money.md), [ADR-0005](adr/ADR-0005-provider-adapters-with-fallback.md), [ADR-0007](adr/ADR-0007-provider-agnostic-ai-with-rules-fallback.md), [ADR-0010](adr/ADR-0010-instrument-listing-identity-model.md) |

## 1. Architektúra-stílus

**Moduláris monolit** egyetlen Next.js alkalmazásban, **rétegzett** (Clean Architecture-szerű, de egyszerűsített) belső felépítéssel.

- **Monolit:** egy alkalmazás, egy telepítés, egy adatbázis. Egy személyes alkalmazásnál ez a legegyszerűbb és legolcsóbb.
- **Moduláris:** a funkciók (keresés, részvény, ETF, DCF, portfólió, AI) jól elkülönülő modulokban élnek.
- **Rétegzett:** a pénzügyi logika független a Next.js-től, a Supabase-től és a külső API-któl. Így önállóan tesztelhető, és egy adatforrás cseréje nem érinti a számításokat.

Microservice, üzenetsor vagy külön backend **nem indokolt**: túlbonyolítaná a rendszert.

## 2. Rétegek és függőségi szabály

```mermaid
flowchart TB
    subgraph Presentation["Megjelenítés – src/app, src/features, src/components"]
        P1[Server Components<br/>oldalak, layoutok]
        P2[Client Components<br/>interaktív UI, grafikonok]
        P3[Server Actions /<br/>Route Handlers]
    end
    subgraph Composition["Kompozíciós gyökér – src/server"]
        C1[container.ts<br/>use case-ek összerakása]
    end
    subgraph Application["Alkalmazás – src/application"]
        A1[Use case-ek]
        A2[Portok - interfészek]
    end
    subgraph Domain["Domain – src/domain"]
        D1[Típusok: Money, DataPoint,<br/>Instrument, Statements]
        D2[Képletek: stock, etf, dcf,<br/>portfolio, general]
        D3[Szabályalapú elemzés]
    end
    subgraph Infrastructure["Infrastruktúra – src/infrastructure"]
        I1[Provider-adapterek<br/>+ normalizálók]
        I2[Supabase repository-k]
        I3[HTTP kliens, cache,<br/>kvótakezelés, env]
    end

    P1 --> C1
    P3 --> C1
    P2 -->|tiszta számítás,<br/>pl. DCF-újraszámolás| D2
    C1 --> A1
    C1 --> I1
    C1 --> I2
    A1 --> A2
    A1 --> D2
    A1 --> D1
    I1 -.implementálja.-> A2
    I2 -.implementálja.-> A2
    I1 --> D1
    I2 --> D1
```

**Függőségi szabály (kötelező, ESLint `no-restricted-imports` kényszeríti ki a Phase 04-től):**

| Réteg | Importálhat | Nem importálhat |
|---|---|---|
| `src/domain` | csak `decimal.js` és más `src/domain` fájlok | React, Next.js, Supabase, `fetch`, `process.env`, `application`, `infrastructure` |
| `src/application` | `domain`, saját portjai, `zod` | `infrastructure`, React, Next.js |
| `src/infrastructure` | `domain`, `application/ports`, Supabase, `zod`, `server-only` | `app`, `features`, `components` |
| `src/server` | mindhárom fenti réteg | `features`, `components` |
| `src/app`, `src/features`, `src/components` | `server` (csak szerverkódban), `domain` (tiszta függvények), `lib`, UI-csomagok | `infrastructure` közvetlenül |

> **Miért fontos ez?** Ha a P/E számítása egy React-komponensben lenne, nem tudnánk külön tesztelni, és könnyen
> eltérne két oldal között. Így a képlet egy helyen él, és mindenhol ugyanazt adja.

## 3. Mappastruktúra (célállapot)

```text
Equity Analyst/                      ← Git-repository gyökere (npm-csomagnév: equity-analyst)
├── CLAUDE.md · README.md · .gitignore · .env.example · .npmrc
├── package.json · tsconfig.json · next.config.ts · eslint.config.mjs   (PostCSS-konfig nincs: ADR-0011)
├── vitest.config.mts · vitest.setup.ts · playwright.config.ts · components.json (shadcn)
├── .claude/                         Claude Code projektbeállítások és szabályok
├── docs/                            dokumentáció
├── supabase/
│   ├── config.jsonc                 helyi Supabase-beállítás (CLI 3.7; 553xx portok)
│   ├── migrations/                  időbélyeges SQL-migrációk
│   ├── seed.sql                     csak helyi tesztadat (a referenciaadat a migrációkban van: ADR-0014)
│   └── tests/                       RLS SQL-tesztek
├── e2e/                             Playwright E2E tesztek
├── public/
└── src/
    ├── proxy.ts                     Next.js 16 Proxy: Supabase munkamenet frissítése, védett útvonalak
    ├── app/                         útvonalak (App Router)
    │   ├── layout.tsx · globals.css · not-found.tsx · global-error.tsx
    │   ├── (auth)/login/page.tsx
    │   ├── auth/callback/route.ts
    │   ├── (app)/                   bejelentkezett felület (AppShell)
    │   │   ├── layout.tsx · loading.tsx · error.tsx
    │   │   ├── page.tsx                         Dashboard (Áttekintés)
    │   │   ├── search/page.tsx
    │   │   ├── stocks/page.tsx
    │   │   ├── stocks/[instrumentId]/{layout.tsx, page.tsx (overview), financials/, growth/, profitability/,
    │   │   │                          balance-sheet/, cash-flow/, valuation/, dcf/, quality/, ai/}
    │   │   ├── etfs/page.tsx
    │   │   ├── etfs/[instrumentId]/{layout.tsx, page.tsx (overview), performance/, holdings/, allocation/,
    │   │   │                        geography/, sectors/, risk/, costs/, dividends/, ai/}
    │   │   ├── portfolio/page.tsx · portfolio/[portfolioId]/{page.tsx, transactions/}
    │   │   ├── watchlist/page.tsx · compare/page.tsx · settings/page.tsx
    │   └── api/                     Route Handlerek (JSON) – TanStack Query és cron számára
    │       ├── instruments/search/route.ts
    │       ├── instruments/[instrumentId]/refresh/route.ts
    │       ├── ai/analyze/route.ts
    │       └── cron/daily-refresh/route.ts
    ├── features/                    funkciómodulok megjelenítése (komponensek, hookok, view modellek)
    │   ├── dashboard/ · search/ · stock-analysis/ · dcf/ · etf-analysis/ · ai-analysis/
    │   └── portfolio/ · watchlist/ · compare/ · settings/ · auth/
    ├── components/
    │   ├── ui/                      shadcn/ui komponensek (generált, testreszabott)
    │   ├── layout/                  AppShell, Sidebar, Topbar, MobileNav, ThemeToggle
    │   ├── data-display/            MetricCard, DataTable, ProvenanceBadge, MissingValue, ValueWithStatus, ChartContainer
    │   └── feedback/                ErrorState, EmptyState, LoadingSkeleton, DemoBadge
    ├── lib/
    │   ├── format/                  hu-HU szám-, pénz-, százalék-, dátumformázás
    │   ├── auth/paths.ts            nyilvános útvonalak, biztonságos `next` cél (nyílt átirányítás ellen)
    │   └── utils.ts                 cn() segédfüggvény (Tailwind osztályok összefűzése)
    ├── server/
    │   ├── container.ts             kompozíciós gyökér (melyik port melyik adapterrel)
    │   ├── auth.ts                  getCurrentUser() / requireUser() – szerveroldali hitelesítés
    │   └── actions/                 Server Actionök (űrlapok, mutációk), pl. auth.ts (signIn, signOut)
    ├── application/
    │   ├── ports/                   interfészek (providerek, repository-k, óra)
    │   ├── use-cases/               search-instruments, add-instrument, refresh-instrument-data,
    │   │                            get-stock-analysis, get-etf-analysis, import-etf-holdings,
    │   │                            generate-ai-analysis, portfolio/*
    │   └── dto/                     use case bemenetek/kimenetek (Zod-sémák)
    ├── domain/
    │   ├── shared/                  decimal.ts, money.ts, currency.ts, period.ts, data-point.ts,
    │   │                            calc-result.ts, errors.ts, unit.ts
    │   ├── instrument/              instrument.ts, listing.ts, exchange.ts
    │   ├── financials/              income-statement.ts, balance-sheet.ts, cash-flow.ts, ttm.ts
    │   ├── formulas/
    │   │   ├── registry.ts          képletmetaadatok (S-xx, E-xx, P-xx)
    │   │   ├── general/             time-value.ts, cagr.ts, returns.ts, statistics.ts
    │   │   ├── stock/               profitability.ts, growth.ts, balance-sheet.ts, cash-flow.ts,
    │   │   │                        valuation.ts, ownership.ts, roic.ts, expected-return.ts
    │   │   ├── etf/                 costs.ts, concentration.ts, tracking.ts, total-return.ts, savings-plan.ts
    │   │   ├── dcf/                 dcf-engine.ts, sensitivity.ts, scenarios.ts, types.ts
    │   │   └── portfolio/           positions.ts, cost-basis.ts, performance.ts (TWR, XIRR), allocation.ts, risk.ts
    │   ├── fx/                      fx-conversion.ts (keresztárfolyam, alegység)
    │   └── analysis/                rules-engine.ts, rating.ts, quality-criteria.ts
    └── infrastructure/
        ├── config/env.ts            Zod-dal validált környezeti változók (server-only)
        ├── http/                    fetch-json.ts (időkorlát, újrapróbálás, hibaleképezés)
        ├── quota/                   provider-quota.ts (Postgres-alapú, megosztott kvóta)
        ├── providers/
        │   ├── registry.ts          fallback-láncok képességenként
        │   ├── sec-edgar/ · xbrl-filings/ · openfigi/ · frankfurter/
        │   ├── alpha-vantage/ · fmp/ · twelve-data/ (opcionális)
        │   ├── issuer-file-import/  CSV/XLSX holdings-parserek kibocsátónként
        │   └── ai/                  gemini/, groq/, anthropic/ (opcionális) + közös prompt- és sémakód
        └── db/
            ├── supabase/            server-client.ts, browser-client.ts, admin-client.ts, update-session.ts
            ├── database.types.ts    generált típusok (`supabase gen types`)
            └── repositories/        instrument-, market-data-, statement-, etf-, portfolio-, ai-analysis-repository.ts
```

## 4. Modulok és felelősségek

| Modul | Felelősség | Fő use case-ek | Fő domain-elemek |
|---|---|---|---|
| Keresés | Instrumentum és jegyzés megtalálása, azonosítása | `SearchInstruments`, `AddInstrument` | `Instrument`, `Listing`, `Exchange` |
| Adatfrissítés | Lekérés → validálás → normalizálás → tárolás, kvóta és cache | `RefreshInstrumentData` | `DataPoint`, `Provenance` |
| Részvényelemzés | Kimutatások, mutatók, trendek | `GetStockAnalysis` | `formulas/stock`, `financials` |
| DCF | Értékelés, szenzitivitás, szcenáriók | (kliensoldali tiszta számítás + `SaveDcfScenario`) | `formulas/dcf` |
| ETF-elemzés | Metaadat, holdings, allokáció, költség, teljesítmény | `GetEtfAnalysis`, `ImportEtfHoldings` | `formulas/etf` |
| AI-elemzés | Bemeneti pillanatkép, AI-hívás, validálás, tartalék | `GenerateAiAnalysis` | `analysis/rules-engine` |
| Portfólió | Tranzakciók, pozíciók, hozam, eloszlás, kockázat | `RecordTransaction`, `GetPortfolioOverview` | `formulas/portfolio`, `fx` |
| Figyelőlista, összehasonlítás, dashboard | Összesítő nézetek | `GetDashboard`, `CompareInstruments` | |

## 5. Központi domain-típusok (vázlat – a Phase 04-ben véglegesül)

```ts
// src/domain/shared/calc-result.ts
export type CalcFailureReason =
  | 'MISSING_INPUT' | 'INVALID_INPUT' | 'ZERO_DENOMINATOR' | 'NEGATIVE_DENOMINATOR'
  | 'NEGATIVE_BASE' | 'NOT_MEANINGFUL' | 'CURRENCY_MISMATCH' | 'PERIOD_MISMATCH'
  | 'DISCOUNT_RATE_NOT_ABOVE_GROWTH' | 'NO_CONVERGENCE';

export type CalcResult<T> =
  | { ok: true; formulaId: FormulaId; value: T; unit: Unit; inputs: CalcInputs; warnings: CalcWarning[] }
  | { ok: false; formulaId: FormulaId; reason: CalcFailureReason; messageHu: string; inputs: CalcInputs };

// src/domain/shared/data-point.ts
export type DataStatus = 'actual' | 'estimate' | 'derived' | 'user_input' | 'missing';
export type DataQuality = 'A' | 'B' | 'C' | 'D'; // A: hivatalos bejelentés, B: aggregátor API, C: kibocsátói fájl, D: kézi bevitel
export type DataDelay = 'realtime' | 'delayed' | 'end_of_day' | 'periodic';

export interface Provenance {
  providerId: ProviderId;      // pl. 'sec_edgar'
  sourceRef?: string;          // pl. SEC accession number, fájlnév, URL
  fetchedAt: string;           // ISO 8601 időbélyeg (UTC)
  asOf?: string;               // az adat érvényességi/közzétételi dátuma
  delay: DataDelay;
  quality: DataQuality;
}

export interface DataPoint<T> {
  value: T | null;             // null = hiányzó adat (NEM nulla!)
  status: DataStatus;
  unit: Unit;
  currency?: CurrencyCode;
  period?: Period;
  provenance: Provenance;
}

// src/domain/shared/money.ts
export interface Money { amount: Decimal; currency: CurrencyCode }
```

**Számábrázolás:** a domainben minden pénzügyi érték `Decimal`. A rétegek között (szerver → kliens, DB → alkalmazás) a decimálisok
**szövegként** utaznak (`"1234.5678"`), és a fogadó oldalon Zod-séma alakítja vissza `Decimal`-lá. Részletek: [ADR-0004](adr/ADR-0004-decimal-arithmetic-for-money.md).
Az arányok **törtként** tárolódnak (0.25 = 25%).

## 6. Portok (interfészek) – vázlat

```ts
// src/application/ports/
export interface InstrumentSearchProvider {
  readonly id: ProviderId;
  search(query: string, signal?: AbortSignal): Promise<ProviderResult<InstrumentCandidate[]>>;
}
export interface MarketDataProvider {
  readonly id: ProviderId;
  getLatestQuote(listing: ProviderListingRef): Promise<ProviderResult<Quote>>;
  getHistoricalPrices(listing: ProviderListingRef, range: PriceRange): Promise<ProviderResult<PriceBar[]>>;
  getDividends?(listing: ProviderListingRef): Promise<ProviderResult<DividendEvent[]>>;
}
export interface FinancialStatementsProvider {
  readonly id: ProviderId;
  getStatements(instrument: ProviderInstrumentRef, request: StatementRequest): Promise<ProviderResult<NormalizedStatements>>;
}
export interface EtfDataProvider {
  readonly id: ProviderId;
  getEtfProfile(listing: ProviderListingRef): Promise<ProviderResult<EtfProfile>>;
  getHoldings?(listing: ProviderListingRef): Promise<ProviderResult<EtfHoldingsSnapshot>>;
}
export interface CurrencyExchangeProvider {
  readonly id: ProviderId;
  getRates(base: CurrencyCode, quotes: CurrencyCode[], date?: string): Promise<ProviderResult<FxRate[]>>;
}
export interface AiAnalysisProvider {
  readonly id: ProviderId;
  analyze(input: AiAnalysisInput, signal?: AbortSignal): Promise<ProviderResult<unknown>>; // nyers → a use case validálja
}

export type ProviderResult<T> =
  | { ok: true; data: T; provenance: Provenance }
  | { ok: false; error: ProviderError };   // NOT_FOUND | RATE_LIMITED | QUOTA_EXHAUSTED | TIMEOUT | UPSTREAM_ERROR | INVALID_RESPONSE | UNSUPPORTED
```

## 7. Fő adatfolyam: ticker → elemzés

```mermaid
sequenceDiagram
    actor U as Felhasználó
    participant UI as Keresés (Client Component)
    participant API as /api/instruments/search
    participant UC as SearchInstruments
    participant DB as Supabase
    participant REG as Provider registry
    participant EXT as Külső API-k

    U->>UI: "SAP" beírása
    UI->>API: GET ?q=SAP (debounce 300 ms, TanStack Query)
    API->>UC: execute(query)
    UC->>DB: helyi találatok (instruments + listings)
    alt nincs elég helyi találat
        UC->>REG: keresési lánc (pl. FMP → Alpha Vantage)
        REG->>EXT: hívás kvótaellenőrzéssel
        EXT-->>REG: nyers válasz
        REG-->>UC: Zod-validált, normalizált jelöltek
    end
    UC-->>UI: találatok (név, ticker, MIC, pénznem, típus, ISIN)
    U->>UI: jegyzés kiválasztása
    UI->>API: POST AddInstrument (Server Action)
    Note over UC,EXT: RefreshInstrumentData: ár, előzmény, kimutatások,<br/>osztalék, ETF-adat – képességenként fallback-lánccal
    UC->>DB: mentés provenance-szel + DataUpdateLog
    UI->>U: átirányítás: /stocks/{id} vagy /etfs/{id}
    Note over UI: Server Component: GetStockAnalysis → domain-képletek → view model → táblázatok, grafikonok
```

## 8. Provider registry és fallback

- Minden **képesség** (keresés, árfolyam, kimutatás, ETF-profil, holdings, devizaárfolyam, AI) saját, sorrendezett szolgáltatólistával rendelkezik a `src/infrastructure/providers/registry.ts` fájlban.
- A registry sorban próbálja a szolgáltatókat. Egy szolgáltató kimarad, ha: nincs API-kulcs, kimerült a kvóta, a piac nem támogatott (`UNSUPPORTED`), vagy hibát adott (`TIMEOUT`, `UPSTREAM_ERROR`, `INVALID_RESPONSE`).
- **Részleges adat:** ha az elsődleges forrás csak egyes mezőket ad, a hiányzó mezőket a következő forrás pótolhatja; mezőnként rögzül, melyik forrásból jött az adat.
- Minden próbálkozás bekerül a `data_update_logs` táblába.

**Megvalósítás (Phase 06, T-06-04):** `runChain(request, { quota, log })` a `src/infrastructure/providers/registry.ts`-ben.

- Lépésenként: `isConfigured` (van-e kulcs) → `supports` (piac) → kvótafoglalás (`QuotaGate` = `consume_provider_quota()`) → hívás → napló (`UpdateLogSink`).
- Csak a tényleges hívás és a kvóta miatti kihagyás kerül a naplóba. A kulcs vagy a piac miatti kihagyás determinisztikus, ezért nem naplózzuk.
- Ha a kvóta nem ellenőrizhető (pl. adatbázishiba), a külső API-t **nem** hívjuk.
- A napló írási hibája nem állítja meg a láncot. Az adapter kivételét `UPSTREAM_ERROR`-ként kezeljük.
- A naplóüzenetből a kulcsszerű paramétereket kitakarjuk, és legfeljebb 500 karaktert tartunk meg.
- Mezőnkénti pótlás: az opcionális `supplement` (`isComplete` + `combine`). Az elsődleges forrás a `provenance`, a pótlók a `supplementedBy` listában szerepelnek.
- Ha egyik szolgáltató sem ad adatot, az eredmény az utolsó szolgáltatói hiba. Ha senkit sem lehetett hívni: `QUOTA_EXHAUSTED` (ha kvóta miatt maradt ki valaki), egyébként `UNSUPPORTED`.
- A képességenkénti láncok a `DataSources` porton át érhetők el. Megvalósítás: `src/infrastructure/providers/data-sources.ts`, a kompozíciós gyökér a `src/server/container.ts` (`getContainer()`, lusta). Részletek: [ADR-0016](adr/ADR-0016-data-sources-port-and-lazy-container.md).

## 9. Cache-, frissítési és kvótastratégia

| Adattípus | TTL (friss ennyi ideig) | Frissítés módja |
|---|---|---|
| Keresési találat (instrumentum + jegyzés) | 30 nap | Lekéréskor |
| Napvégi ár / legutóbbi ár | Kereskedési napon a tőzsdezárás után 1×; egyébként 24 óra | Napi cron + kézi gomb |
| Árfolyam-előzmény | Növekményes: csak a hiányzó napok | Napi cron |
| Pénzügyi kimutatások | 7 nap, vagy új bejelentés esetén | Heti / kézi |
| ETF-profil, TER | 30 nap | Kézi / havi |
| ETF holdings (API) | 30 nap | Havi |
| Devizaárfolyam | 1 banki nap (ECB ~16:00 CET után) | Napi cron |
| AI-elemzés | Amíg a bemeneti pillanatkép hash-e nem változik | Kérésre |

**Kvóták:** a serverless környezetben (Vercel) a memória nem közös a kérések között, ezért a napi/percenkénti kvóta a Postgresben
él (`provider_quota_usage` tábla + atomi `consume_provider_quota()` függvény). Részletek: [05_DATABASE_DESIGN.md](05_DATABASE_DESIGN.md).

## 10. Megjelenítési (rendering) stratégia

| Elem | Technika | Indok |
|---|---|---|
| Elemzőoldalak (adat) | **Server Component** – a szerveren kéri le az adatot a `container`-en át | Titkok a szerveren maradnak; gyors első megjelenés |
| Keresőmező, frissítés gomb, AI-elemzés indítása | **Client Component** + TanStack Query | Interaktív, kliensoldali cache |
| Űrlapok (tranzakció, DCF-mentés, import) | Client Component (React Hook Form + Zod) + **Server Action** | Egy séma a kliens- és a szerveroldali validáláshoz |
| DCF-feltételezések változtatása | Client Component, a **tiszta domain-motort** a böngészőben futtatja | Azonnali újraszámolás hálózati kérés nélkül |
| Grafikonok | Client Component (Recharts) | A Recharts böngésző-API-kat használ |
| Betöltés, hiba | `loading.tsx`, `error.tsx` útvonalanként + Suspense | Egységes állapotkezelés |

## 11. Hibakezelési stratégia

1. **Domain:** nem dob kivételt várható helyzetben; `CalcResult` hibát ad vissza okkal (pl. `ZERO_DENOMINATOR`).
2. **Infrastruktúra:** a külső hibákat `ProviderError`-ra képezi le (`RATE_LIMITED`, `TIMEOUT` stb.); a nyers választ soha nem engedi tovább Zod-validálás nélkül.
3. **Application:** egységes `AppError` típusok (`NotFoundError`, `ValidationError`, `QuotaExceededError`, `AuthorizationError`, `ExternalServiceError`) magyar, felhasználónak szóló üzenettel és technikai részletekkel (a naplóba).
4. **Megjelenítés:** `error.tsx` határok útvonalanként; a részhibák (pl. egy forrás nem elérhető) **nem** törik el az egész oldalt, csak az érintett kártya mutat `ErrorState`-et.
5. **Naplózás:** szerveroldali strukturált napló (JSON), titkok és személyes adatok nélkül.

## 12. Biztonsági határok

- `server-only` import minden fájlban, amely titkot, secret Supabase-kulcsot vagy külső API-kulcsot használ.
- A Supabase **publishable** kulcs (böngésző) csak RLS-sel védett adatot ér el; a **secret** kulcs (megosztott piaci adat írása) csak a szerveren él.
- A `src/proxy.ts` frissíti a munkamenetet, és átirányítja a nem bejelentkezett kéréseket a `/login` oldalra. Ez csak **optimista** ellenőrzés: a szerverkód a `src/server/auth.ts` `requireUser()` függvényével, a Server Actionök pedig saját maguk is ellenőriznek (Next.js 16 adatbiztonsági útmutató), az adatot pedig az RLS védi.
- A Supabase-munkamenetet beállító válaszok gyorsítótárazást tiltó fejléceket kapnak (`@supabase/ssr` 0.12 `setAll(cookies, headers)`).
- Nyilvános regisztráció nincs (`enable_signup: false`); felhasználót a Supabase Studio / admin API hoz létre.
- Részletek: [11_SECURITY.md](11_SECURITY.md).

## 13. Bővíthetőség

| Bővítés | Mit kell tenni? |
|---|---|
| Új adatforrás | Új adapter a `src/infrastructure/providers/<név>/` mappában (port implementálása + Zod-séma + normalizáló + fixture-teszt), majd felvétel a registry láncába |
| Új képlet | Függvény a `src/domain/formulas/...` alatt + metaadat a `registry.ts`-ben + unit teszt + leírás a [06_FINANCIAL_FORMULAS.md](06_FINANCIAL_FORMULAS.md)-ben |
| Új AI-szolgáltató | Új `AiAnalysisProvider` adapter; a séma és a validátor közös |
| Új ETF-kategória | Bejegyzés a kategóriadefiníciókban (adatvezérelt szabály), kódmódosítás nélkül |
