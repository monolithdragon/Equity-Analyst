# PHASE 07 – Stock Analysis (részvényelemző oldalak)

| Mező | Érték |
|---|---|
| Fázis | 07 |
| Státusz | BACKLOG |
| Becsült idő | 15–25 óra |
| Dokumentum állapota | **TERV** – a view model mezői a Phase 06 tényleges repository-ihoz igazodnak |
| Backlog | T-07-01 … T-07-13 |
| Kapcsolódó | FR-STK-01…11 · [09_UI_UX_DESIGN.md 4.2](../09_UI_UX_DESIGN.md#42-részvény-oldal-stocksinstrumentid) |

## 1. Fázis célja

A részvények részletes elemzőoldala nyolc adatfüllel (Áttekintés, Pénzügyi kimutatások, Növekedés, Profitabilitás, Mérleg, Cash flow, Értékeltség és a DCF helye),
táblázatokkal, grafikonokkal, képletmagyarázattal, forrásjelöléssel és devizaátváltással. A DCF-fül a Phase 08-ban, a Minőségi elemzés és az AI-fül a Phase 10-ben telik meg.

## 2. Mit fogunk elkészíteni?

- `GetStockAnalysis` use case: a tárolt adatokból a domain-képletekkel számolt, **megjelenítésre kész view model** (értékek szövegként, státusz, ok, képlet-ID, provenance).
- `src/app/(app)/stocks/[instrumentId]/layout.tsx` (fejléc + fülek) és a fülek oldalai.
- Fejléc: név, ticker, tőzsde, pénznem, ár, napi változás, lefedettségi szint, frissesség, „Frissítés”, „Figyelőlistára” és „Portfólióhoz” gomb (az utóbbi kettő a Phase 11-ig letiltva, magyarázattal).
- Táblázatok: éves / negyedéves / TTM váltó; oszlopok = időszakok.
- Grafikonok: árfolyam (időszakszűrővel), csoportosított oszlop (Revenue/Gross Profit/Net Income), margin-trend vonalak, növekedési divergáló oszlop.
- `FormulaInfo` popover (képlet + tényleges bemenetek), részletes `ProvenanceBadge` popover.
- Részvénylista (`/stocks`): az elemzett részvények + „Legutóbb elemzett” (`instrument_views`).

## 3. Miért van szükség erre?

Ez a termék egyik fő értéke (US-03). A view model réteg biztosítja, hogy a komponensek ne számoljanak (a követelmény szerint tilos), és hogy minden szám visszakövethető legyen.

## 4. Előfeltételek

- A Phase 06 DONE; legalább egy 1. és egy 2. lefedettségi szintű részvény betöltve.
- A Phase 03 komponensei (`ValueWithStatus`, `ChartContainer` stb.).

## 5. Szükséges programok és eszközök

Új csomag nem tervezett (Recharts, shadcn Tabs/Popover/Table már megvan).

## 6. Új fogalmak magyarázata

| Fogalom | Magyarázat |
|---|---|
| **View model** | A megjelenítéshez előkészített, „buta” adatcsomag: a komponens csak kiírja, nem számol |
| **Dinamikus útvonal `[instrumentId]`** | A szögletes zárójeles mappanév változó része az URL-nek (pl. `/stocks/3f2a…`) |
| **Beágyazott layout** | A `stocks/[instrumentId]/layout.tsx` a fejlécet és a füleket adja minden fül oldala köré |
| **Popover** | Kattintásra megjelenő kis információs ablak |
| **TTM** | Utolsó 12 hónap: négy negyedév összege (X-14) |

## 7. A létrehozandó fájlok listája

| Terület | Fájlok |
|---|---|
| Application | `src/application/use-cases/get-stock-analysis.ts` (+ teszt), `src/application/dto/stock-analysis-view-model.ts` |
| Útvonalak | `src/app/(app)/stocks/page.tsx`, `stocks/[instrumentId]/{layout.tsx,page.tsx,loading.tsx,error.tsx,not-found.tsx}`, `stocks/[instrumentId]/{financials,growth,profitability,balance-sheet,cash-flow,valuation,dcf,quality,ai}/page.tsx` |
| Feature | `src/features/stock-analysis/components/{stock-header,stock-tabs,statement-table,period-toggle,metric-grid,price-chart,statement-bar-chart,margin-trend-chart,growth-chart}.tsx` |
| Közös | `src/components/data-display/{formula-info,coverage-tier-badge,stale-data-banner,heatmap-table}.tsx` |

## 8. A fájlok és mappák pontos helye

A fülek URL-jei a [04_SYSTEM_ARCHITECTURE.md 3. fejezet](../04_SYSTEM_ARCHITECTURE.md#3-mappastruktúra-célállapot) szerint; a fülek felirata magyar (lásd [09_UI_UX_DESIGN.md 4.2](../09_UI_UX_DESIGN.md#42-részvény-oldal-stocksinstrumentid)).

## 9. Részletes, lépésenkénti útmutató

1. **T-07-01** View model + use case + unit teszt (helyettesített repository-val): a közös példavállalat adataiból a 06-os dokumentum értékei jönnek ki.
2. **T-07-02** Layout: fejléc + fülek (shadcn `Tabs` linkként, aktív fül az URL alapján); `notFound()` érvénytelen ID-nél.
3. **T-07-03 … T-07-09** Fülek a [09_UI_UX_DESIGN.md 4.2](../09_UI_UX_DESIGN.md#42-részvény-oldal-stocksinstrumentid) táblázata szerint; minden mutató `ValueWithStatus` + `FormulaInfo`.
4. **T-07-10** `FormulaInfo`: név, leírás, képlet, a tényleges bemenetek (formázva), forrás.
5. **T-07-11** Árfolyamgrafikon: időszakválasztó (1H … Max – csak azok aktívak, amelyekhez van adat), tooltip, táblázat nézet.
6. **T-07-12** `/stocks` lista + legutóbb elemzettek (oldalmegnyitáskor upsert az `instrument_views` táblába).
7. **T-07-13** Komponens- és E2E-tesztek, commit.

## 10. Minden szükséges terminálparancs

```powershell
npm run dev
npm run verify
npm run test:e2e
npm run build
git add .
git commit -m "feat: stock analysis pages with traceable metrics"
```

## 11. A terminálparancsok részletes magyarázata

A parancsok a korábbi fázisokból ismertek. Az új útvonalak a `npm run build` kimenetében `ƒ` (dinamikus) jelöléssel jelennek meg, mert bejelentkezéstől és adatbázistól függenek.

## 12. A szükséges kód

### 12.1. View model – egy mutató

```ts
// src/application/dto/stock-analysis-view-model.ts (részlet)
export interface MetricViewModel {
  formulaId: string;                // pl. 'S-12'
  label: string;                    // 'P/E'
  value: string | null;             // formázatlan decimális szöveg; a formázás a komponensben (lib/format)
  unit: 'currency' | 'ratio' | 'multiple' | 'currency_per_share' | 'shares';
  currency?: string;
  status: 'actual' | 'estimate' | 'derived' | 'user_input' | 'missing' | 'not_meaningful';
  reasonHu?: string;                // pl. 'Negatív EPS mellett a P/E nem értelmezhető'
  inputs: Array<{ label: string; value: string | null; source?: string }>;
  provenance?: { source: string; asOf: string; fetchedAt: string; quality: 'A' | 'B' | 'C' | 'D' };
  fxNote?: { originalValue: string; originalCurrency: string; rate: string; rateDate: string; source: string };
}
```

### 12.2. Fül-oldal minta (Server Component)

```tsx
// src/app/(app)/stocks/[instrumentId]/valuation/page.tsx – vázlat
export default async function ValuationPage({ params }: { params: Promise<{ instrumentId: string }> }) {
  const { instrumentId } = await params;                      // Next.js 15+: a params Promise
  const analysis = await createContainer().getStockAnalysis.execute({ instrumentId, section: 'valuation' });
  return <MetricGrid metrics={analysis.valuation} />;        // a komponens csak megjelenít
}
```

## 13. A kód részletes, kezdőknek szóló magyarázata

- A **`MetricViewModel`** mindent tartalmaz, ami a megjelenítéshez kell: az értéket, az állapotát, a hiány okát, a képlet bemeneteit és a forrást. A komponens ebből kirajzol, de **nem számol**.
- Az érték **formázatlan decimális szövegként** érkezik. A formázást (`1 234,56`) a `lib/format` végzi, így a formátum mindenhol egyforma.
- A **`params`** a Next.js 15+ verziókban Promise, ezért `await` kell (a fázis elején a Next.js 16 dokumentációjával ellenőrizendő).

## 14. A komponensek közötti kapcsolat

```text
stocks/[instrumentId]/layout.tsx → StockHeader, StockTabs
   └─ <fül>/page.tsx (Server) → container.getStockAnalysis → repository-k → domain-képletek → view model
          └─ MetricGrid / StatementTable / *Chart (Client a grafikonoknál) → ValueWithStatus, FormulaInfo, ProvenanceBadge → lib/format
```

## 15. A hibakezelés

- Érvénytelen vagy nem létező `instrumentId` → `not-found.tsx`.
- Ha egy szakasz adata hiányzik (pl. EU-részvény negyedéves adat nélkül) → a táblázat helyett `EmptyState` („A forrás nem közöl negyedéves adatot – éves nézet elérhető”).
- Elavult adat → `StaleDataBanner` a fejlécben.
- Pénznemeltérés átváltás nélkül → „Nem számolható – hiányzó devizaárfolyam” (`CURRENCY_MISMATCH`).

## 16. Tesztelési útmutató

| # | Teszt | Elvárt |
|---|---|---|
| 1 | `GetStockAnalysis` a közös példavállalattal | a 06-os dokumentum értékei |
| 2 | Negatív EPS → P/E „N/É” | komponensteszt PASS |
| 3 | Hiányzó mező → „—”, nem 0 | komponensteszt PASS |
| 4 | Eltérő kimutatás- és kereskedési deviza → `fxNote` megjelenik | unit + komponens PASS |
| 5 | E2E (fixture): részvényoldal minden füle betölt, a P/E ⓘ popover a bemeneteket mutatja | PASS |

## 17. A várt eredmény

Teljes részvényelemzés a betöltött instrumentumokra, minden mutató visszakövethető (képlet, bemenetek, forrás, dátum), a hiányok egyértelműen jelölve.

## 18. Gyakori hibák és megoldásuk

| Hiba | Megoldás |
|---|---|
| `params.instrumentId` undefined | A `params`-ot `await`-tel kell kiolvasni |
| Recharts „window is not defined” | A grafikon komponensből hiányzik a `'use client'` |
| Lassú oldal | Ellenőrizd, hogy a fülek csak a saját szakaszukat kérik-e le (`section` paraméter) |

## 19. Ellenőrzőlista

- [ ] Mind a 8 adatfül működik; a DCF/Minőség/AI fül helyőrzővel (a fázis megjelölésével).
- [ ] Minden mutatóhoz `FormulaInfo` és provenance.
- [ ] Éves/negyedéves/TTM váltó.
- [ ] Devizaátváltási jelölés.
- [ ] Tesztek PASS.

## 20. Definition of Done

A 19. fejezet teljesül, a komponensekben nincs pénzügyi számítás (kódreview), a tesztek ténylegesen PASS státuszúak, `docs/project/` frissítve.

## 21. A következő fázis előkészítése

Olvasd el: [PHASE_08_VALUATION_DCF.md](PHASE_08_VALUATION_DCF.md) és a [06_FINANCIAL_FORMULAS.md 5. fejezet](../06_FINANCIAL_FORMULAS.md#5-dcf-modell--teljes-leírás).
