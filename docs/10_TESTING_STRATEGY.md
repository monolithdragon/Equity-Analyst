# 10 – Tesztelési stratégia

| Mező | Érték |
|---|---|
| Dokumentum verziója | 1.0 |
| Utolsó frissítés | 2026-12-19 |
| Eszközök | Vitest 5.1.2 · Testing Library (React 16.3.3, jest-dom 8.0.0) · jsdom 31.3.0 · Playwright 1.66.1 · Supabase CLI (helyi adatbázis) |

## 1. Alapelvek

1. **A pénzügyi pontosság az első:** minden képlethez unit teszt, előre kiszámolt értékekkel ([06_FINANCIAL_FORMULAS.md](06_FINANCIAL_FORMULAS.md)).
2. **A teszt bizonyíték:** egy funkció csak akkor kész, ha a tesztjei lefutottak és sikeresek. A státuszok: `PASS`, `FAIL`, `NOT RUN`, `BLOCKED`, `NEEDS REVIEW`.
3. **Tilos** tesztet kikapcsolni vagy kihagyni azért, hogy a futás zöld legyen. Az ideiglenesen hibás tesztet `NEEDS REVIEW` státusszal, backlog-feladattal kell jelölni.
4. **A CI-ban nincs élő külső hívás** (adat- és AI-szolgáltató): rögzített válasz-fixture-ökkel dolgozunk. Élő ellenőrzés csak kézzel, a Phase 06/10 protokollja szerint.
5. **Egy hiba javításakor először írunk egy tesztet, amely a hibát reprodukálja**, csak utána javítunk.

## 2. Tesztpiramis

```text
            ▲  E2E (Playwright)             ~10–20 forgatókönyv   – teljes felhasználói folyamatok
           ▲▲  Integráció                  ~40–80               – use case + DB (helyi Supabase), adapter + fixture, RLS
          ▲▲▲  Komponens (Testing Library) ~50–100              – megjelenítési szabályok (hiányzó adat, N/É, DEMO)
        ▲▲▲▲▲  Unit (Vitest)               ~400+                – domain-képletek, formázók, validátorok, normalizálók
```

## 3. Tesztszintek részletesen

### 3.1. Unit tesztek (`src/**/*.test.ts`)

| Terület | Mit tesztelünk | Példák |
|---|---|---|
| `domain/formulas/**` | Minden S/E/P/X képlet a 7 kötelező kategóriában | S-12: `44 / 2.2 = 20`; negatív EPS → `NOT_MEANINGFUL` |
| `domain/formulas/dcf/**` | Lánc, módszerek, r ≤ g, szenzitivitás monotonitása, szcenáriók | Ellenőrzött példa: belső érték `199/7` |
| `domain/formulas/portfolio/**` | Átlagár, FIFO, realizált/nem realizált, TWR, XIRR konvergencia | XIRR `0.1` (365 nap) |
| `domain/fx/**` | Átváltás, keresztárfolyam, GBX, előző banki nap | `400 / 1.10` |
| `domain/analysis/**` | Szabálymotor küszöbhatárai | ROIC = 0.12 pontosan → +1 sáv |
| `lib/format/**` | hu-HU formázás | `1234567` → `1 234 567 Ft` |
| `infrastructure/providers/**/normalize*` | Nyers fixture → belső modell; előjel-konvenció; hiányzó mező → `null` | SEC `PaymentsToAcquirePropertyPlantAndEquipment` → `capital_expenditure` |
| AI-validátor | Kitalált szám, rossz enum, hiányzó szakasz, tiltott kifejezés | [08_AI_ANALYSIS.md 7. fejezet](08_AI_ANALYSIS.md#7-validálás-tényellenőrzés) |
| Zod-sémák | Űrlapok és env validálása | Eladás > nyitott pozíció → hiba |

**Kerekítési szabály a tesztekben:** a `Decimal` eredményt `toFixed(n)` vagy relatív tűrés (≤ 1e-9) alapján hasonlítjuk össze; natív `number` összehasonlítás pénzügyi értékre tilos.

**Tulajdonságalapú ellenőrzések** (egyszerű ciklusokkal, külön könyvtár nélkül): pl. a DCF-értéke `r` növelésével csökken; `Σ súly = 1`; a realizált és a nem realizált nyereség összege független a módszertől (P-03).

### 3.2. Komponens tesztek (`*.test.tsx`, jsdom)

- `MissingValue` „—” + súgó; `ValueWithStatus` az állapotjelvényekkel; `DeltaValue` előjel + ikon + szín.
- P/E cella negatív EPS mellett „N/É”-t mutat.
- `DemoBadge` minden DEMO-kártyán megjelenik.
- Űrlapok: hibaüzenetek magyarul, kötelező mezők.
- Akadálymentesség: szerepek és címkék (`getByRole`, `getByLabelText`).

### 3.3. Integrációs tesztek

| Terület | Megoldás |
|---|---|
| Repository-k + migrációk | Helyi Supabase (`npx supabase start`), tesztenként tranzakció vagy `db reset` a csomag elején |
| RLS | Két tesztfelhasználó (A, B); B nem fér hozzá A adataihoz (select/insert/update/delete); SQL-tesztek a `supabase/tests/` mappában és TypeScript-tesztek a publishable kulccsal |
| Provider-adapterek | `fetch` helyettesítése rögzített fixture-ökkel (`src/infrastructure/providers/<név>/__fixtures__/`); hibaesetek: 429, időtúllépés, érvénytelen JSON, Alpha Vantage „Note” üzenet |
| Fallback-lánc | Az elsődleges hibája után a tartalék adata kerül mentésre, a provenance a tartalékot mutatja |
| Kvóta | A `consume_provider_quota` párhuzamos hívásoknál sem lépi túl a limitet |
| Use case-ek | `RefreshInstrumentData`, `ImportEtfHoldings`, `RecordTransaction`, `GenerateAiAnalysis` (helyettesített AI-adapterrel) |

### 3.4. E2E tesztek (`e2e/*.spec.ts`, Playwright)

| # | Forgatókönyv | Fázis |
|---|---|---|
| E2E-01 | Kijelentkezve a védett oldal a bejelentkezésre irányít | 04 |
| E2E-02 | Bejelentkezés → dashboard | 04 |
| E2E-03 | Navigáció minden főmenüpontra; sötét/világos váltás megmarad | 03 |
| E2E-04 | Keresés → több tőzsdei találat → kiválasztás → részvényoldal (fixture-szerverrel) | 06–07 |
| E2E-05 | DCF: feltételezés módosítása → eredmény frissül; r ≤ g → „Érvénytelen” | 08 |
| E2E-06 | ETF holdings CSV-import → Top 10 megjelenik | 09 |
| E2E-07 | AI-elemzés (helyettesített szolgáltató) → szabályalapú tartalék, ha a válasz érvénytelen | 10 |
| E2E-08 | Tranzakció rögzítése → pozíció és nyereség helyes | 11 |
| E2E-09 | Túlzott eladás elutasítása | 11 |
| E2E-10 | Reszponzivitás: 375 px és 1440 px nézet | 12 |
| E2E-11 | Akadálymentességi vizsgálat (axe) a fő oldalakon | 12 |

Az E2E tesztek egy **külön, helyi Supabase-példánnyal** ([ADR-0018](adr/ADR-0018-isolated-e2e-database.md): 554xx portok, minden futás előtt tiszta állapot) és egy **fixture-módban** futó alkalmazással dolgoznak (`DATA_PROVIDER_MODE=fixture`). Ilyenkor a szolgáltatói válaszok rögzített, valódi válaszok, az oldalak „MOCK” jelölést kapnak. A fejlesztői adatbázis élő adatához az E2E nem ér: adatot törölni csak a teszt-példányban szabad (`e2e/support/market-data.ts`). Külső szervernél (`E2E_BASE_URL`) az adatot író teszt kimarad.

## 4. Lefedettségi célok

| Terület | Sor | Ág |
|---|---|---|
| `src/domain/**` | ≥ 95% | ≥ 90% |
| `src/application/**` | ≥ 85% | ≥ 75% |
| `src/infrastructure/providers/**` (normalizálók) | ≥ 85% | ≥ 75% |
| Teljes projekt | ≥ 75% | – |

A lefedettség eszköz, nem cél: a fontos határeseteknek akkor is meg kell lenniük, ha a százalék már elérte a célt.

## 5. Parancsok (a Phase 02 után)

```powershell
npm run test                 # összes unit + komponens teszt egyszer
npm run test:watch           # figyelő mód fejlesztés közben
npm run test:coverage        # lefedettségi riport (coverage/ mappa)
npm run test:e2e             # Playwright E2E (előbb: a külön E2E teszt-adatbázis indítása és kiürítése)
npm run e2e:db:stop          # az E2E teszt-adatbázis leállítása
npx playwright show-report   # E2E riport megnyitása
npm run lint                 # ESLint
npm run typecheck            # tsc --noEmit
npm run verify               # lint + typecheck + test (a fázisok végén kötelező)
```

## 6. Minőségkapuk fázisonként

| Kapu | Feltétel |
|---|---|
| Minden fázis vége | `npm run verify` PASS; az új funkciók tesztjei PASS; a dokumentáció frissítve |
| Phase 05 vége | Minden S/E/P/X képlet tesztelve; domain-lefedettség teljesül |
| Phase 06 vége | Adapterek fixture-tesztjei; fallback- és kvótateszt |
| Phase 11 vége | RLS-tesztek minden felhasználói táblára |
| Phase 12 | Teljes E2E-készlet, axe, teljesítménymérés, security review |
| Phase 13 | Éles füstteszt (smoke test) a telepítés után |

## 7. Teszteset-sablon (kézi tesztekhez)

```markdown
### TC-<terület>-<szám>: <cím>
- Követelmény: FR-… / NFR-…
- Előfeltétel: …
- Lépések: 1. … 2. …
- Elvárt eredmény: …
- Tényleges eredmény: …
- Státusz: PASS | FAIL | NOT RUN | BLOCKED | NEEDS REVIEW
- Dátum, környezet: …
```

## 8. CI (Phase 12)

GitHub Actions munkafolyamat (ha a felhasználó GitHubra tölti fel a projektet): `npm ci` → `npm run lint` → `npm run typecheck` → `npm run test:coverage`.
Az E2E a helyi Supabase-szel külön feladatként fut. Titkokat a CI nem kap, mert minden külső hívás fixture-ből dolgozik.
