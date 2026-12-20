# PHASE 07 – Stock Analysis (részvényelemző oldalak)

| Mező | Érték |
|---|---|
| Fázis | 07 |
| Státusz | DONE (2026-12-20) |
| Becsült idő | 15–25 óra |
| Dokumentum állapota | **TERV** – a view model mezői a Phase 06 tényleges repository-ihoz igazodnak |
| Backlog | T-07-01 … T-07-15 |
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
| Lassú oldal | Ellenőrizd, hogy a fülek csak a saját szakaszukat kérik-e le (szakaszonkénti metódus) |

**Végrehajtási eltérések (2026-12-20, tény):**

| # | Terv | Tényleges | Ok |
|---|---|---|---|
| 1 | `getStockAnalysis.execute({ instrumentId, section })` (12.2) | Szakaszonkénti metódusok: `header`, `overview`, `financials(id, FY\|Q\|TTM)`, `growth`, `profitability`, `balanceSheet` (FY\|Q), `cashFlow(id, FY\|Q\|TTM)`, `valuation`; a `getContainer()` aszinkron (ADR-0016) | Szakaszonként eltérő visszatérési típus és időszakválasztó – így szigorúan típusos |
| 2 | `MetricViewModel` (12.1) | `MetricView` (`src/application/dto/stock-analysis-view-model.ts`): + `formula` (név, leírás, képletszöveg a regiszterből), `reason`, `context`, `warnings`, `basisHu`; `fxNotes` lista; a provenance-ben `lineSource` (pl. `us-gaap:Revenues`) | A `FormulaInfo` popover és az FR-STK-10 visszakövethetősége a view modelből, a komponens a domaint nem hívja |
| 3 | – | Új domain-segédek: `domain/financials/dividends.ts` (`trailingDividendsPerShare`, az S-32 TTM-bemenete; új figyelmeztetés: `NO_DIVIDENDS_IN_LAST_12_MONTHS`) és `domain/financials/price-range.ts` (52 hetes sáv) | Pénzügyi számítás csak a domainben |
| 4 | Forgalmi kimutatásérték átváltása időszaki átlagárfolyamon (06 – 0.6. szabály) | Az időszak végnapi ECB-árfolyamán (állományi és forgalmi tételnél is), az `fxNotes`-ban jelölve | Átlagárfolyam-idősor nincs tárolva; ELLENŐRIZENDŐ, kell-e átlag (külön feladat) |
| 5 | P/E alapja „TTM hígított EPS” | TTM, ha 4 egymást követő negyedévből számolható; különben a legutóbbi FY, a bázis feliratával („FY 2025 (TTM nem számolható)”) | Az AAPL SEC-adataiban nincs Q4 (azt a 10-K fedi) → X-14 nem számolható |
| 6 | Nettó eredmény és EPS: „közölt az elsődleges, 0,5%-os ellenőrzéssel” | Nettó eredmény (S-06) és EPS (S-08): közölt érték → `actual`, a képlet metaadatával; hiányában a domain számol (`derived`), eltérés-ellenőrzés nélkül. A bruttó/üzemi eredmény és az eszköz/kötelezettség (S-02/S-04/S-16/S-17) a `sumWithReported` ellenőrzésével | A forrás részsorai (kisebbségi részesedés, kamatbevétel) nem teljesek → a nettó eredménynél hamis eltérés-figyelmeztetés lenne |
| 7 | Lefedettségi szint | 1: A minőségű éves + negyedéves kimutatás · 2: van kimutatás · 3: csak árfolyam | Működési definíció a meglévő adatokból |
| 8 | Profitabilitás negyedéves nézetben | Csak árrések; ROIC/ROE/ROA csak éves nézetben | A negyedéves megtérülés nem évesített – félrevezető lenne |
| 9 | Fülek: shadcn `Tabs` linkként | Saját `<nav>` linkekkel (`stock-tabs.tsx`), aktív fül `aria-current="page"` | A Radix Tabs kliensállapotot kezel; a linkes fülsor könyvjelzőzhető, és a „Vissza” gomb is működik |
| 10 | `[instrumentId]/not-found.tsx` | + `stocks/not-found.tsx` | A layout `notFound()`-ját a felette lévő szegmens határa kapja el |
| 11 | – | Az Áttekintés fül a T-07-03-ig a Phase 06 összefoglalóját mutatja, saját fejléc nélkül (`showHeader={false}`); a többi fül helyőrző a feladat / fázis megnevezésével | Fokozatos átállás, a fülek linkjei ne adjanak 404-et |
| 13 | Áttekintés: „alapadatok kártyarácsban, árfolyamgrafikon” | Kártyarács + cégprofil; az árfolyamgrafikon a T-07-11-ben kerül ide. A Phase 06 jegyzés-táblázata (`InstrumentOverviewView`) a részvényoldalról kikerült, csak az ETF-oldal használja (Phase 09-ig) | A fejléc az elsődleges jegyzést mutatja; minden instrumentumnak jelenleg egy jegyzése van |
| 14 | FR-STK-01: szektor, iparág, béta, float | „—” okkal („Nincs forrásunk …”) | Egyik bekötött ingyenes forrás sem tölti (`instruments.sector/industry`, `stock_key_stats` üres) |
| 15 | Éves/negyedéves/TTM váltó (`period-toggle`) | Linkek `?period=FY\|Q\|TTM` paraméterrel (alapértelmezés: FY, ismeretlen érték → FY) | Könyvjelzőzhető; a szerver csak a kért időszakot kéri le |
| 16 | Számított érték: „Számított” jelvény | Táblázatban a sorcímkénél egyszer (ha a sor minden értéke számított), a cellában nem; a cella súgója a képletet és a forrássort mutatja | A cellánkénti jelvény az oszlopokat szétfeszítette (élő próbán látszott) |
| 17 | – | A hiányüzenetekben a bemenetek magyar címkével (`localizeReason`), a felirat-dátumok magyar formában | Élő próbán látszott: „Hiányzó bemenet: totalDebt” |
| 18 | – | T-07-14 (új feladat, a felhasználó döntése): részvényfelosztás-igazítás – X-16 képlet, Alpha Vantage `SPLITS`, M02d `stock_split_checks` migráció | A SEC régebbi EPS-e nincs a felosztáshoz igazítva (AAPL FY 2017) → hamis EPS-növekedés; ADR-0019 |
| 19 | Növekedés: „Oszlop (előjeles: divergáló)” | Csoportosított oszlop 0-s alapvonallal (3 sorozat: árbevétel, nettó eredmény, EPS); nem pozitív bázisnál a táblázat szöveget mutat („Fordulat”, „Csökkenő / Növekvő veszteség”), nem százalékot; negyedéves nézet az előző év azonos negyedévéhez; DOL csak éves nézetben + összefoglaló (≥ 3 évpár) | A 06-os dokumentum S-09 szabálya; a negyedéves DOL évpárt igényelne |
| 20 | Profitabilitás: „Többvonalas (≤ 3, közvetlen címkével)” | Két grafikon (árrések; megtérülés: ROIC/ROE/ROA csak éves nézetben), közvetlen címke a sorozat végén; a ROIC definíciója a regiszterből (S-45) | Eltérő skálájú mutatók nem kerülnek egy grafikonra (6. szabály) |
| 21 | – | T-07-15 (új feladat, a felhasználó döntése): M02e migráció (két mérlegoszlop), a leképezés kiegészítése, `shortTermDebt` a domainben | Az AAPL nem közöl `DebtCurrent`-et → hiányzott a teljes adósság, az EV és a ROIC |
| 22 | Mérleg: „Halmozott oszlop (≤ 4 elem)” | Forrásoldal: összes kötelezettség + saját tőke (összegük az összes eszköz) – mindkettő a view modelből, a felület nem számol; az oszlopanimáció kikapcsolva | Rész-egész megjelenítés; az élő képernyőkép az animáció előtt üres grafikont mutatott |
| 23 | X-16: időszakonként egy szorzó (T-07-14) | Két csoport, saját részvényszám-idősorral: EPS + súlyozott részvényszám, illetve forgalomban lévő részvényszám | Élő próbán (AAPL FY 2018) a súlyozott szám már igazított, a forgalomban lévő még nem volt |
| 24 | Cash flow: negyedéves nézet | A SEC 10-Q cash flow-ja évelejétől halmozott (YTD); a normalizáló csak a háromhavi időszakot tartja meg → a Q2/Q3 cellák „—”, a fül ezt kiírja | A YTD-különbségből való negyedévesítés új domain-számítás (nyitott pont) |
| 25 | Értékeltség: „Táblázat + előzmény-vonal” | Táblázat (mutató + képlet-ID, érték, alap, megjegyzés: ok / figyelmeztetés / devizaátváltás, forrás); az előzmény-vonal NOT RUN | A múltbeli szorzókhoz fordulónaponkénti árfolyam kellene – új use case-számítás, külön feladatként javasolva |
| 26 | `FormulaInfo` popover + részletes `ProvenanceBadge` popover | Egy közös súgó (képlet, bemenetek, alap, figyelmeztetés, devizaátváltás + a forrás részletei); kártyán és az Értékeltség sorában ⓘ, kimutatás-táblázatban maga az érték a gomb | Egy helyen minden visszakövetés; a cellánkénti ikon zsúfolt lenne |
| 27 | Árfolyamgrafikon (T-07-11) | 1H … Max időszakválasztó (csak az elérhető aktív), X-11 időszaki és évesített hozam a súgóval; napi sor + a napi előtti heti pontok; X-16 az árfolyamsorra is (`splitAdjustedPrices`: csak ha a felosztás napján a szorzónyi ugrás látszik); ismeretlen felosztástörténetnél figyelmeztetés | Élő próbán a SAP AV-heti sora a 2007-es felosztásra nem volt igazítva → hamis Max-hozam |
| 28 | „oldalmegnyitáskor upsert az `instrument_views` táblába” | A részvényoldal betöltése után egy kliens komponens hívja a `recordInstrumentViewAction`-t (nem renderelés közben); az írás a felhasználó munkamenetével (RLS), frissítés → hiányzó sornál beszúrás (a felhasználónak csak a `last_viewed_at`-ra van UPDATE joga) | Renderelés közben nem írunk; a PostgREST upsertje minden oszlopot frissítene |
| 12 | – | Javítás: `ValueWithStatus` – `not_meaningful` + `null` érték eddig „—”-t mutatott, most „N/É” | A view model az N/É mutatónál `null` értéket ad |

## 19. Ellenőrzőlista

- [x] Mind a 8 adatfül működik; a DCF/Minőség/AI fül helyőrzővel (a fázis megjelölésével). – Áttekintés, Pénzügyi kimutatások, Növekedés, Profitabilitás, Mérleg, Cash flow, Értékeltség élő adattal (AAPL, SAP, OTP); a DCF (Phase 08), a Minőségi elemzés és az AI (Phase 10) helyőrzővel. Az „előzmény-vonal” az Értékeltségen NOT RUN (18. fejezet, 25. pont).
- [x] Minden mutatóhoz `FormulaInfo` és provenance. – kártyák, kimutatás-cellák, értékeltségi sorok, időszaki hozam; E2E: a P/E súgója a bemeneteket mutatja.
- [x] Éves/negyedéves/TTM váltó. – kimutatás és cash flow: FY / Q / TTM; növekedés, profitabilitás, mérleg: FY / Q (indoklással).
- [x] Devizaátváltási jelölés. – `fxNotes` a kártyán, az értékeltségi sorban és a súgóban; a fejléc jelzi az eltérő kimutatás-pénznemet (unit + komponens teszt; élő eset a meglévő adatokban nincs).
- [x] Tesztek PASS. – verify 967 · test:int 11/11 · test:db 69/69 · E2E 27/27 · build · format:check · domain-lefedettség 98–100% sor / ≥ 94% ág (küszöb 95 / 90).

## 20. Definition of Done

A 19. fejezet teljesül, a komponensekben nincs pénzügyi számítás (kódreview), a tesztek ténylegesen PASS státuszúak, `docs/project/` frissítve.

## 21. A következő fázis előkészítése

Olvasd el: [PHASE_08_VALUATION_DCF.md](PHASE_08_VALUATION_DCF.md) és a [06_FINANCIAL_FORMULAS.md 5. fejezet](../06_FINANCIAL_FORMULAS.md#5-dcf-modell--teljes-leírás).
