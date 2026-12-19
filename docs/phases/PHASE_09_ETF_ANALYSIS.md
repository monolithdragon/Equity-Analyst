# PHASE 09 – ETF Analysis (ETF-elemzés, holdings-import, összehasonlítás)

| Mező | Érték |
|---|---|
| Fázis | 09 |
| Státusz | BACKLOG |
| Becsült idő | 20–30 óra |
| Dokumentum állapota | **TERV** – a CSV/XLSX-feldolgozó könyvtár kiválasztása a fázis elején ADR-rel történik |
| Backlog | T-09-01 … T-09-12 |
| Kapcsolódó | FR-ETF-01…12, FR-CMP-01 · [07_DATA_SOURCES.md 7. fejezet](../07_DATA_SOURCES.md#7-etf-kibocsátói-fájlok-ucits-holdings) |

## 1. Fázis célja

Önálló ETF-elemzés (nem vállalati mutatókkal!): alapadatok, összetétel, allokáció, földrajzi és szektoreloszlás, teljesítmény, Tracking Difference/Error,
kockázat, költségek, osztalékok. Mindehhez UCITS-holdings import a kibocsátó hivatalos fájljából, kézi metaadat-bevitel a KID/factsheet alapján, valamint az összehasonlító oldal.

## 2. Mit fogunk elkészíteni?

- M04 migráció (`etf_data`) + RLS.
- ETF-profil adapter bekötése (Alpha Vantage `ETF_PROFILE` / FMP – a Phase 06 eredménye szerint).
- Kézi ETF-metaadat űrlap (TER, domicílium, replikáció, ACC/DIST, fedezettség, benchmark, indulás, forrás-URL + dátum kötelező) → „Saját adat” (D).
- Holdings-import: feltöltés → kibocsátó-felismerés (iShares CSV, Vanguard/Xtrackers/Amundi/SPDR XLSX) vagy kézi oszlop-megfeleltetés → előnézet → validálás → mentés (C).
- Benchmark-hozamok kézi bevitele a factsheetből (évenként), hogy a TD/TE számolható legyen (ingyenes indexadat nincs).
- `GetEtfAnalysis` use case + view model; tíz ETF-fül; ETF-lista kategóriaszűrőkkel; `/compare` oldal (2–4 ETF vagy részvény).

## 3. Miért van szükség erre?

Az ETF-ek a termék egyenrangú fő területe, és a felhasználó főleg UCITS ETF-ekbe fektet. Az összetételi adatok nélkül a kockázat és a diverzifikáció nem ítélhető meg,
az ingyenes API-k pedig nem adják ezeket, ezért kell a hivatalos fájl importja (felhasználói döntés, 2026-12-19).

## 4. Előfeltételek

- A Phase 05 ETF-képletei és a Phase 06 adapterei DONE.
- Legalább egy kibocsátói holdings-fájl letöltve tesztadatnak. **Nem** kerül a repositoryba, mert a fixture-ök anonimizált, rövidített mintafájlok.

## 5. Szükséges programok és eszközök

| Csomag | Verzió | Megjegyzés |
|---|---|---|
| CSV-feldolgozó (jelölt: `papaparse`) | a fázis elején `npm view`-val | ADR szükséges |
| XLSX-feldolgozó (jelöltek: `exceljs`, `read-excel-file`) | a fázis elején | ADR szükséges; a SheetJS npm-csomagja elavult, ezért nem jelölt |

## 6. Új fogalmak magyarázata

| Fogalom | Magyarázat |
|---|---|
| **Holdings-snapshot** | Egy ETF összetétele egy adott napon |
| **Oszlop-megfeleltetés** | Melyik fájloszlop melyik belső mező (pl. „Weight (%)” → `weight`) |
| **Look-through** | Az ETF mögötti tényleges vállalatokra bontott kitettség |
| **Effektív holdingszám** | `1 / Σ w²` – hány egyenlő súlyú holdinggal egyenértékű a diverzifikáció |
| **Factsheet / KID** | A kibocsátó hivatalos termékismertetője / kiemelt információs dokumentuma |

## 7. A létrehozandó fájlok listája

| Terület | Fájlok |
|---|---|
| Migráció | `supabase/migrations/<ts>_etf_data.sql`, `supabase/tests/rls_etf.test.sql` |
| Infrastruktúra | `src/infrastructure/providers/issuer-file-import/{detect-issuer,parse-csv,parse-xlsx,ishares,vanguard,xtrackers,amundi,spdr,generic-mapping}.ts` + `__fixtures__/` |
| Application | `src/application/use-cases/{get-etf-analysis,import-etf-holdings,save-etf-metadata,save-benchmark-returns,compare-instruments}.ts` |
| Útvonalak | `src/app/(app)/etfs/page.tsx`, `etfs/[instrumentId]/{layout,page}.tsx`, `etfs/[instrumentId]/{performance,holdings,allocation,geography,sectors,risk,costs,dividends,ai}/page.tsx`, `src/app/(app)/compare/page.tsx` |
| UI | `src/features/etf-analysis/components/{etf-header,holdings-table,holdings-import-dialog,metadata-form,ranked-bar-chart,segmented-bar,performance-table,ter-impact-calculator,drawdown-chart}.tsx`, `src/features/compare/*` |

## 8. A fájlok és mappák pontos helye

A [04_SYSTEM_ARCHITECTURE.md 3. fejezet](../04_SYSTEM_ARCHITECTURE.md#3-mappastruktúra-célállapot) szerint; a kibocsátói parserek kibocsátónként külön fájlban vannak.

## 9. Részletes, lépésenkénti útmutató

1. **T-09-01** M04 migráció + RLS-teszt.
2. **T-09-02** ETF-profil adapter → `etf_details` / `etf_metric_snapshots` / `etf_holdings_snapshots` (API-forrás, B szint).
3. **T-09-03** Metaadat-űrlap (Zod: TER 0–3%, forrás-URL `https://`, dátum ≤ ma).
4. **T-09-04** Könyvtárválasztás (ADR-0011), feltöltési korlátok ([11_SECURITY.md 3.4](../11_SECURITY.md#34-fájlfeltöltés-etf-holdings-import)).
5. **T-09-05** Parserek kibocsátónként + generikus megfeleltetés; validálás: kötelező oszlopok, a súlyösszeg 0,98–1,02 között, az „as of” dátum, duplikált sorok.
6. **T-09-06** `GetEtfAnalysis`: csak tényleges holdings-/allokációs adatból számol (FR-ETF-09); a vállalati P/E, ROIC és DCF tiltott (FR-ETF-12).
7. **T-09-07 … T-09-08** Fülek a [09_UI_UX_DESIGN.md 4.3](../09_UI_UX_DESIGN.md#43-etf-oldal-etfsinstrumentid) szerint; rész-egész megjelenítése rangsorolt oszlopokkal (nincs kördiagram).
8. **T-09-09** Benchmark-hozamok bevitele → TD (E-21) évenként; TE (E-22) csak ha havi adat is van, különben „Nincs elég adat”.
9. **T-09-10** ETF-lista + kategóriaszűrők. Adatvezérelt szabályok, pl. „USA” = az USA országsúlya ≥ 0,9, vagy a benchmark neve alapján; a szabályok egy konfigurációs fájlban vannak.
10. **T-09-11** `/compare`: 2–4 instrumentum, kulcsmutatók sorokban; ETF-eknél átfedés a közös holdingok súlyából.
11. **T-09-12** Tesztek, commit.

## 10. Minden szükséges terminálparancs

```powershell
npm view papaparse version
npm view exceljs version
npm view read-excel-file version
# a döntés (ADR-0011) után, pontos verzióval:
# npm install --save-exact <választott csomagok>
npx supabase migration new etf_data
npx supabase db reset
npx supabase gen types typescript --local | Out-File -Encoding utf8 src\infrastructure\db\database.types.ts
npx supabase test db
npm run verify
npm run test:e2e
git add .
git commit -m "feat: ETF analysis, holdings import and comparison"
```

## 11. A terminálparancsok részletes magyarázata

Az `npm view` csak lekérdez, nem telepít. A telepítés az ADR elfogadása után történik, pontos verzióval.

## 12. A szükséges kód

### 12.1. Importált sor sémája (vázlat)

```ts
// src/application/dto/etf-holdings-import.ts
import { z } from 'zod';

export const ImportedHoldingSchema = z.object({
  position: z.number().int().positive(),
  name: z.string().min(1).max(200),
  ticker: z.string().max(20).nullable(),
  isin: z.string().regex(/^[A-Z]{2}[A-Z0-9]{9}\d$/).nullable(),
  weight: z.string().regex(/^\d+(\.\d+)?$/),        // tört szövegként (0.0712)
  sector: z.string().max(100).nullable(),
  countryCode: z.string().length(2).nullable(),
  assetClass: z.string().max(50).nullable(),
});

export const HoldingsImportSchema = z.object({
  instrumentId: z.uuid(),
  asOfDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  sourceUrl: z.url().startsWith('https://'),
  fileName: z.string().max(200),
  fileSha256: z.string().length(64),
  holdings: z.array(ImportedHoldingSchema).min(1).max(20000),
});
```

### 12.2. Kibocsátói parser felülete

```ts
export interface IssuerParser {
  readonly issuer: 'ishares' | 'vanguard' | 'xtrackers' | 'amundi' | 'spdr' | 'generic';
  canParse(sample: { fileName: string; firstRows: string[][] }): boolean;
  parse(rows: string[][]): { asOfDate: string | null; holdings: unknown[]; warnings: string[] };   // a kimenetet a séma validálja
}
```

## 13. A kód részletes, kezdőknek szóló magyarázata

- A **séma** minden importált sort ellenőriz. A fájl tartalma **adat**, nem utasítás: semmilyen benne lévő szöveg nem fut le, és nem befolyásolja az alkalmazást.
- A **parser** csak „szövegtáblázatot” lát. Kibocsátónként tudja, hol kezdődik a fejléc, és melyik oszlop mit jelent; a súlyt százalékból törtre alakítja (`7,12` → `0.0712`).
- A **fájl hash-e** (SHA-256) azonosítja a feltöltött fájlt. Ugyanazt a fájlt kétszer feltöltve a rendszer felismeri a duplikációt.

## 14. A komponensek közötti kapcsolat

```text
HoldingsImportDialog (Client) → Server Action → ImportEtfHoldings → detect-issuer → parser → Zod → etf_holdings_snapshots + etf_holdings
etfs/[id]/<fül>/page.tsx (Server) → GetEtfAnalysis → domain ETF-képletek (E-xx) → view model → RankedBarChart / SegmentedBar / tables
compare/page.tsx → CompareInstruments → stock- és ETF-view modellek
```

## 15. A hibakezelés

| Helyzet | Viselkedés |
|---|---|
| Ismeretlen fájlformátum | Generikus oszlop-megfeleltetés felajánlása |
| Súlyösszeg a tűrésen kívül | Hiba a sorok számával és az összeggel; nincs mentés |
| Túl nagy fájl / rossz típus | Elutasítás magyar üzenettel |
| Nincs holdings-adat | Az Allokáció/Földrajz/Szektor fül figyelmeztetést mutat (FR-ETF-09), grafikont nem |
| TER hiányzik | A költségfül „Nincs adat – add meg a KID alapján” üzenetet és űrlapgombot mutat |

## 16. Tesztelési útmutató

| # | Teszt | Elvárt |
|---|---|---|
| 1 | Parserek anonimizált fixture-ökkel (kibocsátónként) | PASS |
| 2 | Hibás fájlok (rossz súlyösszeg, hiányzó oszlop, 6 MB, `.exe` átnevezve) | elutasítás |
| 3 | CSV-injekció: `=HYPERLINK(...)` cella | szövegként tárolódik, exportnál `'` előtaggal |
| 4 | ETF-oldalon nincs P/E/ROIC/DCF | komponensteszt PASS |
| 5 | RLS / írási jog: a megosztott ETF-táblákat a kliens nem írhatja | pgTAP PASS |
| 6 | E2E: import → Top 10 és szektorgrafikon megjelenik | PASS |

## 17. A várt eredmény

A UCITS és az USA ETF-ek teljes elemzése; az összetételi adat a hivatalos kibocsátói fájlból vagy API-ból jön, a forrás és a dátum minden nézetben látszik. Az összehasonlító oldal működik.

## 18. Gyakori hibák és megoldásuk

| Hiba | Megoldás |
|---|---|
| Az iShares CSV fejléce nem az első sorban van | A parser a metaadat-sorokat átugorja (a „Ticker” oszlopnév keresése) |
| Tizedesvessző vs. pont | A parser kibocsátónként kezeli; a generikus módnál a felhasználó választja |
| A súlyok százalékban vannak | ÷ 100 a parserben, és teszt rá |

## 19. Ellenőrzőlista

- [ ] M04 + RLS; ADR-0011 (fájlfeldolgozó könyvtár).
- [ ] Metaadat-űrlap, holdings-import, benchmark-hozamok.
- [ ] Tíz ETF-fül; kategóriaszűrő; összehasonlítás.
- [ ] Tesztek PASS.

## 20. Definition of Done

FR-ETF-01…12 és FR-CMP-01 teljesül, a tesztek ténylegesen PASS státuszúak, a holdings-adat mindenhol forrással és dátummal jelenik meg, `docs/project/` frissítve.

## 21. A következő fázis előkészítése

- Olvasd el: [08_AI_ANALYSIS.md](../08_AI_ANALYSIS.md) és [PHASE_10_AI_ANALYSIS.md](PHASE_10_AI_ANALYSIS.md).
- Regisztrálj ingyenes AI-kulcsot (Gemini, opcionálisan Groq); a kulcs a `.env.local`-ba kerül.
