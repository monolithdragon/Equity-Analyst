# PHASE 11 – Portfolio Management (portfólió, figyelőlista, valós adatos dashboard)

| Mező | Érték |
|---|---|
| Fázis | 11 |
| Státusz | BACKLOG |
| Becsült idő | 25–35 óra |
| Dokumentum állapota | **TERV** – a képletek (P-01…P-14) véglegesek; a read model és a felület a fázis elején véglegesül |
| Backlog | T-11-01 … T-11-14 |
| Kapcsolódó | FR-PF-01…10, FR-WL-01, FR-DASH-01, FR-SET-01, FR-FX-02 · [06_FINANCIAL_FORMULAS.md 3. fejezet](../06_FINANCIAL_FORMULAS.md#3-portfólióképletek-p-01--p-14) |

## 1. Fázis célja

Teljes értékű saját portfóliókezelés: portfóliók, tranzakciók (vétel, eladás, osztalék, díj, befizetés, kivét), pozíciók (átlagár/FIFO),
realizált és nem realizált eredmény, osztalék, devizaátváltás az alapdevizára, TWR és XIRR, eloszlás (ETF look-through-val), kockázat,
grafikonok, figyelőlista, a dashboard DEMO-adatainak cseréje valós adatra, valamint a pozíció- és portfólió-AI bekötése.

## 2. Mit fogunk elkészíteni?

- M06 migráció (`portfolios`, `portfolio_transactions`, `watchlists`, `watchlist_items`) + RLS + összetett FK + CHECK-ek; RLS-tesztek.
- Portfólió CRUD; tranzakció-űrlap (React Hook Form + Zod, szerveroldalon újravalidálva), az eladás ≤ nyitott pozíció szabállyal.
- Pozíció read model (`GetPortfolioOverview`): tranzakciók + árfolyamok + devizaárfolyamok → domain-képletek → view model.
- Napi portfólióérték-idősor (tranzakciók + `historical_prices` + `fx_rates`) → TWR (P-10), drawdown (P-12), volatilitás (P-13); XIRR (P-11).
- Eloszlás: eszköztípus, ország, szektor, deviza, egyedi súlyok, Top 10 (P-08, P-09); ETF look-through csak tényleges holdings-adattal.
- Grafikonok: Portfolio Value, Performance (indexált vs. benchmark), Asset/Country/Sector/Currency Allocation, Individual Asset Performance, Drawdown; időszakszűrővel.
- Figyelőlista oldal; dashboard valós adatokkal (a DEMO-elemek eltávolítása); beállítások: alapdeviza, bekerülési ár módszere; tranzakciók CSV-exportja.
- AI: pozíció- és portfólióelemzés (csak engedéllyel, relatív adatokkal).

## 3. Miért van szükség erre?

A portfóliómodul köti össze az elemzéseket a felhasználó tényleges befektetéseivel (US-08…US-11). A pénzáramlással korrigált hozam (TWR)
nélkül a befizetések torzítanák a teljesítményt, a devizaátváltás nélkül pedig a több pénznemű portfólió összértéke értelmetlen lenne.

## 4. Előfeltételek

- A Phase 05–10 DONE.
- A portfólió instrumentumai betölthetők (Phase 06), devizaárfolyamok elérhetők.

## 5. Szükséges programok és eszközök

Új csomag nem tervezett (React Hook Form, Recharts, TanStack Query már megvan).

## 6. Új fogalmak magyarázata

| Fogalom | Magyarázat |
|---|---|
| **Read model** | Lekérdezésre optimalizált, számolt nézet (a pozíciók nincsenek külön táblában, a tranzakciókból számolódnak) |
| **Átlagár / FIFO** | Két módszer az eladott darabok bekerülési értékére (P-01, P-02) |
| **TWR / XIRR** | Idősúlyozott (a befizetésektől független) / pénzsúlyozott (a befizetések időzítését is mérő) hozam |
| **Alapdeviza** | A portfólió összesítésének pénzneme (alapértelmezés: HUF) |
| **Összetett idegen kulcs** | Két oszlopból álló hivatkozás (`portfolio_id`, `user_id`) – így tranzakció csak saját portfólióba kerülhet |
| **Look-through** | Az ETF-ek mögötti vállalatok/országok szerinti kitettség |

## 7. A létrehozandó fájlok listája

| Terület | Fájlok |
|---|---|
| Migráció | `supabase/migrations/<ts>_portfolio.sql`, `supabase/tests/rls_portfolio.test.sql` |
| Application | `src/application/use-cases/portfolio/{create-portfolio,record-transaction,delete-transaction,get-portfolio-overview,get-portfolio-performance,export-transactions,get-dashboard,manage-watchlist}.ts` + tesztek |
| Infrastruktúra | `src/infrastructure/db/repositories/{portfolio,transaction,watchlist}-repository.ts` |
| Server Actionök | `src/server/actions/{portfolio,transactions,watchlist,settings}.ts` |
| Útvonalak | `src/app/(app)/portfolio/page.tsx`, `portfolio/[portfolioId]/{page,transactions/page}.tsx`, `src/app/(app)/watchlist/page.tsx`, `src/app/(app)/page.tsx` (valós dashboard), `src/app/api/portfolio/[portfolioId]/export/route.ts` |
| UI | `src/features/portfolio/components/{portfolio-switcher,positions-table,transaction-form,transactions-table,allocation-charts,performance-chart,drawdown-chart,asset-performance-chart}.tsx`, `src/features/watchlist/*`, `src/features/dashboard/*` (a `demo-data.ts` törlése) |

## 8. A fájlok és mappák pontos helye

A [04_SYSTEM_ARCHITECTURE.md 3. fejezet](../04_SYSTEM_ARCHITECTURE.md#3-mappastruktúra-célállapot) szerint.

## 9. Részletes, lépésenkénti útmutató

1. **T-11-01** M06 + RLS-tesztek (B nem olvas, nem ír, nem töröl A adataiban; B nem szúrhat be A portfóliójába).
2. **T-11-02** Portfólió létrehozása, átnevezése, törlése (törlés megerősítéssel; a tranzakciók kaszkádolva törlődnek, ezt a párbeszédablak kiírja).
3. **T-11-03** Tranzakció-űrlap: típusfüggő mezők; a pénznem a jegyzésből jön (felülírható, pl. brókeri devizaszámla esetén, figyelmeztetéssel); az eladás ≤ nyitott pozíció a szerveren is ellenőrizve.
4. **T-11-04** Pozíció read model: a tranzakciók dátum szerint rendezve → `cost-basis` (a profil `cost_basis_method` értéke szerint).
5. **T-11-05** Átváltás alapdevizára (P-14); az árfolyam dátuma a tranzakció/értékelés napja; „előző banki nap” jelölés.
6. **T-11-06** Napi értékidősor + TWR, XIRR. Teljesítménycél: 10 év × 50 pozíció < 1 s a szerveren (mérés).
7. **T-11-07** Eloszlás + look-through.
8. **T-11-08** Kockázat (volatilitás, drawdown a TWR-indexen).
9. **T-11-09** Grafikonok a [09_UI_UX_DESIGN.md 4.4](../09_UI_UX_DESIGN.md#44-portfólió-figyelőlista-összehasonlítás-beállítások) szerint.
10. **T-11-10** Figyelőlista (hozzáadás a részvény-/ETF-oldalról is: a Phase 07 letiltott gombja itt válik működővé).
11. **T-11-11** Dashboard: a DEMO-adat és a DEMO-jelvények eltávolítása, valós KPI-k, figyelmeztetések (koncentráció > 20%, elavult adat, hiányzó holdings).
12. **T-11-12** Beállítások: alapdeviza, módszer; CSV-export (CSV-injekció elleni védelemmel).
13. **T-11-13** Pozíció- és portfólió-AI (csak engedéllyel; relatív adatok).
14. **T-11-14** Tesztek, commit.

## 10. Minden szükséges terminálparancs

```powershell
npx supabase migration new portfolio
npx supabase db reset
npx supabase gen types typescript --local | Out-File -Encoding utf8 src\infrastructure\db\database.types.ts
npx supabase test db
npm run verify
npm run test:e2e
git add .
git commit -m "feat: portfolio management, performance, allocation and real dashboard"
```

## 11. A terminálparancsok részletes magyarázata

A parancsok ismertek. Az `npx supabase db reset` a helyi tesztadatokat törli. Ha már saját adatot vittél fel helyben, előbb exportáld CSV-be.

## 12. A szükséges kód

### 12.1. Tranzakció-séma (vázlat)

```ts
// src/application/dto/transaction-dto.ts
import { z } from 'zod';

const decimalString = z.string().regex(/^\d+(\.\d+)?$/, 'Pozitív számot adj meg');
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const TransactionInputSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('buy'), portfolioId: z.uuid(), listingId: z.uuid(), tradeDate: isoDate, quantity: decimalString, price: decimalString, currency: z.string().length(3), fee: decimalString.default('0'), note: z.string().max(500).optional() }),
  z.object({ type: z.literal('sell'), portfolioId: z.uuid(), listingId: z.uuid(), tradeDate: isoDate, quantity: decimalString, price: decimalString, currency: z.string().length(3), fee: decimalString.default('0'), note: z.string().max(500).optional() }),
  z.object({ type: z.literal('dividend'), portfolioId: z.uuid(), listingId: z.uuid(), tradeDate: isoDate, grossAmount: decimalString, withholdingTax: decimalString.optional(), currency: z.string().length(3), note: z.string().max(500).optional() }),
  z.object({ type: z.literal('fee'), portfolioId: z.uuid(), listingId: z.uuid().optional(), tradeDate: isoDate, grossAmount: decimalString, currency: z.string().length(3), note: z.string().max(500).optional() }),
  z.object({ type: z.enum(['deposit', 'withdrawal']), portfolioId: z.uuid(), tradeDate: isoDate, grossAmount: decimalString, currency: z.string().length(3), note: z.string().max(500).optional() }),
]);
// A dátum nem lehet a jövőben; az eladás mennyiségét a use case a nyitott pozícióhoz méri.
```

### 12.2. Pozíció view model (részlet)

```ts
export interface PositionViewModel {
  listingId: string; name: string; ticker: string; exchangeMic: string;
  quantity: string; averageCost: string; costCurrency: string;
  marketPrice: string | null; marketValueLocal: string | null; marketValueBase: string | null;
  unrealizedGainBase: string | null; weight: string | null;
  fx?: { rate: string; rateDate: string; source: string; isPreviousDay: boolean };
  priceAsOf: string | null; priceStatus: 'fresh' | 'stale' | 'missing';
}
```

## 13. A kód részletes, kezdőknek szóló magyarázata

- A **discriminated union** séma a tranzakciótípushoz igazítja a kötelező mezőket: osztaléknál nincs darabszám, vételnél kötelező az ár.
- A **pozíció** nem tárolt adat: minden megjelenítéskor a tranzakciókból számolódik, így soha nem kerülhet ellentmondásba velük.
- A **`marketValueBase`** `null` lehet, ha nincs árfolyam vagy devizaárfolyam. Ilyenkor a felület „—”-t és az okot mutatja, és az összérték mellé figyelmeztetés kerül („2 pozíció értéke hiányzik”). A hiányzó érték nem 0.

## 14. A komponensek közötti kapcsolat

```text
TransactionForm (Client, RHF+Zod) → Server Action → RecordTransaction (újravalidálás, pozícióellenőrzés) → transaction-repository (RLS)
portfolio/[id]/page.tsx (Server) → GetPortfolioOverview → repository-k (tranzakciók, árak, fx) → domain/portfolio + domain/fx → view model
   → PositionsTable · AllocationCharts · PerformanceChart · DrawdownChart (Client)
Dashboard (Server) → GetDashboard → összesítés minden portfólióra + figyelmeztetések + watchlist + instrument_views
```

## 15. A hibakezelés

| Helyzet | Viselkedés |
|---|---|
| Túlzott eladás | Űrlap- és szerverhiba: „Legfeljebb X db adható el ebből a pozícióból.” |
| Hiányzó ár / devizaárfolyam | A pozíció értéke „—”, az összértéknél figyelmeztetés; a hozamszámítás jelzi a kihagyott pozíciókat |
| XIRR nem konvergál | „Nem számolható” + ok; a TWR ettől még látható |
| Törlés | Megerősítő párbeszédablak; visszavonás nincs (ezt a párbeszédablak kiírja) |

## 16. Tesztelési útmutató

| # | Teszt | Elvárt |
|---|---|---|
| 1 | P-01…P-05 a közös példával (use case szinten) | a 06-os dokumentum értékei |
| 2 | Átlagár vs. FIFO váltás | realizált + nem realizált összege változatlan (535) |
| 3 | Többdevizás portfólió: USD + EUR → HUF | helyes átváltás, árfolyamdátum látszik |
| 4 | TWR befizetéssel (P-10 példa) | 0.21 |
| 5 | RLS (minden új tábla) | pgTAP PASS |
| 6 | E2E: portfólió → vétel → pozíció és nyereség → túlzott eladás elutasítva | PASS |
| 7 | E2E: dashboard nem tartalmaz DEMO-jelvényt valós adat mellett | PASS |
| 8 | Teljesítménymérés: 10 év × 50 pozíció | < 1 s |

## 17. A várt eredmény

A saját portfólió pontos, visszakövethető képe: pozíciók, eredmények, hozamok (egyszerű, TWR, XIRR), eloszlás, kockázat, grafikonok, figyelőlista
és valós adatokra épülő dashboard, az alapdevizában, az árfolyamok dátumával.

## 18. Gyakori hibák és megoldásuk

| Hiba | Megoldás |
|---|---|
| A TWR irreálisan nagy | Ellenőrizd, hogy a befizetéseket alperiódus-határként kezeli-e (P-10) |
| Részvényfelosztás (split) után rossz mennyiség | A `stock_splits` alapján a korábbi tranzakciók mennyiségét és árát korrigálni kell a számításban (az eredeti tranzakció nem módosul) |
| Lassú dashboard | Az értékidősor cache-elése (napi), és csak a megjelenített időszak számolása |

## 19. Ellenőrzőlista

- [ ] M06 + RLS-tesztek.
- [ ] CRUD, tranzakciók, pozíciók, eredmények, osztalék, FX.
- [ ] TWR, XIRR, eloszlás + look-through, kockázat, grafikonok.
- [ ] Figyelőlista, valós dashboard (DEMO eltávolítva), beállítások, CSV-export.
- [ ] Pozíció- és portfólió-AI engedéllyel.
- [ ] Tesztek PASS; teljesítménymérés dokumentálva.

## 20. Definition of Done

FR-PF-01…10, FR-WL-01, FR-DASH-01, FR-SET-01 teljesül; a tesztek ténylegesen PASS státuszúak; az MVP funkcionálisan teljes; `docs/project/` és `CHANGELOG.md` frissítve (MVP-verzió).

## 21. A következő fázis előkészítése

Olvasd el: [PHASE_12_TESTING_AND_QUALITY.md](PHASE_12_TESTING_AND_QUALITY.md) és a [11_SECURITY.md 5. fejezet](../11_SECURITY.md#5-biztonsági-ellenőrzőlista-phase-12-security-review) ellenőrzőlistáját.
