# 06 – Pénzügyi képletgyűjtemény

| Mező | Érték |
|---|---|
| Dokumentum verziója | 1.1 (Phase 05: tesztértékek ellenőrizve, megvalósítási pontosítások) |
| Utolsó frissítés | 2026-12-19 |
| Implementáció helye | `src/domain/formulas/**`, `src/domain/fx/`, `src/domain/financials/` (Phase 05 – kész; regiszter: `formulas/registry.ts`) |
| Képletcsoportok | **S-01…S-50** részvény · **E-01…E-27** ETF · **P-01…P-14** portfólió · **X-01…X-16** kiegészítő |

## 0. Közös szabályok (minden képletre érvényesek)

1. **Számábrázolás:** minden számítás `Decimal`-lal (Decimal.js, 34 értékes jegy pontosság). Köztes kerekítés **nincs**; kerekítés csak a megjelenítésnél történik (a pénznem tizedesjegyei szerint, illetve százaléknál 2 tizedesre).
2. **Tizedesjel ebben a dokumentumban:** pont (`.`), mert a kódban és a tesztekben is így szerepel. A felületen a magyar formátum jelenik meg (`0.2513` → `25,13%`).
3. **Arányok törtként:** `0.15` = 15%. A „százalékpont” külön fogalom (lásd PEG).
4. **Visszatérési típus:** minden képlet `CalcResult<T>`-t ad vissza (lásd [04_SYSTEM_ARCHITECTURE.md](04_SYSTEM_ARCHITECTURE.md#5-központi-domain-típusok-vázlat--a-phase-04-ben-véglegesül)):
   sikeres eredmény (érték + mértékegység + felhasznált bemenetek + figyelmeztetések) vagy hiba okkal.
5. **Hibakódok:** `MISSING_INPUT` (hiányzó bemenet), `INVALID_INPUT` (pl. negatív darabszám), `ZERO_DENOMINATOR`, `NEGATIVE_DENOMINATOR`,
   `NEGATIVE_BASE` (negatív kiinduló érték növekedésszámításnál), `NOT_MEANINGFUL` (kiszámolható, de félrevezető), `CURRENCY_MISMATCH`,
   `PERIOD_MISMATCH`, `DISCOUNT_RATE_NOT_ABOVE_GROWTH`, `NO_CONVERGENCE`.
6. **Pénznem:** pénzösszegek csak azonos pénznemben kombinálhatók. Ár-alapú mutatóknál (P/E, P/FCF, FCF Yield, EV stb.), ha a kimutatás
   pénzneme ≠ a kereskedési pénznem, a kimutatás értékét a **mérlegfordulónapi** (állományi adatnál) vagy **időszaki átlag** (forgalmi adatnál)
   árfolyamon átváltjuk (P-14), és ezt figyelmeztetésként jelezzük. Ha nincs árfolyam: `CURRENCY_MISMATCH`.
7. **Időszak:** egy képlet bemenetei azonos időszakra vonatkozzanak (pl. TTM ár-mutatóknál). Eltérés → `PERIOD_MISMATCH` vagy figyelmeztetés.
8. **Kötelező tesztkategóriák minden képlethez:** normál pozitív · nulla · negatív · hiányzó (`null`) · hibás bemenet · szélsőséges érték (nagyon nagy/kicsi) · kerekítés.
   Az alábbi „Teszt” sorok a kötelező, **előre kiszámolt** értékek. **T-05-01 (2026-12-19):** mind a 138 értéket független eszközzel
   (Python `fractions` pontos törtekkel és 50 jegyű `decimal`-lal) újraszámoltuk: **0 valódi eltérés**; két, `…`-tal csonkolt érték
   pontos törttel kiegészítve (P-14, X-06).
9. **Tűrés:** relatív eltérés ≤ 1e-9; a kerekített pénzösszegeknél pontos egyezés a megadott tizedesjegyig.

### A képletleírások szerkezete

Minden képletnél: **Leírás** · **Képlet** · **Bemenetek** · **Kimenet (mértékegység)** · **Érvényesség** · **Hibakezelés** · **Teszt** (előre kiszámolt) · **Példa** (közérthető) · **Kód** (tervezett hely).

### Közös példavállalat (a részvényképletek tesztjeihez)

| Adat | Érték | Adat | Érték |
|---|---|---|---|
| Revenue (árbevétel) | 1000 | Cash (pénzeszköz) | 150 |
| COGS (értékesítés közvetlen költsége) | 600 | Short-Term Debt | 100 |
| Operating Expenses (működési költség) | 250 | Long-Term Debt | 400 |
| Non-operating income | 5 | Current / Non-current assets | 600 / 1400 |
| Interest expense | 15 | Current / Non-current liabilities | 500 / 700 |
| Income tax | 30 | Operating Cash Flow | 160 |
| Weighted shares basic / diluted | 50 / 55 | CapEx (beruházás) | 40 |
| Shares outstanding | 50 | Dividends paid | 30 |
| Price (árfolyam) | 44 | Debt repayment | 50 |
| Előző évi Revenue / Net Income / EPS | 800 / 100 / 2.00 | Előző évi Operating Income | 100 |

---

## 1. Részvényképletek (S-01 … S-50)

### S-01 – Tulajdoni arány (Ownership Percentage)
- **Leírás:** a befektető a vállalat hány százalékát birtokolja.
- **Képlet:** `ownership = ownedShares / sharesOutstanding`
- **Bemenetek:** `ownedShares` (db, ≥ 0), `sharesOutstanding` (db, > 0)
- **Kimenet:** tört (%)
- **Érvényesség:** `sharesOutstanding > 0`, `ownedShares ≥ 0`
- **Hibakezelés:** hiányzó → `MISSING_INPUT`; `sharesOutstanding = 0` → `ZERO_DENOMINATOR`; negatív darabszám → `INVALID_INPUT`
- **Teszt:** `500 / 2000000 = 0.00025`
- **Példa:** 500 részvényed van egy 2 millió részvényes cégben, így a cég 0,025%-a a tiéd.
- **Kód:** `stock/ownership.ts → ownershipPercentage()`

### S-02 – Gross Profit (bruttó eredmény)
- **Leírás:** az árbevétel és az értékesítés közvetlen költségének különbsége.
- **Képlet:** `grossProfit = revenue − cogs`
- **Bemenetek:** `revenue`, `cogs` (azonos pénznem és időszak)
- **Kimenet:** pénzösszeg
- **Érvényesség:** negatív eredmény megengedett (figyelmeztetéssel)
- **Hibakezelés:** hiányzó → `MISSING_INPUT`; eltérő pénznem → `CURRENCY_MISMATCH`. Ha a forrás közöl `gross_profit`-ot, azt használjuk (`actual`), és a számolt értéket csak ellenőrzésre (eltérés > 0,5% → figyelmeztetés).
- **Teszt:** `1000 − 600 = 400`; `500 − 600 = −100` (érvényes, figyelmeztetés: `NEGATIVE_GROSS_PROFIT`)
- **Példa:** 1000 egység bevételből 600 a termékek előállítása → 400 marad a többi költségre és a nyereségre.
- **Kód:** `stock/profitability.ts → grossProfit()`

### S-03 – Gross Margin (bruttó árrés)
- **Képlet:** `grossMargin = grossProfit / revenue`
- **Bemenetek:** `grossProfit`, `revenue`
- **Kimenet:** tört (%)
- **Érvényesség:** `revenue > 0`
- **Hibakezelés:** `revenue = 0` → `ZERO_DENOMINATOR`; `revenue < 0` → `NOT_MEANINGFUL`
- **Teszt:** `400 / 1000 = 0.4`
- **Példa:** a bevétel 40%-a marad meg a közvetlen költségek után.
- **Kód:** `stock/profitability.ts → grossMargin()`

### S-04 – Operating Income (üzemi eredmény)
- **Képlet:** `operatingIncome = grossProfit − operatingExpenses`
- **Bemenetek:** `grossProfit`, `operatingExpenses` (R&D + SG&A + egyéb működési költség)
- **Kimenet:** pénzösszeg
- **Érvényesség:** negatív érték megengedett
- **Hibakezelés:** hiányzó → `MISSING_INPUT`; ha a forrás közöl `operating_income`-ot, az az elsődleges
- **Teszt:** `400 − 250 = 150`
- **Kód:** `stock/profitability.ts → operatingIncome()`

### S-05 – Operating Margin (üzemi árrés)
- **Képlet:** `operatingMargin = operatingIncome / revenue`
- **Érvényesség / hibakezelés:** mint S-03
- **Teszt:** `150 / 1000 = 0.15`
- **Kód:** `stock/profitability.ts → operatingMargin()`

### S-06 – Net Income (nettó eredmény)
- **Leírás:** az adózott eredmény. **Elsődlegesen a forrás által közölt, az anyavállalat részvényeseire jutó értéket használjuk**; a számolt változat ellenőrzésre szolgál.
- **Képlet:** `netIncome = operatingIncome + nonOperatingIncome − interestExpense − incomeTax`
- **Kimenet:** pénzösszeg
- **Hibakezelés:** hiányzó tag → `MISSING_INPUT` (a hiányzó tag nem 0!)
- **Teszt:** `150 + 5 − 15 − 30 = 110`
- **Kód:** `stock/profitability.ts → netIncome()`

### S-07 – Net Margin (nettó árrés)
- **Képlet:** `netMargin = netIncome / revenue`
- **Érvényesség / hibakezelés:** mint S-03
- **Teszt:** `110 / 1000 = 0.11`
- **Kód:** `stock/profitability.ts → netMargin()`

### S-08 – EPS (egy részvényre jutó eredmény) – Basic és Diluted
- **Leírás:** az egy részvényre jutó nettó eredmény. A **Basic** a súlyozott átlagos forgalomban lévő részvényszámmal, a **Diluted** a hígított részvényszámmal (opciók, átváltható papírok) számol.
- **Képlet:** `epsBasic = (netIncome − preferredDividends) / weightedSharesBasic`; `epsDiluted = (netIncome − preferredDividends) / weightedSharesDiluted`
- **Kimenet:** pénzösszeg / részvény
- **Érvényesség:** részvényszám > 0; `weightedSharesDiluted ≥ weightedSharesBasic` (eltérés → figyelmeztetés)
- **Hibakezelés:** részvényszám 0 → `ZERO_DENOMINATOR`; hiányzó `preferredDividends` → 0-ként csak akkor kezelhető, ha a forrás kifejezetten 0-t közöl, egyébként figyelmeztetés `PREFERRED_DIVIDENDS_ASSUMED_ZERO`
- **Teszt:** Basic `(110 − 0) / 50 = 2.2`; Diluted `110 / 55 = 2`
- **Kód:** `stock/profitability.ts → eps()`

### S-09 – EPS Growth (EPS-növekedés)
- **Képlet:** `epsGrowth = (eps_t − eps_{t−1}) / eps_{t−1}`
- **Érvényesség:** `eps_{t−1} > 0`
- **Hibakezelés:** `eps_{t−1} ≤ 0` → `NEGATIVE_BASE`, és egy **kontextuscímkét** ad vissza: `TURNAROUND` (veszteségből nyereség), `LOSS_NARROWED` (csökkenő veszteség), `LOSS_WIDENED` (növekvő veszteség). A felület ilyenkor szöveget mutat, nem százalékot. `TO_LOSS` (nyereségből veszteség, ha `eps_{t−1} > 0 > eps_t`): ez **érvényes** negatív növekedés, ezért sikeres eredmény `TO_LOSS` **figyelmeztetéssel** (pontosítva a Phase 05-ben).
- **Teszt:** `(2.2 − 2.0) / 2.0 = 0.1`; `eps_{t−1} = −1.0, eps_t = 0.5` → `NEGATIVE_BASE` + `TURNAROUND`
- **Kód:** `stock/growth.ts → growthRate()` (közös a S-10, S-11 képlettel)

### S-10 – Revenue Growth (árbevétel-növekedés)
- **Képlet:** `revenueGrowth = (revenue_t − revenue_{t−1}) / revenue_{t−1}`
- **Érvényesség / hibakezelés:** mint S-09 (`revenue_{t−1} ≤ 0` → `NEGATIVE_BASE`). Az időszakok azonos hosszúak legyenek (FY↔FY, Q↔azonos Q az előző évben) → különben `PERIOD_MISMATCH`.
- **Teszt:** `(1000 − 800) / 800 = 0.25`
- **Kód:** `stock/growth.ts → growthRate()`

### S-11 – Net Income Growth (nettó eredmény növekedése)
- **Képlet:** `netIncomeGrowth = (netIncome_t − netIncome_{t−1}) / netIncome_{t−1}`
- **Érvényesség / hibakezelés:** mint S-09
- **Teszt:** `(110 − 100) / 100 = 0.1`
- **Kód:** `stock/growth.ts → growthRate()`

### S-12 – P/E (árfolyam/nyereség)
- **Leírás:** hányszorosát fizetik a befektetők az egy részvényre jutó éves nyereségnek. Alapértelmezés: **TTM Diluted EPS**.
- **Képlet:** `pe = price / eps`
- **Érvényesség:** `eps > 0`; az ár és az EPS azonos pénznemben (szükség esetén átváltás, lásd 0/6. pont)
- **Hibakezelés:** `eps = 0` → `ZERO_DENOMINATOR`; `eps < 0` → `NOT_MEANINGFUL` („Nem értelmezhető – negatív EPS”); **soha nem jelenik meg normál pozitív P/E-ként**
- **Teszt:** `44 / 2.2 = 20`; `eps = −0.5` → `NOT_MEANINGFUL`
- **Kód:** `stock/valuation.ts → priceToEarnings()`

### S-13 – Price based on P/E (P/E alapú ár)
- **Képlet:** `impliedPrice = targetPe × eps`
- **Bemenetek:** `targetPe` (> 0, a felhasználó feltételezése), `eps` (TTM vagy előrejelzett – a jelölés kötelező)
- **Hibakezelés:** `eps ≤ 0` → `NOT_MEANINGFUL`; `targetPe ≤ 0` → `INVALID_INPUT`
- **Teszt:** `18 × 2.2 = 39.6`
- **Kód:** `stock/valuation.ts → priceFromPe()`

### S-14 – PEG
- **Leírás:** a P/E és a várt éves EPS-növekedés (százalékpontban) hányadosa.
- **Képlet:** `peg = pe / (epsGrowthRate × 100)`
- **Bemenetek:** `pe` (S-12), `epsGrowthRate` (tört; jelölni kell, hogy történeti CAGR vagy előrejelzés)
- **Érvényesség:** `pe` érvényes és `epsGrowthRate > 0`
- **Hibakezelés:** `epsGrowthRate ≤ 0` → `NOT_MEANINGFUL`
- **Teszt:** `20 / (0.10 × 100) = 2`
- **Kód:** `stock/valuation.ts → peg()`

### S-15 – Market Cap (piaci kapitalizáció)
- **Képlet:** `marketCap = price × sharesOutstanding`
- **Bemenetek:** `price` (kereskedési pénznemben; GBX → GBP átváltás P-14 szerint), `sharesOutstanding` (forgalomban lévő, **nem** float, **nem** súlyozott átlag)
- **Hibakezelés:** hiányzó → `MISSING_INPUT`; negatív → `INVALID_INPUT`
- **Teszt:** `44 × 50 = 2200`
- **Kód:** `stock/valuation.ts → marketCap()`

### S-16 – Total Assets (összes eszköz)
- **Képlet:** `totalAssets = currentAssets + nonCurrentAssets` (a közölt érték az elsődleges; a számolt ellenőrzésre szolgál)
- **Teszt:** `600 + 1400 = 2000`
- **Kód:** `stock/balance-sheet.ts → totalAssets()`

### S-17 – Total Liabilities (összes kötelezettség)
- **Képlet:** `totalLiabilities = currentLiabilities + nonCurrentLiabilities`
- **Teszt:** `500 + 700 = 1200`
- **Kód:** `stock/balance-sheet.ts → totalLiabilities()`

### S-18 – Equity (saját tőke)
- **Képlet:** `equity = totalAssets − totalLiabilities`
- **Megjegyzés:** a `total_equity` tartalmazhatja a kisebbségi részesedést; értékeléshez az **anyavállalatra jutó** saját tőkét használjuk, ha elérhető.
- **Érvényesség:** negatív saját tőke lehetséges (figyelmeztetés: `NEGATIVE_EQUITY`)
- **Teszt:** `2000 − 1200 = 800`
- **Kód:** `stock/balance-sheet.ts → equity()`

### S-19 – Net Debt (nettó adósság)
- **Képlet:** `totalDebt = shortTermDebt + longTermDebt (+ leaseLiabilities, ha be van kapcsolva)`; `netDebt = totalDebt − cashAndEquivalents (− shortTermInvestments, opcionális)`
- **Hibakezelés:** hiányzó adósságtag → `MISSING_INPUT` (nem 0!). A lízing-kötelezettség bevonása konfigurálható, és a kimenet jelzi.
- **Rövid lejáratú adósság (T-07-15):** a közölt összesített érték (`DebtCurrent`) az elsődleges; hiányában `commercialPaper + currentPortionOfLongTermDebt` (pl. Apple), > 0,5% eltérésnél figyelmeztetés (`stock/balance-sheet.ts → shortTermDebt()`). Teszt: `60 + 40 = 100`.
- **Teszt:** `(100 + 400) − 150 = 350`
- **Kód:** `stock/balance-sheet.ts → netDebt()`

### S-20 – Net Cash (nettó pénzeszköz)
- **Képlet:** `netCash = cashAndEquivalents − totalDebt` (= −netDebt)
- **Teszt:** `150 − 500 = −350` (azaz 350 nettó adósság); `500 − 200 = 300`
- **Kód:** `stock/balance-sheet.ts → netCash()`

### S-21 – Debt/Equity
- **Képlet:** `debtToEquity = totalDebt / equity`
- **Érvényesség:** `equity > 0`
- **Hibakezelés:** `equity ≤ 0` → `NOT_MEANINGFUL` („negatív saját tőke”)
- **Teszt:** `500 / 800 = 0.625`
- **Kód:** `stock/balance-sheet.ts → debtToEquity()`

### S-22 – Operating Cash Flow (működési cash flow)
- **Leírás:** a működésből származó pénzáram. **Elsődlegesen a közölt érték**; közvetett számítás csak ellenőrzésre.
- **Képlet (közvetett):** `ocf = netIncome + depreciationAmortization + otherNonCash − increaseInWorkingCapital`
- **Teszt:** `110 + 60 + 10 − 20 = 160`
- **Megjegyzés:** US GAAP szerint a fizetett kamat az OCF-ben van; IFRS szerint lehet a finanszírozási cash flow-ban is → a forrás standardja (`accounting_standard`) tárolódik és megjelenik.
- **Kód:** `stock/cash-flow.ts → operatingCashFlow()`

### S-23 – CapEx (beruházási kiadás)
- **Leírás:** tárgyi eszközök (és opcionálisan immateriális javak) vásárlása. **Belső konvenció: pozitív nagyság.**
- **Képlet:** `capex = |purchasesOfPpe| (+ |purchasesOfIntangibles|, opcionális)`
- **Hibakezelés:** hiányzó → `MISSING_INPUT`
- **Teszt:** közölt `−40` → `40`
- **Kód:** `stock/cash-flow.ts → capex()`

### S-24 – Free Cash Flow (egyszerűsített FCF)
- **Leírás:** **Egyszerűsített FCF** – nem azonos az FCFF-fel (X-07) és az FCFE-vel (X-08). A felületen mindig „Egyszerűsített FCF (OCF − CapEx)” címkével jelenik meg.
- **Képlet:** `fcf = ocf − capex`
- **Teszt:** `160 − 40 = 120`
- **Kód:** `stock/cash-flow.ts → simplifiedFcf()`

### S-25 – FCF Margin
- **Képlet:** `fcfMargin = fcf / revenue`
- **Érvényesség / hibakezelés:** mint S-03
- **Teszt:** `120 / 1000 = 0.12`
- **Kód:** `stock/cash-flow.ts → fcfMargin()`

### S-26 – FCF Conversion
- **Leírás:** a nettó eredmény mekkora része válik szabad pénzárammá.
- **Képlet:** `fcfConversion = fcf / netIncome`
- **Érvényesség:** `netIncome > 0`
- **Hibakezelés:** `netIncome ≤ 0` → `NOT_MEANINGFUL`
- **Teszt:** `120 / 110 = 1.090909090909…`
- **Kód:** `stock/cash-flow.ts → fcfConversion()`

### S-27 – FCF after Dividend
- **Képlet:** `fcfAfterDividend = fcf − dividendsPaid`
- **Teszt:** `120 − 30 = 90`
- **Kód:** `stock/cash-flow.ts → fcfAfterDividend()`

### S-28 – FCF after Dividend and Debt Repayment
- **Képlet:** `fcfAfterDividendAndDebt = fcf − dividendsPaid − debtRepayment` (bruttó tőketörlesztés; az új hitelfelvétel nem nettósítódik – ezt a felület jelzi)
- **Teszt:** `120 − 30 − 50 = 40`
- **Kód:** `stock/cash-flow.ts → fcfAfterDividendAndDebt()`

### S-29 – FCF Yield
- **Képlet:** `fcfYield = fcf / marketCap` (egy részvényre vetítve ugyanaz: `fcfPerShare / price`)
- **Érvényesség:** `marketCap > 0`; pénznemegyezés (0/6. pont)
- **Teszt:** `120 / 2200 = 0.054545454545…`
- **Kód:** `stock/valuation.ts → fcfYield()`

### S-30 – Enterprise Value (vállalatérték)
- **Képlet:** `ev = marketCap + totalDebt + preferredEquity + minorityInterest − cashAndEquivalents`
- **Hibakezelés:** hiányzó `preferredEquity`/`minorityInterest` → figyelmeztetés `ASSUMED_ZERO` csak ha a forrás nem közli; hiányzó adósság vagy pénzeszköz → `MISSING_INPUT`
- **Teszt:** `2200 + 500 + 0 + 0 − 150 = 2550`
- **Kód:** `stock/valuation.ts → enterpriseValue()`

### S-31 – P/FCF
- **Képlet:** `pFcf = marketCap / fcf`
- **Érvényesség:** `fcf > 0`; különben `NOT_MEANINGFUL`
- **Teszt:** `2200 / 120 = 18.333333333…`
- **Kód:** `stock/valuation.ts → priceToFcf()`

### S-32 – Dividend Yield (osztalékhozam)
- **Képlet:** `dividendYield = annualDividendPerShare / price` (TTM: az utolsó 12 hónap ex-date szerinti osztalékai; „forward” változat jelöléssel)
- **Érvényesség:** `price > 0`; azonos pénznem (az osztalék pénzneme eltérhet a kereskedésitől!)
- **Teszt:** `0.60 / 44 = 0.013636363636…`
- **Kód:** `stock/valuation.ts → dividendYield()`

### S-33 – Weighted ETF Return (súlyozott hozam)
- **Közös implementáció az E-01-gyel** (lásd ott). **Kód:** `general/returns.ts → weightedReturn()`

### S-34 – CAGR (átlagos éves növekedési ráta)
- **Képlet:** `cagr = (endValue / startValue)^(1 / years) − 1`
- **Bemenetek:** `startValue > 0`, `endValue ≥ 0`, `years > 0` (tört év megengedett: napok / 365.25)
- **Hibakezelés:** `startValue ≤ 0` → `NEGATIVE_BASE`; `years ≤ 0` → `INVALID_INPUT`
- **Teszt:** `(1610.51 / 1000)^(1/5) − 1 = 0.1`
- **Kód:** `general/cagr.ts → cagr()` (közös az E-09-cel)

### S-35 – Present Value (jelenérték)
- **Képlet:** `pv = fv / (1 + r)^n`
- **Érvényesség:** `r > −1`, `n ≥ 0`
- **Teszt:** `1610.51 / 1.1^5 = 1000`
- **Kód:** `general/time-value.ts → presentValue()`

### S-36 – Future Value (jövőérték)
- **Képlet:** `fv = pv × (1 + r)^n`
- **Teszt:** `1000 × 1.1^5 = 1610.51`
- **Kód:** `general/time-value.ts → futureValue()`

### S-37 – DCF Explicit Cash Flow Present Value
- **Képlet:** `pvExplicit = Σ_{t=1..N} CF_t / (1 + r)^t`
- **Bemenetek:** előrejelzett cash flow-k (N = 3 alapértelmezés), diszkontráta `r > 0`
- **Teszt:** `CF = [110, 121, 133.1]`, `r = 0.10` → `100 + 100 + 100 = 300`
- **Kód:** `dcf/dcf-engine.ts → pvOfExplicitCashFlows()`

### S-38 – Terminal Value (Gordon-féle növekedési modell)
- **Képlet:** `tv = CF_N × (1 + g) / (r − g)`
- **Érvényesség:** **`r > g` kötelező**; `g` figyelmeztetés, ha > 0.04 (a hosszú távú nominális GDP-növekedés fölött)
- **Hibakezelés:** `r ≤ g` → `DISCOUNT_RATE_NOT_ABOVE_GROWTH` (nincs érvényes TV); `CF_N ≤ 0` → `NOT_MEANINGFUL`
- **Teszt:** `133.1 × 1.03 / (0.10 − 0.03) = 1958.4714285714…`; `r = 0.03, g = 0.03` → `DISCOUNT_RATE_NOT_ABOVE_GROWTH`
- **Kód:** `dcf/dcf-engine.ts → terminalValueGordon()`

### S-39 – Present Value of Terminal Value
- **Képlet:** `pvTv = tv / (1 + r)^N`
- **Teszt:** `1958.4714285714… / 1.331 = 1471.4285714285…` (pontosan `10300 / 7`)
- **Kód:** `dcf/dcf-engine.ts → pvOfTerminalValue()`

### S-40 – DCF Enterprise Value
- **Leírás:** **csak FCFF + WACC esetén** vállalatérték. (FCFE-nél lásd S-41 megjegyzés.)
- **Képlet:** `evDcf = pvExplicit + pvTv`
- **Teszt:** `300 + 1471.4285714… = 1771.4285714…` (`12400 / 7`)
- **Figyelmeztetés:** ha `pvTv / evDcf > 0.75` → `TERMINAL_VALUE_DOMINATES`
- **Kód:** `dcf/dcf-engine.ts`

### S-41 – Equity Value (saját tőke értéke)
- **Képlet (FCFF módszer):** `equityValue = evDcf − netDebt − minorityInterest − preferredEquity (+ nonOperatingAssets)`
- **FCFE módszer:** a saját tőke költségével diszkontált FCFE **közvetlenül** az Equity Value; **nem vonjuk le** a nettó adósságot (a két módszer keverése tilos).
- **Teszt:** `12400/7 − 350 = 9950/7 = 1421.4285714…`
- **Kód:** `dcf/dcf-engine.ts`

### S-42 – Intrinsic Value per Share (egy részvényre jutó belső érték)
- **Képlet:** `intrinsicPerShare = equityValue / dilutedSharesOutstanding`
- **Hibakezelés:** részvényszám ≤ 0 → `INVALID_INPUT`; `equityValue ≤ 0` → érvényes, de figyelmeztetés `NON_POSITIVE_EQUITY_VALUE`
- **Teszt:** `1421.4285714… / 50 = 28.428571428571…` (`199 / 7`)
- **Kód:** `dcf/dcf-engine.ts`

### S-43 – Margin of Safety (biztonsági sáv)
- **Képlet:** `mos = (intrinsicPerShare − price) / intrinsicPerShare` (= `1 − price / intrinsic`)
- **Érvényesség:** `intrinsicPerShare > 0`; negatív eredmény = az ár a belső érték fölött van
- **Teszt:** ár `22` → `45/199 = 0.226130653266…`; ár `44` → `−109/199 = −0.547738693467…`
- **Kód:** `dcf/dcf-engine.ts → marginOfSafety()`

### S-44 – DCF Sensitivity (szenzitivitási tábla)
- **Leírás:** a belső érték / részvény a diszkontráta (`r`) és a terminális növekedés (`g`) rácsán. Alapértelmezés: `r` = alapérték ±2 százalékpont 1 pontos lépésekkel (5 érték), `g` = alapérték ±1 pont 0,5 pontos lépésekkel (5 érték).
- **Képlet:** minden cellára a teljes DCF-lánc (S-37…S-42) az adott `(r, g)` párral
- **Hibakezelés:** cellánként; `r ≤ g` cella → `DISCOUNT_RATE_NOT_ABOVE_GROWTH` („Érvénytelen”)
- **Teszt:** cella `(r=0.10, g=0.03)` = `28.428571428571…`; cella `(r=0.03, g=0.03)` = érvénytelen; **tulajdonságteszt:** soron belül `r` növelésével az érték szigorúan csökken, oszlopon belül `g` növelésével szigorúan nő (érvényes cellákra)
- **Kód:** `dcf/sensitivity.ts → buildSensitivityGrid()`

### S-45 – ROIC (befektetett tőke megtérülése)
- **Definíció (rögzítve):** `NOPAT = EBIT × (1 − t)`; `investedCapital = totalEquity + totalDebt − cashAndEquivalents` (finanszírozási oldali megközelítés), **a nyitó és záró érték átlaga**, ha mindkettő elérhető (különben záró érték + figyelmeztetés `ENDING_CAPITAL_USED`).
- **Adókulcs `t`:** effektív adókulcs (X-15), ha 0 és 0.5 közé esik; egyébként a felhasználó által beállítható normalizált kulcs (alapértelmezés 0.21) + figyelmeztetés.
- **Képlet:** `roic = NOPAT / investedCapital`
- **Hibakezelés:** `investedCapital ≤ 0` → `NOT_MEANINGFUL`
- **Teszt:** EBIT `150`, t `0.20` → NOPAT `120`; IC `800 + 500 − 150 = 1150` → `0.104347826086…`
- **Kód:** `stock/roic.ts → roic()`

### S-46 – Operating Leverage (működési tőkeáttétel, DOL)
- **Képlet:** `dol = %ΔOperatingIncome / %ΔRevenue`
- **Értékelés (nem egyetlen összehasonlítás):** a motor minden szomszédos évpárra kiszámolja a DOL-t, és visszaadja a sorozatot, a mediánt és a stabilitást (min–max). Csak akkor ad értékelést, ha legalább 3 érvényes évpár van (különben `INSUFFICIENT_PAIRS` figyelmeztetés, összegzés nélkül).
- **Hibakezelés:** `|%ΔRevenue| < 0.01` → `NOT_MEANINGFUL` (kis nevező); `operatingIncome_{t−1} ≤ 0` → `NEGATIVE_BASE`
- **Teszt:** OI `100 → 150` (+50%), Revenue `800 → 1000` (+25%) → `0.5 / 0.25 = 2`
- **Kód:** `stock/growth.ts → operatingLeverage()`, `operatingLeverageSeries()`

### S-47 – Expected Return Decomposition (várható hozam felbontása)
- **Képlet (multiplikatív):** `expectedReturn = (1 + g) × (1 + c) − 1 + dy`, ahol `c = (peEnd / peStart)^(1/n) − 1` az éves értékeltségváltozás (S-48)
- **Bemenetek:** `dy` osztalékhozam, `g` éves EPS-növekedés (feltételezés!), `peStart`, `peEnd` (feltételezés), `n` év
- **Kimenet:** éves tört; **mindig „feltételezésen alapuló” jelöléssel**
- **Teszt:** `dy = 0.02`, `g = 0.08`, P/E `25 → 20`, `n = 5` → `c = −0.0436475002…`, `expectedReturn ≈ 0.0528606998`
- **Kód:** `stock/expected-return.ts → expectedReturnDecomposition()`

### S-48 – P/E Change Impact (értékeltségváltozás hatása)
- **Képlet:** teljes: `peEnd / peStart − 1`; évesített: `(peEnd / peStart)^(1/n) − 1`
- **Érvényesség:** mindkét P/E > 0
- **Teszt:** `20/25 − 1 = −0.2`; évesítve (`n = 5`) `≈ −0.0436475002`
- **Kód:** `stock/expected-return.ts → peChangeImpact()`

### S-49 – Compound Interest (kamatos kamat)
- **Képlet:** `amount = principal × (1 + r/m)^(m × t)`
- **Bemenetek:** `principal`, éves névleges kamat `r`, évenkénti kamatozások száma `m ≥ 1`, évek `t ≥ 0`
- **Teszt:** `1000 × (1 + 0.06/12)^(120) = 1819.396734…` → `1819.40`
- **Kód:** `general/time-value.ts → compoundInterest()`

### S-50 – Real Return (reálhozam, Fisher-egyenlet)
- **Képlet:** `realReturn = (1 + nominal) / (1 + inflation) − 1`
- **Érvényesség:** `inflation > −1`
- **Teszt:** `1.08 / 1.03 − 1 = 0.048543689320…`
- **Megjegyzés:** a közelítő `nominal − inflation` (0.05) csak magyarázatként jelenik meg.
- **Kód:** `general/returns.ts → realReturn()` (közös az E-11-gyel)

---

## 2. ETF-képletek (E-01 … E-27)

### E-01 – Weighted ETF Return (súlyozott hozam)
- **Képlet:** `r_w = Σ w_i × r_i`
- **Érvényesség:** `Σ w_i = 1` (tűrés 1e-6); minden `w_i ≥ 0`
- **Hibakezelés:** a súlyösszeg eltér → `INVALID_INPUT` (nincs automatikus normalizálás; a hívó dönthet `normalize: true` opcióval, amely figyelmeztetést ad)
- **Teszt:** `0.6 × 0.10 + 0.4 × (−0.05) = 0.04`
- **Kód:** `general/returns.ts → weightedReturn()`

### E-02 – Investment Future Value (befektetés jövőértéke)
- **Képlet:** `fv = pv × (1 + r)^n` (S-36); **a `r` feltételezés, nem előrejelzés** – a felület jelzi
- **Teszt:** `10000 × 1.07^10 = 19671.5135729…` → `19671.51`
- **Kód:** `general/time-value.ts → futureValue()`

### E-03 – ETF Loss (veszteség)
- **Képlet:** `lossAmount = startValue − endValue`; `lossPct = endValue / startValue − 1`
- **Teszt:** `10000 → 7500` → `lossAmount = 2500`, `lossPct = −0.25`
- **Kód:** `etf/total-return.ts → lossFromPeak()`

### E-04 – Drawdown (visszaesés) és Maximum Drawdown
- **Képlet:** `DD_t = P_t / max_{s≤t} P_s − 1`; `MDD = min_t DD_t`
- **Bemenet:** időrendbe rendezett érték- vagy indexsor (osztalékkal korrigált záróár)
- **Hibakezelés:** < 2 pont → `INVALID_INPUT`; nem pozitív érték → `INVALID_INPUT`
- **Teszt:** `[100, 120, 90, 110, 130, 104]` → `DD = [0, 0, −0.25, −0.083333…, 0, −0.2]`, `MDD = −0.25`
- **Kód:** `general/statistics.ts → drawdownSeries()`, `maxDrawdown()`

### E-05 – Recovery Required (szükséges visszaemelkedés)
- **Képlet:** `recovery = 1 / (1 + lossPct) − 1`
- **Érvényesség:** `−1 < lossPct ≤ 0`
- **Hibakezelés:** `lossPct = −1` → `NOT_MEANINGFUL` (teljes veszteség)
- **Teszt:** `−0.25` → `0.333333…`; `−0.5` → `1`
- **Kód:** `etf/total-return.ts → recoveryRequired()`

### E-06 – TER Cost (TER költsége)
- **Leírás:** a TER (Total Expense Ratio) az alap éves működési költsége. **A TER az árfolyamba (NAV-ba) folyamatosan beépül**, nem külön számlázott díj.
- **Képlet:** `annualTerCost ≈ averageInvestedAmount × ter`
- **Teszt:** `10000 × 0.0020 = 20`
- **Kód:** `etf/costs.ts → terCost()`

### E-07 – Net Return after TER
- **Leírás:** becslés indexhozamból. **A tényleges ETF-hozam már a TER után értendő** – ezt a felület jelzi, hogy ne vonjuk le kétszer.
- **Képlet:** `netReturn = (1 + grossReturn) × (1 − ter) − 1`
- **Teszt:** `1.08 × 0.998 − 1 = 0.07784`
- **Kód:** `etf/costs.ts → netReturnAfterTer()`

### E-08 – Long-Term TER Impact (TER hosszú távú hatása)
- **Képlet:** `impact = pv × [(1 + g)^n − ((1 + g) × (1 − ter))^n]`
- **Teszt:** `pv = 10000`, `g = 0.08`, `ter = 0.002`, `n = 20` → bruttó `46609.57`, nettó `44780.19`, hatás `≈ 1829.38` (± 0.01; a T-05-01-ben ellenőrizve)
- **Kód:** `etf/costs.ts → longTermTerImpact()`

### E-09 – ETF CAGR
- **Közös az S-34-gyel.** **Teszt:** NAV `100 → 161.051`, 5 év → `0.1`

### E-10 – Multi-Year ETF Return (többéves hozam)
- **Képlet:** kumulált `R = Π (1 + r_i) − 1`; évesített `R_a = (1 + R)^(1/n) − 1`
- **Teszt:** `[0.10, −0.05, 0.20]` → `R = 0.254`, `R_a ≈ 0.078365`
- **Kód:** `general/returns.ts → chainReturns()`

### E-11 – ETF Real Return
- **Közös az S-50-nel.** **Teszt:** `1.07 / 1.04 − 1 = 0.028846153846…`

### E-12 – ETF Portfolio Weight (ETF súlya a portfólióban)
- **Képlet:** `w_i = value_i / Σ value_j` (azonos devizában, P-14)
- **Hibakezelés:** `Σ value = 0` → `ZERO_DENOMINATOR`
- **Teszt:** `6000 / 15000 = 0.4`
- **Kód:** `portfolio/allocation.ts → weights()`

### E-13 – Portfolio Total Return (egyszerű, pénzáramlás nélküli)
- **Képlet:** `R = (endValue + distributions − startValue) / startValue`
- **Megjegyzés:** befizetés/kivét esetén **nem** ezt, hanem a TWR-t (P-10) vagy XIRR-t (P-11) kell használni – a felület jelzi.
- **Teszt:** `(11000 + 200 − 10000) / 10000 = 0.12`
- **Kód:** `general/returns.ts → simpleTotalReturn()`

### E-14 – Individual Holding Weight (egyedi holding súlya az ETF-ben)
- **Képlet:** `w = holdingMarketValue / fundNetAssets` (vagy a holdings-fájl közölt súlya)
- **Teszt:** `7 000 000 / 100 000 000 = 0.07`
- **Kód:** `etf/concentration.ts → holdingWeight()`

### E-15 – Top 10 Concentration
- **Képlet:** a 10 legnagyobb súly összege
- **Hibakezelés:** nincs holdings-adat → `MISSING_INPUT` + figyelmeztetés a felületen (FR-ETF-09)
- **Teszt:** `[0.07, 0.06, 0.05, 0.04, 0.04, 0.03, 0.03, 0.02, 0.02, 0.02, 0.01, …]` → `0.38`
- **Kód:** `etf/concentration.ts → topNConcentration()`

### E-16 – Individual Company Impact (egyedi vállalat hatása, look-through)
- **Képlet:** kitettség `exposure = w_etfInPortfolio × w_companyInEtf`; hozamhatás `impact = exposure × r_company`
- **Teszt:** `0.5 × 0.07 = 0.035` (1 000 000 Ft-os portfólióban 35 000 Ft); `r = −0.20` → `−0.007`
- **Kód:** `etf/concentration.ts → lookThroughExposure()`

### E-17 – Top 10 Combined Impact
- **Képlet:** `impactTop10 = Σ_{i∈top10} w_i × r_i` (ETF-szinten), portfólió-szinten × az ETF súlya
- **Teszt:** az E-15 súlyai, mindegyik `r = −0.10` → `−0.038`
- **Kód:** `etf/concentration.ts → topNImpact()`

### E-18 – Diversification Count (diverzifikáció)
- **Képlet:** holdingok száma `n`; effektív szám `N_eff = 1 / Σ w_i²` (Herfindahl-index inverze)
- **Teszt:** `[0.5, 0.3, 0.2]` → `n = 3`, `N_eff = 1 / 0.38 = 2.631578947…`
- **Kód:** `etf/concentration.ts → diversification()`

### E-19 – Sector Weight (szektorsúly)
- **Képlet:** `w_sector = Σ w_i` az adott szektorba tartozó holdingokra (vagy a kibocsátói allokációs adat)
- **Szabály:** csak tényleges holdings/allokációs adatból; a súlyokra nem következtetünk a piaci kapitalizációból (FR-ETF-09)
- **Teszt:** technológiai holdingok `0.07 + 0.06 + 0.05 = 0.18`
- **Kód:** `etf/concentration.ts → groupWeights()`

### E-20 – Country Weight (országsúly)
- **Képlet / szabály:** mint E-19, ország szerint
- **Teszt:** USA-holdingok `0.07 + 0.06 + 0.04 = 0.17`
- **Kód:** `etf/concentration.ts → groupWeights()`

### E-21 – Tracking Difference
- **Leírás:** az ETF és a benchmark hozamának különbsége egy időszakra. **Nem azonos a TER-rel** (a TD tartalmazza a TER-t, a kölcsönzési bevételt, az adózást, a replikációs eltérést).
- **Képlet:** `TD = r_etf − r_benchmark`
- **Teszt:** `0.071 − 0.075 = −0.004`
- **Kód:** `etf/tracking.ts → trackingDifference()`

### E-22 – Tracking Error
- **Képlet:** `TE = stdev_sample(r_etf,t − r_bench,t) × √k` (k = periódusok száma évente: havi 12, napi 252)
- **Hibakezelés:** < 3 periódus → `INVALID_INPUT`
- **Teszt:** havi különbségek `[0.001, −0.002, 0.0015, −0.0005]` → szórás `0.00158113883…`, `TE = 0.00547722557…`
- **Kód:** `etf/tracking.ts → trackingError()`

### E-23 – Accumulating ETF Total Return (felhalmozó ETF)
- **Képlet:** `R = NAV_end / NAV_start − 1` (az osztalék az alapban újrabefektetődik)
- **Teszt:** `115 / 100 − 1 = 0.15`
- **Kód:** `etf/total-return.ts → accumulatingTotalReturn()`

### E-24 – Distributing ETF Total Return (osztalékfizető ETF, egyszerű)
- **Képlet:** `R = (P_end + Σ D) / P_start − 1` (újrabefektetés nélkül)
- **Teszt:** `(110 + 3) / 100 − 1 = 0.13`
- **Kód:** `etf/total-return.ts → distributingTotalReturn()`

### E-25 – Total Return (újrabefektetéssel)
- **Képlet:** `R = Π_t (P_t + D_t) / P_{t−1} − 1`
- **Teszt:** `P0 = 100`, `P1 = 104`, `D1 = 2`, `P2 = 110`, `D2 = 2` → `(106/100) × (112/104) − 1 = 0.141538461538…`
- **Kód:** `etf/total-return.ts → totalReturnReinvested()`

### E-26 – Regular Monthly Investment Future Value (rendszeres havi befektetés)
- **Képlet:** időszak végi befizetés: `FV = PMT × ((1 + i)^n − 1) / i`; időszak eleji: `FV × (1 + i)`; **`i = 0` esetén `FV = PMT × n`**
- **Havi ráta:** éves effektív `r`-ből `i = (1 + r)^(1/12) − 1` (a felület megmutatja az átváltást)
- **Teszt:** `PMT = 10000`, `i = 0.005`, `n = 120` → végi `1638793.47`, eleji `1646987.44`; `i = 0` → `1200000`
- **Kód:** `etf/savings-plan.ts → monthlyInvestmentFutureValue()`

### E-27 – Portfolio Impact of ETF Drawdown
- **Képlet:** `portfolioImpact = w_etf × DD_etf`; összegben `× portfolioValue`
- **Teszt:** `0.40 × (−0.30) = −0.12`; 1 000 000 Ft-nál `−120 000 Ft`
- **Kód:** `etf/concentration.ts → portfolioImpactOfDrawdown()`

---

## 3. Portfólióképletek (P-01 … P-14)

**Közös példa:** vétel 10 db @ 100, díj 5 · vétel 10 db @ 120, díj 5 · eladás 5 db @ 130, díj 5 · aktuális ár 140, előző napi záró 138.

### P-01 – Átlagos bekerülési ár (súlyozott átlag, díjjal)
- **Képlet:** `avgCost = Σ (q × price + fee)_vételek / Σ q_vételek`; eladás az átlagárat nem változtatja
- **Pontosítás (Phase 05):** folyamatos (gördülő) átlagár: ha egy eladás után újabb vétel jön, az új átlag a megmaradt darabok átlagárával és az új vétellel súlyozódik (a közös példán a két értelmezés azonos: `110.5`). FIFO-nál a P-01 a megmaradt tételek átlaga.
- **Teszt:** `(1000 + 5 + 1200 + 5) / 20 = 110.5`
- **Kód:** `portfolio/cost-basis.ts → averageCost()`

### P-02 – Realizált nyereség
- **Képlet:** `realized = (q_sell × price_sell − fee_sell) − q_sell × costPerShare`
- **Módszer:** alapértelmezés **átlagár**; alternatíva **FIFO** (a profilban állítható). Az alkalmazás nem adószámítási eszköz.
- **Teszt:** átlagár: `645 − 5 × 110.5 = 92.5`; FIFO: `645 − 5 × 100.5 = 142.5`
- **Kód:** `portfolio/cost-basis.ts → realizedGain()`

### P-03 – Nem realizált nyereség
- **Képlet:** `unrealized = q_open × currentPrice − costBasisOpen`
- **Teszt:** átlagár: `15 × 140 − 15 × 110.5 = 442.5`; FIFO: `2100 − (5 × 100.5 + 10 × 120.5) = 392.5`
- **Ellenőrzés:** realizált + nem realizált mindkét módszerrel `535` (módszerfüggetlen összeg)
- **Kód:** `portfolio/cost-basis.ts → unrealizedGain()`

### P-04 – Befektetett tőke
- **Képlet:** nettó befizetett tőke `= Σ vételi kiáramlás − Σ eladási nettó bevétel`; nyitott pozíció bekerülési értéke `= q_open × avgCost`
- **Teszt:** `2210 − 645 = 1565`; nyitott bekerülési érték `1657.5`
- **Kód:** `portfolio/positions.ts → investedCapital()`

### P-05 – Teljes hozam (egyszerű)
- **Képlet:** `totalGain = unrealized + realized + netDividends − standaloneFees`; `totalReturnPct = totalGain / Σ vételi kiáramlás`
- **Teszt:** `442.5 + 92.5 + 20 − 0 = 555`; `555 / 2210 = 0.251131221719…`
- **Kód:** `portfolio/performance.ts → simpleTotalReturn()`

### P-06 – Osztalékbevétel
- **Képlet:** `netDividend = grossDividend − withholdingTax` (forrásadó tényleges összeg vagy kulcs × bruttó)
- **Teszt:** `25 × (1 − 0.15) = 21.25`
- **Kód:** `portfolio/performance.ts → netDividend()`

### P-07 – Portfólió napi változása
- **Képlet:** `Δ = Σ q_i × (P_i,t − P_i,t−1)` alapdevizában; `Δ% = Δ / Σ q_i × P_i,t−1`. Ha az alapdeviza eltér, a devizahatás külön sorban jelenik meg.
- **Teszt:** `15 × (140 − 138) = 30`; `30 / 2070 = 0.014492753623…`
- **Kód:** `portfolio/performance.ts → dailyChange()`

### P-08 – Eloszlás (eszköztípus, ország, szektor, deviza)
- **Képlet:** `w_bucket = Σ value_i∈bucket / Σ value` (ETF look-through opcionális, csak tényleges holdings-adattal)
- **Teszt:** részvény `6000`, ETF `14000` → `0.3 / 0.7`
- **Kód:** `portfolio/allocation.ts → allocationBy()`

### P-09 – Top 10 koncentráció és effektív pozíciószám (portfólió)
- **Képlet:** mint E-15 és E-18, a portfólió pozícióira
- **Teszt:** `[0.5, 0.3, 0.2]` → Top 10 = `1`, `N_eff = 2.631578947…`
- **Kód:** `portfolio/allocation.ts`

### P-10 – TWR (idősúlyozott hozam, pénzáramlással korrigált)
- **Képlet:** `TWR = Π (1 + r_k) − 1`, ahol `r_k = V_k,end / (V_k,start + CF_k) − 1` (pénzáramlás az alperiódus elején)
- **Teszt:** `10000 → 11000`, majd `+5000` befizetés (`16000`) → `17600` → `r1 = 0.1`, `r2 = 0.1`, `TWR = 0.21`
- **Kód:** `portfolio/performance.ts → timeWeightedReturn()`

### P-11 – MWR / XIRR (pénzsúlyozott hozam)
- **Képlet:** `x` megoldása: `Σ CF_i / (1 + x)^((d_i − d_0) / 365) = 0`
- **Algoritmus:** Newton–Raphson (kezdőérték 0.1, max. 100 iteráció, tűrés 1e-10), sikertelenség esetén felezéses módszer a `[−0.9999, 10]` tartományon
- **Hibakezelés:** nincs előjelváltás a pénzáramokban → `INVALID_INPUT`; nincs konvergencia → `NO_CONVERGENCE`
- **Teszt:** `−10000 @ 2025-01-01`, `+11000 @ 2026-01-01` (365 nap) → `0.1`
- **Kód:** `portfolio/performance.ts → xirr()`

### P-12 – Portfólió drawdown
- **Szabály:** a **TWR-indexsorra** számoljuk (E-04), nem a nyers értékre, különben a befizetések elfednék a visszaesést
- **Teszt:** TWR-index `[1.00, 1.10, 0.99, 1.21]` → `MDD = 0.99/1.10 − 1 = −0.1`
- **Kód:** `portfolio/risk.ts → portfolioMaxDrawdown()`

### P-13 – Portfóliókockázat (évesített volatilitás)
- **Közös az X-12-vel**, a portfólió periódushozamaira (TWR-alperiódusok).

### P-14 – Devizaátváltás és keresztárfolyam
- **Képlet:** `value_base = value_local × rate(local→base, dátum)`; keresztárfolyam EUR-bázisú ECB-adatból: `rate(USD→HUF) = EURHUF / EURUSD`; alegység: `GBX → GBP = × 0.01`
- **Hibakezelés:** nincs árfolyam a dátumra → az előző banki nap árfolyama + figyelmeztetés `FX_RATE_FROM_PREVIOUS_DAY` (legfeljebb 5 nap); régebbi → `MISSING_INPUT`
- **Teszt:** `100 USD × 360.50 = 36050 HUF`; `400 / 1.10 = 363.636363…` (`= 4000/11`); `1250 GBX = 12.5 GBP`
- **Pontosítás (Phase 05):** fordított irányú árfolyam (`to → from`) is használható – ilyenkor közvetlen osztás történik (nem `1 / rate` szorzás), hogy ne legyen köztes kerekítés.
- **Kód:** `fx/fx-conversion.ts → convert()`, `crossRate()`

---

## 4. Kiegészítő képletek (X-01 … X-16)

A felület által megkövetelt, de az S-lista elemei között nem szereplő mutatók.

| ID | Név | Képlet | Érvényesség / hiba | Teszt | Kód |
|---|---|---|---|---|---|
| X-01 | ROE | `netIncome / avg(equity)` | `equity ≤ 0` → `NOT_MEANINGFUL` | `110 / 800 = 0.1375` (záró saját tőkével) | `stock/profitability.ts` |
| X-02 | ROA | `netIncome / avg(totalAssets)` | `assets ≤ 0` → `INVALID_INPUT` | `110 / 2000 = 0.055` | `stock/profitability.ts` |
| X-03 | P/S | `marketCap / revenueTTM` | `revenue ≤ 0` → `NOT_MEANINGFUL` | `2200 / 1000 = 2.2` | `stock/valuation.ts` |
| X-04 | P/B | `marketCap / equityAttributableParent` | `equity ≤ 0` → `NOT_MEANINGFUL` | `2200 / 800 = 2.75` | `stock/valuation.ts` |
| X-05 | EV/EBITDA | `ev / ebitda`, `ebitda = operatingIncome + D&A` | `ebitda ≤ 0` → `NOT_MEANINGFUL` | `2550 / (150 + 60) = 12.142857142…` | `stock/valuation.ts` |
| X-06 | Forward P/E | `price / forwardEps` | **becslés** jelölés kötelező; `forwardEps ≤ 0` → `NOT_MEANINGFUL` | `44 / 2.42 = 18.181818…` (`= 200/11`) | `stock/valuation.ts` |
| X-07 | FCFF | `EBIT × (1 − t) + D&A − capex − ΔNWC` | hiányzó tag → `MISSING_INPUT` | `150 × 0.8 + 60 − 40 − 20 = 120` | `dcf/cash-flow-bases.ts` |
| X-08 | FCFE | `ocf − capex + (debtIssued − debtRepayment)` (US GAAP-on; IFRS-nél a kamat besorolását ellenőrizni kell) | figyelmeztetés IFRS-nél | `160 − 40 + (0 − 50) = 70` | `dcf/cash-flow-bases.ts` |
| X-09 | WACC | `E/(D+E) × Ke + D/(D+E) × Kd × (1 − t)` | `D + E = 0` → `ZERO_DENOMINATOR` | `E = 2200`, `D = 500`, `Ke = 0.09`, `Kd = 0.05`, `t = 0.2` → `218/2700 = 0.080740740…` | `dcf/discount-rates.ts` |
| X-10 | Saját tőke költsége (CAPM) | `rf + β × ERP` | feltételezés jelölés | `0.04 + 1.2 × 0.05 = 0.1` | `dcf/discount-rates.ts` |
| X-11 | Időszaki hozam (1H…10É, YTD) | `P_end / P_start − 1` (osztalékkal korrigált záróár; YTD: az előző év utolsó kereskedési napjától); 1 évnél hosszabb időszaknál évesítve is (S-34) | hiányzó kezdőpont → `MISSING_INPUT` (nincs „legközelebbi” pont 5 kereskedési napon túl; a kereskedési nap közelítése: hétköznap, ünnepnapok nélkül) | `100 → 112` → `0.12` | `general/returns.ts` |
| X-12 | Évesített volatilitás | `stdev_sample(r_t) × √k` | < 3 periódus → `INVALID_INPUT` | havi `[0.02, −0.01, 0.03, 0.00]` → `0.0632455532…` | `general/statistics.ts` |
| X-13 | Dividend Return (osztalékhozam-hozzájárulás) | `Σ D / P_start` | `P_start ≤ 0` → `INVALID_INPUT` | `3 / 100 = 0.03` | `etf/total-return.ts` |
| X-14 | TTM aggregálás | forgalmi tétel: utolsó 4 negyedév összege; állományi tétel: legutóbbi negyedév | < 4 egymást követő negyedév → `MISSING_INPUT` | `240 + 250 + 255 + 260 = 1005` | `financials/ttm.ts` |
| X-15 | Effektív adókulcs | `incomeTax / pretaxIncome` | `pretax ≤ 0` vagy eredmény ∉ [0, 0.5] → `NOT_MEANINGFUL` (S-45 normalizált kulcsot használ) | `30 / 140 = 0.214285714…` | `stock/roic.ts` |
| X-16 | Részvényfelosztás-igazítás (T-07-14, ADR-0019) | `factor = Π(ratioTo / ratioFrom)` az időszak vége után és ma előtt történt valódi felosztásokra, amelyeket a forrás még nem igazított; `EPS / factor`, `részvényszám × factor`. Igazított-e: az időszak részvényszáma a szorzóval vagy anélkül van közelebb (log-távolság) az első felosztás utáni időszakéhoz | nem felosztás (pl. 1,046-os árigazítás) → kimarad; ellenőrizni kellene, de nincs részvényszám → `MISSING_INPUT` | AAPL FY 2017: 5 251 692 000 részvény, a 2020-as 4:1 után 17 528 214 000 → szorzó 4; EPS `9.21 / 4 = 2.3025`; FY 2018 (20 000 435 000) már igazított → 1 | `financials/split-adjustment.ts` |

---

## 5. DCF-modell – teljes leírás

### 5.1. Módszerek (nem keverhetők)

| Módszer | Kiinduló cash flow | Diszkontráta | Az eredmény | Saját tőke értéke |
|---|---|---|---|---|
| **FCFF** | X-07 | WACC (X-09) | Enterprise Value (S-40) | EV − nettó adósság − kisebbségi részesedés − elsőbbségi tőke (S-41) |
| **FCFE** | X-08 | saját tőke költsége (X-10) | **közvetlenül** Equity Value | nincs nettóadósság-levonás |
| **Egyszerűsített FCF** | S-24 (OCF − CapEx) | a felhasználó választja: WACC (FCFF-közelítés, alapértelmezés) vagy Ke (FCFE-közelítés) | a választás szerint | a választás szerint |

**Egyszerűsített FCF figyelmeztetés (kötelező a felületen):** „Az OCF − CapEx sem nem tiszta FCFF (US GAAP szerint a kamat már levonásra került),
sem nem tiszta FCFE (hiányzik a nettó hitelfelvétel). Az eredmény közelítés.”

### 5.2. Bemenetek

| Bemenet | Alapértelmezés | Forrás |
|---|---|---|
| Kiinduló cash flow (`CF_0`) | az utolsó pénzügyi év (vagy TTM) értéke a választott módszer szerint | kimutatásokból |
| Növekedési ráták `g_1, g_2, g_3` | az elmúlt 3–5 év FCF-CAGR-ja, a `[−0.10, 0.25]` tartományba szorítva, figyelmeztetéssel | felhasználó módosíthatja |
| Diszkontráta `r` | FCFF: WACC (X-09); FCFE: CAPM (X-10); alap: `rf` = 10 éves állampapír-hozam (kézi bevitel), ERP = 0.05 | felhasználó |
| Terminális növekedés `g` | 0.025 | felhasználó; figyelmeztetés > 0.04 felett |
| Nettó adósság, kisebbségi részesedés, elsőbbségi tőke | legutóbbi mérleg | kimutatásokból |
| Hígított részvényszám | legutóbbi `weighted_shares_diluted` vagy `shares_outstanding` | kimutatásokból |
| Aktuális ár | `market_quotes` | árfolyamforrás |

### 5.3. Számítási lépések

```text
1. CF_t = CF_{t−1} × (1 + g_t), t = 1..3                    (előrejelzés)
2. PV_t = CF_t / (1 + r)^t                                   (S-37)
3. TV   = CF_3 × (1 + g) / (r − g)   csak ha r > g           (S-38)
4. PV_TV = TV / (1 + r)^3                                    (S-39)
5. FCFF: EV = Σ PV_t + PV_TV; Equity = EV − netDebt − …      (S-40, S-41)
   FCFE: Equity = Σ PV_t + PV_TV                             (S-41)
6. Intrinsic/share = Equity / dilutedShares                  (S-42)
7. MoS = (Intrinsic − Price) / Intrinsic                     (S-43)
```

**Ellenőrzött példa (FCFF):** `CF_0 = 100`, `g_1 = g_2 = g_3 = 0.10` → `CF = [110, 121, 133.1]`; `r = 0.10`, `g = 0.03`; nettó adósság `350`; részvényszám `50` →
`Σ PV = 300`, `TV = 1958.4714…`, `PV_TV = 1471.4286…`, `EV = 1771.4286…`, `Equity = 1421.4286…`, `Intrinsic = 28.4286…`; ár `22` mellett `MoS = 0.2261…`.

### 5.4. Validálás – mikor nem számol a motor?

| Feltétel | Eredmény |
|---|---|
| Hiányzik `CF_0`, `r`, `g`, részvényszám vagy (FCFF-nél) nettó adósság | `MISSING_INPUT` + a hiányzó tételek listája; **nincs belső érték** |
| `r ≤ g` | `DISCOUNT_RATE_NOT_ABOVE_GROWTH` |
| `CF_3 ≤ 0` | `NOT_MEANINGFUL` (negatív cash flow-ra Gordon-TV értelmetlen) |
| `r ≤ 0` vagy `r > 0.5` | `INVALID_INPUT` |
| Az explicit előrejelzés hossza nem 1–10 év (alapértelmezés: 3) | `INVALID_INPUT` |
| Nem közölt kisebbségi részesedés / elsőbbségi tőke (FCFF) | 0-nak tekintjük + `ASSUMED_ZERO` figyelmeztetés (mint S-30) |
| Egyszerűsített FCF módszer | mindig `SIMPLIFIED_FCF_APPROXIMATION` figyelmeztetés |
| PV_TV / EV > 0.75 | érvényes, figyelmeztetés `TERMINAL_VALUE_DOMINATES` |
| Pénznemeltérés (kimutatás ≠ kereskedés) | átváltás (P-14) + figyelmeztetés; árfolyam nélkül `CURRENCY_MISMATCH` |

### 5.5. Szcenárióelemzés (Bear / Base / Bull)

- Mindhárom szcenárió **teljes, önálló feltételezéskészlettel** rendelkezik (`g_1..g_3`, `r`, `g`).
- Alapértelmezett levezetés a Base-ből: Bear = növekedés −50%, `r` +1 pont, `g` −0,5 pont; Bull = növekedés +50%, `r` −1 pont, `g` +0,5 pont (a felhasználó felülírhatja).
  **Pontosítás (Phase 05):** a „növekedés ±50%” a ráta abszolút értékéhez mért változás: `g_t ∓ 0,5 × |g_t|`, így negatív növekedésnél is a Bear a rosszabb eset (pl. `−0.10` → Bear `−0.15`, Bull `−0.05`).
- **„Mi okozza a különbséget?”** – egyváltozós attribúció: a Base-ből indulva egyszerre egy feltételezést állítunk a Bear/Bull értékére, és megmutatjuk a belső érték változását (tornádótábla). A tényezők hatásai nem feltétlenül adódnak össze; ezt a felület jelzi („kölcsönhatás” sor).
- **Kód:** `dcf/scenarios.ts → deriveScenarios()`, `attributeScenarioDifference()`

### 5.6. Szenzitivitás – lásd S-44.
