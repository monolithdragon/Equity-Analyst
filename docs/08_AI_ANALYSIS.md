# 08 – AI-alapú elemzés

| Mező | Érték |
|---|---|
| Dokumentum verziója | 1.0 |
| Kutatás dátuma | 2026-12-19 |
| Megvalósítás | Phase 10 |
| Kapcsolódó | [ADR-0007](adr/ADR-0007-provider-agnostic-ai-with-rules-fallback.md) · FR-AI-01…08 ([02_PRODUCT_REQUIREMENTS.md](02_PRODUCT_REQUIREMENTS.md)) |

## 1. Alapelv: az AI értelmez, nem számol

```text
 Adatbázis ──► Domain-motor (determinisztikus képletek) ──► Bemeneti pillanatkép (JSON)
                                                              │
                                     ┌────────────────────────┼─────────────────────────┐
                                     ▼                        ▼                         ▼
                              AI-szolgáltató 1          AI-szolgáltató 2         Szabályalapú motor
                              (pl. Gemini)              (pl. Groq)               (src/domain/analysis)
                                     │                        │                         │
                                     └──────► Zod-séma + tényvalidátor ◄─────────────────┘
                                                              │
                                                              ▼
                                                    Mentés (ai_analyses) → UI
```

1. A számításokat **mindig** a domain-motor végzi (06-os dokumentum). Az AI **csak** a kész pillanatképet kapja.
2. Az AI nem kap nyers kimutatást vagy internetes hozzáférést, és nem állíthat új számadatot.
3. A kimenet **strukturált** (JSON-séma). Az alkalmazás validálja: ha bármely számszerű állítás nem szerepel a bemenetben, a választ elutasítja.
4. Ha nincs AI, elfogyott a keret, vagy a válasz érvénytelen, a **szabályalapú motor** ad értékelést. Ilyenkor a felületen „Szabályalapú elemzés” jelvény látszik.
5. Az eredmény **döntéstámogató elemzés, nem személyre szabott pénzügyi tanácsadás**. A figyelmeztetést az alkalmazás teszi hozzá, nem a modell.

## 2. Szolgáltatók értékelése (2026-12-19)

| Szolgáltató | Ingyenes keret | Strukturált kimenet | Adatfelhasználás | Értékelés |
|---|---|---|---|---|
| **Google Gemini API** | Van ingyenes szint alacsonyabb limitekkel; projektenként számolva; a napi keret csendes-óceáni idő szerint éjfélkor nullázódik; a pontos RPM/RPD modellenként az AI Studióban látható – ai.google.dev/gemini-api/docs/rate-limits | JSON-séma alapú válasz – **ELLENŐRIZENDŐ** a használt modellre | Az ingyenes szint adatkezelési feltételei (felhasználhatják-e a kéréseket fejlesztésre) – **ELLENŐRIZENDŐ** | **Elsődleges jelölt** |
| **Groq** | Bankkártya nélküli ingyenes szint; modellenkénti és szervezetenkénti limitek, a pontos értékek a konzolban (a nyilvános számok csak minták) | JSON-mód – **ELLENŐRIZENDŐ** | **ELLENŐRIZENDŐ** | **Tartalék jelölt** |
| **Mistral** (Experiment csomag) | Ingyenes, korlátozó rate limittel, kipróbálásra szánva | JSON-mód | A hivatalos súgó szerint az Experiment csomag kérései **felhasználhatók a modellek tanítására** | Opcionális – csak nyilvános piaci adattal |
| **OpenRouter** (`:free` modellek) | **ELLENŐRIZENDŐ** | Modellfüggő | Modellfüggő | Opcionális |
| **Anthropic Claude API** | Dokumentált ingyenes keret **nincs** (fizetős) | Igen: `output_config.format` JSON-séma, illetve a TypeScript SDK `messages.parse()` validáló helpere | Fizetős API | **Opcionális, fizetős adapter** – csak a felhasználó döntésével |

**Claude-adapter adatai (ha a felhasználó bekapcsolja):** csomag `@anthropic-ai/sdk`; az Anthropic által ajánlott alapmodell `claude-opus-5-5`
($4 / $20 per millió bemeneti/kimeneti token); olcsóbb alternatíva `claude-haiku-5-5` ($0,10 / $0,50 per millió token, legfeljebb 100K tokenes promptig).
A modellválasztás költségdöntés, ezt a felhasználó hozza meg. A Phase 10 elején az aktuális árakat és a hívási formát a hivatalos dokumentációból ellenőrizni kell.

**MVP-javaslat:** elsődleges Gemini (ingyenes szint), tartalék Groq, végső tartalék a szabályalapú motor. A végleges választás a Phase 10 elején történik,
az aktuális feltételek elolvasása és egy próbaelemzés után; az eredményt az [ADR-0007](adr/ADR-0007-provider-agnostic-ai-with-rules-fallback.md) rögzíti.

## 3. Adatvédelmi szabályok

| Elemzés típusa | Mit kap az AI? | Feltétel |
|---|---|---|
| Részvény, ETF | Csak nyilvános piaci adatból számolt mutatók | Alapértelmezésben engedélyezett |
| Meglévő pozíció értékelése | Relatív adatok: bekerülési ár / aktuális ár aránya, súly a portfólióban (%), tartási idő | **Kifejezett engedély** a beállításokban (alapértelmezés: KI) |
| Portfólióelemzés | Súlyok (%), eloszlások, hozam- és kockázati mutatók | **Kifejezett engedély** (alapértelmezés: KI) |
| Soha | E-mail, név, felhasználó-ID, abszolút vagyonösszeg, tranzakciós lista | – |

Ha a választott szolgáltató feltételei szerint a kérések tanításra felhasználhatók, a beállítások oldal ezt jelzi a kapcsoló mellett.

## 4. Bemeneti pillanatkép (input snapshot)

```jsonc
{
  "snapshotVersion": "1",
  "analysisType": "stock",                 // stock | etf | portfolio | position
  "instrument": { "name": "Example Corp", "ticker": "EXM", "exchangeMic": "XNAS", "currency": "USD", "type": "stock" },
  "dataAsOf": "2026-12-18",                // a legfrissebb felhasznált adat dátuma
  "coverageTier": 1,
  "metrics": [
    { "id": "S-12", "nameHu": "P/E", "value": "20.00", "unit": "multiple", "period": "TTM", "status": "actual", "source": "sec_edgar" },
    { "id": "S-45", "nameHu": "ROIC", "value": "0.1043", "unit": "ratio", "period": "FY2025", "status": "derived", "source": "sec_edgar" }
  ],
  "trends": [ { "id": "S-10", "series": [ { "period": "FY2023", "value": "0.18" }, { "period": "FY2024", "value": "0.12" } ] } ],
  "dcf": { "method": "fcff", "intrinsicPerShare": "28.43", "marginOfSafety": "-0.5477", "assumptions": { "r": "0.10", "g": "0.03" } },
  "missingData": [ "S-32 (osztalékadat nem elérhető)" ],
  "warnings": [ "TERMINAL_VALUE_DOMINATES" ],
  "position": null                         // csak engedéllyel
}
```

- A számok **szövegként**, a felületen is használt kerekítéssel szerepelnek, így a validátor pontos egyezést tud vizsgálni.
- `input_hash = SHA-256(kanonikus JSON + prompt_version + modell)` → ugyanarra a bemenetre a mentett elemzés újrahasznosítható (7 napig).

## 5. Kimeneti séma (vázlat – Zod a Phase 10-ben)

```ts
const AiRating = z.enum(['positive', 'cautiously_positive', 'neutral', 'cautiously_negative', 'negative']);
const Topic = z.enum([
  'business_quality', 'business_model', 'growth', 'profitability', 'balance_sheet', 'cash_flow',
  'competitive_advantage', 'economic_moat', 'management', 'valuation', 'risks', 'future_outlook',
]);

export const StockAnalysisOutput = z.object({
  rating: AiRating,
  summaryHu: z.string().min(50).max(1500),
  uncertainty: z.enum(['low', 'medium', 'high']),
  sections: z.array(z.object({
    topic: Topic,
    assessment: z.enum(['strong', 'adequate', 'weak', 'not_assessable']),
    reasoningHu: z.string().min(20),
    basis: z.enum(['computed_metrics', 'general_knowledge']),  // tény vs. általános tudás
    facts: z.array(z.object({ metricId: z.string(), value: z.string(), commentHu: z.string() })),
    assumptionsHu: z.array(z.string()),
  })).length(12),
  supportingFactorsHu: z.array(z.string()).min(1),
  opposingFactorsHu: z.array(z.string()).min(1),
  risksHu: z.array(z.string()).min(1),
  valuationViewHu: z.string(),
  dcfViewHu: z.string(),
  keyAssumptionsHu: z.array(z.string()),
  watchItemsHu: z.array(z.string()),
  missingDataHu: z.array(z.string()),
  positionView: z.object({                  // csak 'position' típusnál
    companyQualityHu: z.string(), currentValuationHu: z.string(), entryPriceContextHu: z.string(),
  }).nullable(),
});
```

## 6. Promptterv

**Rendszerprompt (lényege, `prompt_version = stock-v1`):**

1. Szerep: pénzügyi elemző, aki **kizárólag** a megadott JSON-adatokból dolgozik, és magyarul ír.
2. Tilos: új számadatot állítani; árfolyamcélt, hozamígéretet vagy vételi/eladási utasítást adni; a hiányzó adatot pótolni.
3. Kötelező: minden számszerű állításnál a `metricId` megadása; a tény és a feltételezés szétválasztása; a bizonytalanság jelzése; a hiányzó adatok felsorolása.
4. Minőségi szempontok (moat, menedzsment, üzleti modell): ezeket csak `basis: general_knowledge` jelöléssel szabad értékelni, számadat nélkül, és meg kell jegyezni, hogy a modell tudása nem friss és ellenőrizendő. Ha nem tud érdemben nyilatkozni, `not_assessable`.
5. A vállalat minősége, az értékeltség és (pozíciónál) a felhasználó bekerülési ára három külön kérdés.
6. A kimenet kizárólag a megadott JSON-séma szerinti objektum.

A felhasználói üzenet a 4. fejezet pillanatképe. A promptok a `src/infrastructure/providers/ai/prompts/` mappában verziózott fájlok;
változtatásnál új `prompt_version` kell.

## 7. Validálás (tényellenőrzés)

| # | Ellenőrzés | Hiba esetén |
|---|---|---|
| 1 | JSON-séma (Zod) | Egy újrapróbálás a hibaüzenettel, utána következő szolgáltató |
| 2 | Minden `facts[].metricId` létezik a pillanatképben, és a `value` pontosan egyezik | Elutasítás |
| 3 | A szabad szövegben szereplő számok (%, pénzösszeg, szorzó) mindegyike megtalálható a pillanatképben (kerekítési tűréssel) | Elutasítás |
| 4 | `general_knowledge` alapú szakasz nem tartalmazhat számot | Elutasítás |
| 5 | Tiltott kifejezések (pl. „garantált”, „biztosan emelkedik”, „vegyél”, „add el”) | Elutasítás |
| 6 | A 12 szempont mindegyike szerepel pontosan egyszer | Elutasítás |

Elutasításnál a szolgáltatói láncban a következő jön, a végén a szabályalapú motor. A `status` mező értéke: `completed`, `fallback` vagy `failed_validation`.

## 8. Szabályalapú tartalék motor (`src/domain/analysis/rules-engine.ts`)

Determinisztikus pontozás szempontonként `−2…+2` skálán. A küszöbök konstansok a `src/domain/analysis/thresholds.ts` fájlban; dokumentáltak és tesztelhetők.

| Szempont | Mutató(k) | +2 | +1 | 0 | −1 | −2 |
|---|---|---|---|---|---|---|
| Growth | Revenue CAGR 3 év (S-34) | ≥ 15% | 8–15% | 3–8% | 0–3% | < 0% |
| Profitability | ROIC (S-45) | ≥ 20% | 12–20% | 8–12% | 4–8% | < 4% |
| Margin trend | Operating Margin változása 3 év alatt | ≥ +3 pont | +1…+3 | ±1 | −1…−3 | ≤ −3 pont |
| Balance Sheet | Nettó adósság / EBITDA | nettó készpénz | < 1 | 1–2 | 2–3,5 | > 3,5 |
| Cash Flow | FCF Conversion (S-26) | ≥ 1,0 | 0,8–1,0 | 0,6–0,8 | 0,3–0,6 | < 0,3 vagy negatív FCF |
| Valuation | FCF Yield (S-29) | ≥ 7% | 5–7% | 3–5% | 1,5–3% | < 1,5% |
| DCF | Margin of Safety (S-43) | ≥ 30% | 10–30% | −10…10% | −30…−10% | < −30% |

- **Nem értékelhető szabályalapon:** Business Model, Competitive Advantage, Economic Moat, Management, Future Outlook → `not_assessable` „Szabályalapon nem értékelhető” szöveggel.
- **Összesítés:** az értékelhető szempontok átlaga → `≥ 1,0` Pozitív · `0,4…1,0` Óvatosan pozitív · `−0,4…0,4` Semleges · `−1,0…−0,4` Óvatosan negatív · `< −1,0` Negatív.
- **Bizonytalanság:** ha a 7 számszerű szempontból 3-nál kevesebb értékelhető → `neutral` + `uncertainty: high`.
- **ETF-szabályok** (külön): TER, Tracking Difference, diverzifikáció (`N_eff`, Top 10), volatilitás, max. drawdown, AUM.
- **Portfólió-szabályok:** koncentráció (legnagyobb pozíció > 20%, Top 10 > 70%), devizakitettség, eszköztípus-arány, drawdown.
- A szöveges indoklás sablonokból készül (pl. „A ROIC 10,4%, ami a 8–12%-os sávba esik: átlagos tőkehatékonyság.”).

## 9. Működési szabályok

| Szabály | Érték |
|---|---|
| Időkorlát AI-hívásra | 60 s |
| Újrapróbálás | 1× sémahibánál, hálózati hibánál a következő szolgáltató |
| Felhasználói napi limit | 30 AI-elemzés/nap (konfigurálható) |
| Egyidejű elemzés felhasználónként | 1 |
| Cache | azonos `input_hash` → mentett elemzés (7 napig) |
| Kulcsok | `GEMINI_API_KEY`, `GROQ_API_KEY`, opcionálisan `MISTRAL_API_KEY`, `OPENROUTER_API_KEY`, `ANTHROPIC_API_KEY` – csak szerveroldalon |
| Napló | szolgáltató, modell, státusz, időtartam, token-felhasználás – **a pillanatkép és a válasz csak az `ai_analyses` táblában** |

## 10. Megjelenítés (AI Analysis fül)

- Értékelés-jelvény (5 fokozat, szín + szöveg + ikon), összefoglaló, bizonytalanság.
- 12 szempont kártyákon: értékelés, indoklás, felhasznált mutatók (kattintható → képlet és forrás), feltételezések; `general_knowledge` alapú szakaszon „Általános tudás – ellenőrizendő” jelölés.
- Mellette / ellene szóló tényezők, kockázatok, értékeltség, DCF-értelmezés, figyelendő tényezők, hiányzó adatok.
- Lábléc: adatok dátuma, szolgáltató, modell, prompt-verzió, „Szabályalapú elemzés” jelvény (ha az), **kötelező figyelmeztetés**:
  > „Ez az elemzés automatikusan készült a megjelenített adatokból. Nem személyre szabott pénzügyi tanácsadás, és nem tartalmaz hozamígéretet. A múltbeli adatok nem garantálják a jövőbeli eredményt.”

## 11. Tesztelés

- **Unit:** validátor (helyes válasz; kitalált szám; rossz enum; hiányzó szakasz; tiltott kifejezés), szabálymotor (küszöbök határértékei), hash-számítás.
- **Kontraktus:** adapterek rögzített válasz-fixture-ökkel (a CI-ban nincs élő AI-hívás).
- **Kézi értékelőkészlet (Phase 10 vége):** 10 instrumentum (USA/EU részvény, UCITS ETF, hiányos adatú eset). Értékelési szempontok: nincs kitalált adat, a hiányzó adatok jelezve vannak, magyar nyelv, a tény és a feltételezés szét van választva, és az értékelés konzisztens a szabálymotor irányával.
