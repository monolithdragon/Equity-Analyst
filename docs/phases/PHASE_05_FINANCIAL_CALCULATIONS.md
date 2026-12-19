# PHASE 05 – Financial Calculations (pénzügyi motor és unit tesztek)

| Mező | Érték |
|---|---|
| Fázis | 05 |
| Státusz | **DONE** (2026-12-19) |
| Becsült idő | 15–25 óra |
| Dokumentum állapota | **VÉGREHAJTVA** – a tényleges megvalósítás eltérései a 18. fejezet végén („Végrehajtási eltérések”); döntés: [ADR-0015](../adr/ADR-0015-financial-engine-api.md) |
| Backlog | T-05-01 … T-05-12 |

## 1. Fázis célja

A teljes pénzügyi számítómotor elkészítése a `src/domain` rétegben: 50 részvény- (S), 27 ETF- (E), 14 portfólió- (P) és 15 kiegészítő (X) képlet,
DCF-motor, szenzitivitás, szcenáriók, devizaátváltás. Mindegyik `CalcResult`-ot ad vissza, és mindegyikhez előre kiszámolt unit tesztek tartoznak.

## 2. Mit fogunk elkészíteni?

- `src/domain/formulas/registry.ts`: mind a 106 képlet metaadata (ID, magyar név, angol rövidítés, leírás, képlet szövege, mértékegység, kód helye).
- `general/`, `stock/`, `etf/`, `dcf/`, `portfolio/` modulok, valamint a `src/domain/fx/` és a `src/domain/financials/ttm.ts`.
- Táblázatvezérelt (`it.each`) unit tesztek minden képlethez, a 7 kötelező kategóriában.
- Lefedettség: domain ≥ 95% sor, ≥ 90% ág.

## 3. Miért van szükség erre?

Ez az alkalmazás szíve. Minden megjelenített mutató és az AI-elemzés is ebből a motorból dolgozik. Ha egy képlet hibás, minden rá épülő elemzés hibás lesz.
Mivel a motor tiszta TypeScript, UI és adatbázis nélkül, gyorsan és teljesen tesztelhető.

## 4. Előfeltételek

- A Phase 04 DONE (`D`, `dec`, `CalcResult`, `Money`, `Unit` elkészült).
- A [06_FINANCIAL_FORMULAS.md](../06_FINANCIAL_FORMULAS.md) elolvasva.
- **T-05-01:** a tesztértékek független újraszámolása táblázatkezelővel. Eltérés esetén előbb a dokumentumot kell javítani, csak utána jöhet a kód.

## 5. Szükséges programok és eszközök

Új csomag nem kell (Decimal.js, Vitest már megvan). Táblázatkezelő (Excel vagy LibreOffice Calc) a T-05-01-hez.

## 6. Új fogalmak magyarázata

| Fogalom | Magyarázat |
|---|---|
| **TDD** | Teszt-először fejlesztés: előbb a (bukó) teszt, aztán a kód, amely zöldre váltja |
| **Táblázatvezérelt teszt** | Egy teszt sok bemenet–elvárt eredmény párral (`it.each([...])`) |
| **Tulajdonságteszt** | Általános szabály ellenőrzése sok esetre (pl. „r növelésével a DCF-érték csökken”) |
| **Newton–Raphson módszer** | Iteratív egyenletmegoldás (XIRR); ha nem konvergál, felezéses módszer a tartalék |
| **Tűrés (tolerance)** | Megengedett eltérés két szám között (pl. 1e-9) |

## 7. A létrehozandó fájlok listája

| Modul | Fájlok | Képletek |
|---|---|---|
| Regiszter | `src/domain/formulas/registry.ts`, `formula-id.ts` | mind |
| Általános | `general/time-value.ts`, `cagr.ts`, `returns.ts`, `statistics.ts` | S-33…36, S-49, S-50, E-01, E-02, E-04, E-09…11, E-13, X-11, X-12 |
| Részvény | `stock/ownership.ts`, `profitability.ts`, `growth.ts`, `balance-sheet.ts`, `cash-flow.ts`, `valuation.ts`, `roic.ts`, `expected-return.ts` | S-01…32, S-45…48, X-01…06, X-15 |
| ETF | `etf/costs.ts`, `concentration.ts`, `tracking.ts`, `total-return.ts`, `savings-plan.ts` | E-03, E-05…08, E-12, E-14…27, X-13 |
| DCF | `dcf/types.ts`, `dcf-engine.ts`, `sensitivity.ts`, `scenarios.ts`, `cash-flow-bases.ts`, `discount-rates.ts` | S-37…44, X-07…10 |
| Portfólió | `portfolio/positions.ts`, `cost-basis.ts`, `performance.ts`, `allocation.ts`, `risk.ts` | P-01…13 |
| Deviza | `src/domain/fx/fx-conversion.ts` | P-14 |
| Kimutatás | `src/domain/financials/ttm.ts` | X-14 |
| Tesztek | minden modul mellett `*.test.ts` | |

## 8. A fájlok és mappák pontos helye

`src/domain/formulas/<csoport>/<modul>.ts` és a mellette lévő `<modul>.test.ts` (a [04_SYSTEM_ARCHITECTURE.md 3. fejezet](../04_SYSTEM_ARCHITECTURE.md#3-mappastruktúra-célállapot) szerint).

## 9. Részletes, lépésenkénti útmutató

1. **T-05-01** Tesztértékek újraszámolása a táblázatkezelőben; az eredmény (egyezik / eltér) bekerül a `DEVELOPMENT_LOG.md`-be.
2. **T-05-02** `registry.ts`: a képletek metaadatai. A `FormulaId` típus (`'S-01' | … | 'X-15'`) a regiszterből származik.
3. **T-05-03 … T-05-11** Modulonként: (a) teszt a 06-os dokumentum „Teszt” sorából + a 7 kategória, (b) a függvény, (c) `npm run test:watch` zöld, (d) commit modulonként (`feat(domain): …`).
4. **T-05-08 DCF:** a [06_FINANCIAL_FORMULAS.md 5. fejezet](../06_FINANCIAL_FORMULAS.md#5-dcf-modell--teljes-leírás) szerint; a módszerek (FCFF/FCFE/egyszerűsített) **típusszinten** is elválnak (`method` diszkriminátor).
5. **T-05-09 Portfólió:** a tranzakcióktól a pozícióig tiszta függvényekkel (a bemenet rendezett tranzakciólista, a kimenet pozíciók + realizált eredmény).
6. **T-05-12** `npm run test:coverage` → domain-küszöbök; a küszöb a `vitest.config.mts`-ben `thresholds` beállítással kerül rögzítésre.

## 10. Minden szükséges terminálparancs

```powershell
npm run test:watch                     # fejlesztés közben
npx vitest run src/domain              # csak a domain tesztjei
npm run test:coverage                  # lefedettség (coverage\index.html)
npm run verify
git add src/domain
git commit -m "feat(domain): stock profitability formulas S-02..S-08"
```

## 11. A terminálparancsok részletes magyarázata

| Parancs | Magyarázat |
|---|---|
| `npm run test:watch` | Mentéskor automatikusan újrafuttatja az érintett teszteket |
| `npx vitest run src/domain` | Csak a megadott mappa tesztjeit futtatja |
| `npm run test:coverage` | Megmutatja, a kód hány százalékát érintették a tesztek |

## 12. A szükséges kód

### 12.1. Minta: növekedési ráta (S-09/S-10/S-11 közös)

```ts
// src/domain/formulas/stock/growth.ts
import { type Dec, D } from '@/domain/shared/decimal';
import { type CalcResult, failure, success } from '@/domain/shared/calc-result';

export type GrowthContext = 'TURNAROUND' | 'LOSS_NARROWED' | 'LOSS_WIDENED';

export function growthRate(formulaId: 'S-09' | 'S-10' | 'S-11', current: Dec | null, previous: Dec | null): CalcResult<Dec> {
  const inputs = { current: current?.toFixed() ?? null, previous: previous?.toFixed() ?? null };
  if (current === null || previous === null) {
    return failure(formulaId, 'MISSING_INPUT', 'Hiányzik az aktuális vagy az előző időszak értéke.', inputs);
  }
  if (previous.lte(0)) {
    const context: GrowthContext = current.gt(0) ? 'TURNAROUND' : current.gt(previous) ? 'LOSS_NARROWED' : 'LOSS_WIDENED';
    return failure(formulaId, 'NEGATIVE_BASE', 'Nem pozitív kiinduló értékből a növekedési százalék félrevezető.', inputs, context);
  }
  return success(formulaId, current.minus(previous).div(previous), 'ratio', inputs);
}
```

```ts
// src/domain/formulas/stock/growth.test.ts (részlet)
import { describe, expect, it } from 'vitest';
import { dec } from '@/domain/shared/decimal';
import { growthRate } from './growth';

describe('S-10 Revenue Growth', () => {
  it('800 → 1000 = 0.25', () => {
    const result = growthRate('S-10', dec('1000'), dec('800'));
    expect(result.ok && result.value.toFixed()).toBe('0.25');
  });
  it.each([
    ['0.5', '-1', 'TURNAROUND'],
    ['-0.5', '-1', 'LOSS_NARROWED'],
    ['-2', '-1', 'LOSS_WIDENED'],
  ])('negatív bázis: %s / %s → %s', (current, previous, context) => {
    const result = growthRate('S-10', dec(current), dec(previous));
    expect(result).toMatchObject({ ok: false, reason: 'NEGATIVE_BASE', context });
  });
  it('hiányzó adat nem 0', () => {
    expect(growthRate('S-10', null, dec('800'))).toMatchObject({ ok: false, reason: 'MISSING_INPUT' });
  });
});
```

### 12.2. DCF-motor – típusterv

```ts
// src/domain/formulas/dcf/types.ts
export type DcfMethod = 'fcff' | 'fcfe' | 'simplified_fcf';
export type SimplifiedTreatment = 'as_fcff' | 'as_fcfe';

export interface DcfAssumptions {
  method: DcfMethod;
  simplifiedTreatment?: SimplifiedTreatment;   // csak simplified_fcf esetén kötelező
  baseCashFlow: Dec;
  growthRates: readonly [Dec, Dec, Dec];      // 3 éves explicit előrejelzés
  discountRate: Dec;                          // WACC (fcff) vagy Ke (fcfe)
  terminalGrowth: Dec;
  netDebt: Dec | null;                        // fcff-nél kötelező
  minorityInterest: Dec | null;
  preferredEquity: Dec | null;
  dilutedShares: Dec;
  currentPrice: Dec | null;
}

export interface DcfResult {
  projectedCashFlows: Dec[]; presentValues: Dec[]; pvExplicit: Dec;
  terminalValue: Dec; pvTerminalValue: Dec;
  enterpriseValue: Dec | null;                // fcfe-nél null
  equityValue: Dec; intrinsicPerShare: Dec; marginOfSafety: Dec | null;
  terminalValueShare: Dec | null;
}
// runDcf(assumptions): CalcResult<DcfResult>
```

### 12.3. XIRR – algoritmusvázlat

```text
1. Ellenőrzés: legalább egy negatív és egy pozitív pénzáram → különben INVALID_INPUT.
2. f(x) = Σ CF_i / (1+x)^(t_i), t_i = (d_i − d_0) / 365.
3. Newton: x_{k+1} = x_k − f(x_k)/f'(x_k), kezdőérték 0.1, legfeljebb 100 lépés, |f| < 1e-10 → kész.
4. Ha divergál vagy x ≤ −1 → felezés a [−0.9999, 10] intervallumon (előjelváltás esetén).
5. Ha egyik sem konvergál → NO_CONVERGENCE.
```

### 12.4. Regiszter-bejegyzés formája

```ts
{
  id: 'S-12',
  nameHu: 'Árfolyam/nyereség',
  abbreviation: 'P/E',
  descriptionHu: 'Hányszorosát fizetik a befektetők az egy részvényre jutó éves nyereségnek.',
  formulaText: 'P/E = Ár / EPS (TTM, hígított)',
  unit: 'multiple',
  module: 'stock/valuation.ts#priceToEarnings',
}
```

## 13. A kód részletes, kezdőknek szóló magyarázata

- A **`growthRate`** először megnézi, van-e adat. Ha nincs, `MISSING_INPUT`-ot ad, és nem számol 0-val. Utána ellenőrzi a bázist: negatív vagy nulla bázisból számolt százalék félrevezető volna (pl. −1-ről 0,5-re „−150%” jönne ki), ezért szöveges címkét ad vissza (`TURNAROUND`). A Decimal-műveletek: `minus` (kivonás), `div` (osztás), `lte` (kisebb vagy egyenlő), `gt` (nagyobb).
- A **teszt** a dokumentum előre kiszámolt értékeit hasonlítja össze **szövegként** (`toFixed()`), mert így nincs lebegőpontos bizonytalanság.
- A **DCF-típusok** úgy készülnek, hogy a módszerek ne keveredhessenek: FCFE-nél nincs `enterpriseValue`, és a nettó adósság nem vonódik le.
- A **regiszter** egyetlen helyen írja le minden képlet nevét és jelentését. Ebből készül a felület ⓘ súgója és az AI-pillanatkép neve is.

## 14. A komponensek közötti kapcsolat

```text
registry.ts ──► FormulaInfo (UI, Phase 07) · AI-pillanatkép (Phase 10)
general/* ◄── stock/* · etf/* · portfolio/* · dcf/*
dcf/* ──► DCF fül (Phase 08, a böngészőben is fut)
portfolio/* + fx/* ──► portfólió read model (Phase 11)
financials/ttm.ts ──► GetStockAnalysis (Phase 07)
```

## 15. A hibakezelés

- Várható hibánál nincs kivétel, hanem `CalcResult` hiba okkal. Kivételt csak programozói hiba (pl. hibás típusú bemenet) dob.
- Pénznemeltérés → `CURRENCY_MISMATCH`; az átváltás a hívó felelőssége (P-14).
- Az összes figyelmeztetés kódja és magyar szövege a regiszter mellett, egy listában szerepel (pl. `TERMINAL_VALUE_DOMINATES`).

## 16. Tesztelési útmutató

| Ellenőrzés | Elvárt |
|---|---|
| Minden S/E/P/X képlet „Teszt” sora | PASS, pontos szöveges egyezés vagy ≤ 1e-9 relatív eltérés |
| 7 kategória képletenként (normál, nulla, negatív, hiányzó, hibás, szélsőséges, kerekítés) | PASS |
| DCF ellenőrzött példa (`199/7`) és `r ≤ g` | PASS |
| Szenzitivitás monotonitása | PASS |
| P-03: realizált + nem realizált = 535 mindkét módszerrel | PASS |
| XIRR: konvergencia, előjelváltás hiánya, `NO_CONVERGENCE` | PASS |
| Lefedettség | domain ≥ 95% sor, ≥ 90% ág |

## 17. A várt eredmény

Egy teljesen tesztelt, UI-tól független pénzügyi motor. A `npm run test` több száz tesztet futtat zölden, a lefedettségi küszöbök teljesülnek.

## 18. Gyakori hibák és megoldásuk

| Hiba | Megoldás |
|---|---|
| `expected '0.25' to be '0.2500'` | A `toFixed()` paraméter nélkül nem tesz felesleges nullát; a tesztben ugyanazt a formát használd |
| Natív számmal összehasonlítás (`toBe(0.1)`) | Tilos pénzügyi értékre; használj `toFixed()`-et vagy tűrést |
| `pow` tört kitevővel lassú vagy pontatlan | A Decimal.js `pow` tört kitevőnél a beállított pontosságig pontos; nagy ismétlésszámnál a teszt futásidejét figyeld |
| A DCF-teszt kicsit eltér | Ellenőrizd, hogy nincs-e köztes kerekítés (`toDecimalPlaces`) a láncban |

**Végrehajtási eltérések (2026-12-19, tény):**

| # | Terv | Tényleges | Ok |
|---|---|---|---|
| 1 | T-05-01: újraszámolás táblázatkezelővel | Python-szkript (`fractions` pontos törtek + 50 jegyű `decimal`), a projekten kívül, a munkamenet ideiglenes mappájában | Független eszköz, nem a Decimal.js; 138 érték géppel ellenőrizhető. Kézi Excel-ellenőrzés opcionálisan pótolható |
| 2 | 12.1: `growthRate(…, current: Dec, previous: Dec)` | Pénzösszeg-bemenet `Money` (a pénznem-ellenőrzéssel); arány- és darabszám-bemenet `Dec` | 0/6. szabály: eltérő pénznem → `CURRENCY_MISMATCH` ([ADR-0015](../adr/ADR-0015-financial-engine-api.md)) |
| 3 | 12.1: `TO_LOSS` a kontextuscímkék között | `TO_LOSS` sikeres eredmény + figyelmeztetés | A 06-os dokumentum szerint ez érvényes negatív növekedés (a dokumentum pontosítva) |
| 4 | 12.2: `growthRates: readonly [Dec, Dec, Dec]`, `netDebt` minden módszernél | `growthRates`: 1–10 elemű lista (alapértelmezés 3); a módszer diszkriminált unió (`fcff` / `fcfe` / `simplified_fcf` + `simplifiedTreatment`), FCFE-nél nincs nettóadósság-mező; + `currency` mező | Az S-37 „N = 3 alapértelmezés”-t ír; a módszerek típusszintű elválasztása (9. fejezet 4. pont) |
| 5 | 12.2: `terminalValueShare: Dec \| null` | `Dec` (mindig van) | `CF_N > 0` és `g_t > −1` miatt a teljes jelenérték mindig pozitív |
| 6 | 7. fejezet: `FormulaId` a regiszterből | `formulas/formula-id.ts` 106 elemű `as const` lista → `FormulaId` unió; a `shared/calc-result.ts` ezt használja (`import type`) | Elírt azonosító fordítási hiba; a regiszter-teszt a listát és a kódhelyeket is ellenőrzi |
| 7 | – | `formulas/calc-helpers.ts` (bemenetleírás, hiányzó adat, pénznem, nevezőszabályok, `sumWithReported`), `formulas/warnings.ts` (26 figyelmeztetés), `formulas/test-helpers.ts`, `dcf/test-fixtures.ts`, `portfolio/test-fixtures.ts`, `portfolio/types.ts` | Ismétlődő ellenőrzések egy helyen; a tesztsegédek a lefedettségből kimaradnak |
| 8 | 7. fejezet: az E-12 az `etf/` csoportban | `portfolio/allocation.ts → weights()` | A 06-os dokumentum „Kód” sora szerint |
| 9 | – | „A közölt érték az elsődleges”: S-02, S-04, S-06, S-16, S-17, S-22 opcionális `reported` paraméterrel, > 0,5% eltérés → `REPORTED_VALUE_DIFFERS` | A 06-os dokumentum S-02, S-04, S-06, S-16, S-22 szabálya |
| 10 | P-01: `Σ vételek / Σ darab` | Folyamatos (gördülő) átlagár; FIFO-nál a megmaradt tételek átlaga | „Eladás az átlagárat nem változtatja” – eladás utáni vételnél a szó szerinti képlet hibás lenne (a dokumentum pontosítva) |
| 11 | 5.5: Bear/Bull „növekedés ±50%” | `g_t ∓ 0,5 × \|g_t\|` | Negatív növekedésnél is a Bear legyen a rosszabb (a dokumentum pontosítva) |
| 12 | – | + `buildPosition()` (P-01…P-04 egyben), `twrIndexSeries()`, `periodReturnForRange()` / `rangeStartDate()` / `findStartObservation()` (X-11), `clampForecastGrowth()` (5.2), `selectRate()` (P-14, ≤ 5 napos visszalépés), `intrinsicValuePerShare()` | A 9. fejezet 5. pontja (tranzakciótól a pozícióig) és a 06-os dokumentum szabályai |
| 13 | 10. fejezet: commit modulonként | Egy commit a fázis végén – csak a felhasználó jóváhagyásával | A `CLAUDE.md` szerint commithoz kifejezett jóváhagyás kell |
| 14 | TDD (előbb piros teszt) | A tesztek modulonként a kóddal együtt készültek; minden teszt lefutott, a hibás elvárásokat független számolással javítottam | Őszinte jelölés: nem szigorú TDD-sorrend |
| 15 | – | `vitest.config.mts`: `thresholds` a `src/domain/**`-re (95% sor / 90% ág); a `test-helpers.ts` / `test-fixtures.ts` kimarad | T-05-12 |

## 19. Ellenőrzőlista

- [x] T-05-01 újraszámolás dokumentálva (138 érték, 0 valódi eltérés – `DEVELOPMENT_LOG.md`).
- [x] A regiszter 106 bejegyzést tartalmaz (S 50, E 27, P 14, X 15) – teszt ellenőrzi, a kódhelyekkel együtt.
- [x] Minden képlet implementálva és tesztelve.
- [x] A lefedettségi küszöbök a konfigurációban rögzítve és teljesülnek (domain: 99,7% sor, 98,51% ág).
- [x] `npm run verify` PASS.

## 20. Definition of Done

Minden képlet a dokumentált viselkedéssel működik, a tesztek ténylegesen PASS státuszúak, a [06_FINANCIAL_FORMULAS.md](../06_FINANCIAL_FORMULAS.md) esetleges javításai rögzítve, `docs/project/` frissítve, fáziszáró összefoglaló kész.

## 21. A következő fázis előkészítése

- Regisztrálj ingyenes API-kulcsot: Alpha Vantage, FMP, Twelve Data, OpenFIGI; a kulcsokat **te** írod a `.env.local`-ba.
- Állítsd be a `SEC_USER_AGENT` értékét (`EquityAnalyst <saját e-mail>`).
- Olvasd el a [07_DATA_SOURCES.md](../07_DATA_SOURCES.md) 6. fejezetét (ellenőrzési protokoll).
