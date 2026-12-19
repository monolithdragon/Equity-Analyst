# PHASE 10 – AI Analysis (AI-elemzés és szabályalapú tartalék)

| Mező | Érték |
|---|---|
| Fázis | 10 |
| Státusz | BACKLOG |
| Becsült idő | 15–25 óra |
| Dokumentum állapota | **TERV** – a szolgáltató (T-10-01) és az SDK-hívások a fázis elején, az aktuális hivatalos dokumentáció alapján véglegesülnek |
| Backlog | T-10-01 … T-10-11 |
| Kapcsolódó | FR-AI-01…08, FR-STK-08 · [08_AI_ANALYSIS.md](../08_AI_ANALYSIS.md) · [ADR-0007](../adr/ADR-0007-provider-agnostic-ai-with-rules-fallback.md) |

## 1. Fázis célja

Részvény- és ETF-elemzés AI-val: az AI a determinisztikus motor kész pillanatképét értelmezi, a kimenete strukturált és tényvalidált.
Ha nincs AI, elfogyott a keret, vagy a válasz érvénytelen, a szabályalapú motor ad értékelést. A Minőségi elemzés fül (12 szempont) is itt telik meg.
A pozíció- és portfólióelemzés bekötése a Phase 11-ben történik (az infrastruktúra itt készül el).

## 2. Mit fogunk elkészíteni?

- T-10-01: szolgáltató-ellenőrzés (ingyenes keret, adatfelhasználás, strukturált kimenet) → [ADR-0007](../adr/ADR-0007-provider-agnostic-ai-with-rules-fallback.md) és [08_AI_ANALYSIS.md](../08_AI_ANALYSIS.md) frissítése.
- M05 migráció: `ai_analyses` + RLS; `profiles` kiegészítése: `ai_allow_position_data`, `ai_allow_portfolio_data` (alapértelmezés: `false`).
- Pillanatkép-építő (`buildAnalysisSnapshot`) a view modellekből, kanonikus JSON-nal és `input_hash`-sel.
- Kimeneti Zod-séma + tényvalidátor ([08_AI_ANALYSIS.md 5. és 7. fejezet](../08_AI_ANALYSIS.md#5-kimeneti-séma-vázlat--zod-a-phase-10-ben)).
- Szabálymotor: `src/domain/analysis/{thresholds,rules-engine,rating}.ts`.
- Adapterek: Gemini, Groq (+ opcionálisan Anthropic, csak a felhasználó döntésével); verziózott promptfájlok.
- `GenerateAiAnalysis` use case (cache, lánc, validálás, tartalék, mentés) + `/api/ai/analyze` (rate limit: 30/nap/felhasználó, 1 egyidejű).
- UI: AI-fül (részvény, ETF), Minőségi elemzés fül; beállítások: AI-adatküldési engedélyek.

## 3. Miért van szükség erre?

A sok mutató értelmezése kezdőknek nehéz; az AI összefoglalja, mi szól a befektetés mellett és ellene. A validátor és a tartalékmotor biztosítja,
hogy az AI ne találjon ki adatot (FR-AI-01), és hogy az elemzés AI nélkül is működjön (FR-AI-06).

## 4. Előfeltételek

- A Phase 07–09 DONE (a view modellek léteznek).
- Legalább egy AI-kulcs a `.env.local`-ban (`GEMINI_API_KEY` vagy `GROQ_API_KEY`). Kulcs nélkül is tesztelhető a szabályalapú ág.

## 5. Szükséges programok és eszközök

| Elem | Megjegyzés |
|---|---|
| A választott szolgáltató hivatalos SDK-ja vagy REST API-ja | T-10-01 dönt; új csomag csak pontos verzióval és ADR-rel |
| Opcionális: `@anthropic-ai/sdk` | Csak ha a felhasználó bekapcsolja a fizetős Claude-adaptert. A hívási formát (strukturált kimenet: `output_config.format` / `messages.parse()`, modellazonosító) a hivatalos dokumentáció alapján kell véglegesíteni |

## 6. Új fogalmak magyarázata

| Fogalom | Magyarázat |
|---|---|
| **LLM** | Nagy nyelvi modell: szöveget értelmez és szöveget állít elő |
| **Strukturált kimenet** | A modell meghatározott JSON-séma szerint válaszol, nem szabad szövegben |
| **Prompt** | A modellnek adott utasítás és adat |
| **Hallucináció** | Amikor a modell valótlant (pl. nem létező számot) állít |
| **Kanonikus JSON** | Rendezett kulcsú, egyértelmű JSON-forma – ugyanaz a tartalom mindig ugyanazt a hash-t adja |
| **Rate limit felhasználónként** | Napi és egyidejű korlát az AI-hívásokra |

## 7. A létrehozandó fájlok listája

| Terület | Fájlok |
|---|---|
| Domain | `src/domain/analysis/{thresholds,rules-engine,rating,quality-criteria}.ts` + tesztek |
| Application | `src/application/use-cases/generate-ai-analysis.ts`, `src/application/analysis/{build-snapshot,canonical-json,validate-ai-output,output-schema}.ts` + tesztek |
| Infrastruktúra | `src/infrastructure/providers/ai/{gemini,groq,anthropic}/adapter.ts`, `src/infrastructure/providers/ai/prompts/{stock-v1,etf-v1}.md`, `__fixtures__/` |
| Migráció | `supabase/migrations/<ts>_ai_analyses.sql`, `supabase/tests/rls_ai_analyses.test.sql` |
| API / UI | `src/app/api/ai/analyze/route.ts`, `src/features/ai-analysis/components/{ai-analysis-panel,rating-badge,section-card,factor-list,ai-disclaimer}.tsx`, a `stocks/[id]/ai`, `stocks/[id]/quality`, `etfs/[id]/ai` oldalak, `src/features/settings/ai-permissions-card.tsx` |

## 8. A fájlok és mappák pontos helye

A [04_SYSTEM_ARCHITECTURE.md 3. fejezet](../04_SYSTEM_ARCHITECTURE.md#3-mappastruktúra-célállapot) szerint. A promptok verziókezelt Markdown-fájlok; a kód betölti őket.

## 9. Részletes, lépésenkénti útmutató

1. **T-10-01** A szolgáltatók aktuális feltételeinek elolvasása (ingyenes keret, adatfelhasználás). Próbahívás egy rögzített pillanatképpel, majd döntés, és az ADR frissítése.
2. **T-10-02** M05 migráció + RLS-teszt.
3. **T-10-03** Pillanatkép-építő: csak `MetricViewModel`-ekből; a számok a felületen használt kerekítéssel, szövegként.
4. **T-10-04** Kimeneti séma + validátor (a 6 ellenőrzés), fixture-tesztekkel.
5. **T-10-05** Szabálymotor a küszöbtáblával ([08_AI_ANALYSIS.md 8. fejezet](../08_AI_ANALYSIS.md#8-szabályalapú-tartalék-motor-srcdomainanalysisrules-enginets)); a küszöbök határértékeire teszt.
6. **T-10-06** Adapterek (időkorlát 60 s, egy újrapróbálás sémahibánál), fixture-kontraktustesztek.
7. **T-10-07** Promptfájlok `stock-v1`, `etf-v1`.
8. **T-10-08** Use case: cache (`input_hash`, 7 nap) → lánc → validálás → tartalék → mentés; Route Handler felhasználónkénti limittel.
9. **T-10-09** UI: AI-fül (indítógomb, betöltési állapot, eredmény, figyelmeztetés) és Minőségi elemzés fül (12 szempont).
10. **T-10-10** Beállítások: AI-adatküldési engedélyek (szöveges magyarázattal, a szolgáltató adatfelhasználási feltételeinek összefoglalójával).
11. **T-10-11** Tesztek + kézi értékelőkészlet (10 instrumentum), az eredmény a `DEVELOPMENT_LOG.md`-ben; commit.

## 10. Minden szükséges terminálparancs

```powershell
npx supabase migration new ai_analyses
npx supabase db reset
npx supabase gen types typescript --local | Out-File -Encoding utf8 src\infrastructure\db\database.types.ts
npx supabase test db
npm run verify
npm run test:e2e
git add .
git commit -m "feat: AI analysis with validated structured output and rules fallback"
```

## 11. A terminálparancsok részletes magyarázata

A parancsok a korábbi fázisokból ismertek. Az élő AI-hívás **nem** része az automatikus teszteknek (a CI-ban és a `npm run test`-ben fixture-ök futnak).

## 12. A szükséges kód

### 12.1. A use case folyamata (vázlat)

```ts
// src/application/use-cases/generate-ai-analysis.ts
export async function generateAiAnalysis(deps: Deps, request: { userId: string; instrumentId: string; type: 'stock' | 'etf' }) {
  const snapshot = await deps.buildSnapshot(request);                 // csak kiszámolt mutatók
  const hash = deps.hash(canonicalJson(snapshot), PROMPT_VERSION);
  const cached = await deps.repository.findRecent(request.userId, hash, { maxAgeDays: 7 });
  if (cached) return cached;

  for (const provider of deps.providers) {                            // pl. Gemini → Groq
    const raw = await provider.analyze({ snapshot, promptVersion: PROMPT_VERSION });
    if (!raw.ok) continue;
    const validated = validateAiOutput(raw.data, snapshot);           // Zod + tényellenőrzés
    if (validated.ok) return deps.repository.save({ ...validated.value, status: 'completed', providerId: provider.id, hash });
  }
  const fallback = runRulesEngine(snapshot);                          // determinisztikus
  return deps.repository.save({ ...fallback, status: 'fallback', providerId: 'rules_engine', hash });
}
```

### 12.2. Tényvalidátor – számellenőrzés (vázlat)

```ts
// A szabad szövegben talált számokat (pl. "10,4%", "20×", "1 234 USD") a pillanatkép formázott értékeivel vetjük össze.
const NUMBER_PATTERN = /[−-]?\d{1,3}(?:[ \u00a0]\d{3})*(?:,\d+)?\s?(?:%|×|[A-Z]{3}|Ft)?/g;
// Minden találatnak szerepelnie kell a pillanatkép megengedett értékei között (kerekítési tűréssel), különben elutasítás.
```

## 13. A kód részletes, kezdőknek szóló magyarázata

- A **folyamat** először a cache-t nézi (ugyanarra az adatra nem kérdezünk újra), majd sorban a szolgáltatókat. Minden választ ellenőriz. Ha egyik sem jó, a szabálymotor dönt, így a felhasználó mindig kap elemzést, és látja, ki készítette.
- A **validátor** a legfontosabb biztonsági elem: ha a modell egy olyan számot ír, amely nincs a bemenetben (pl. „a P/E 15”, miközben a valóság 20), az egész válasz elutasításra kerül.
- A **szabálymotor** a küszöbtábla alapján pontoz. Az „üzleti modell” vagy a „menedzsment” típusú szempontokat számokból nem tudja megítélni, ezért ezeknél őszintén azt írja: „Szabályalapon nem értékelhető”.

## 14. A komponensek közötti kapcsolat

```text
AI-fül (Client) → /api/ai/analyze (rate limit, auth) → GenerateAiAnalysis
   → buildSnapshot (view modellek ← domain) → cache (ai_analyses)
   → AiAnalysisProvider-ek (Gemini → Groq → [Anthropic]) → validateAiOutput
   → [tartalék] rules-engine (domain/analysis)
   → mentés → AiAnalysisPanel (RatingBadge, SectionCard, AiDisclaimer)
Minőségi elemzés fül → ugyanaz az eredmény (12 szempont), vagy a szabálymotor
```

## 15. A hibakezelés

| Helyzet | Viselkedés |
|---|---|
| Nincs AI-kulcs | Szabályalapú elemzés, „Szabályalapú elemzés” jelvénnyel, és tájékoztatás a kulcs beállításáról |
| Kvóta / 429 | Következő szolgáltató → tartalék |
| Érvénytelen válasz | `failed_validation` naplózva; tartalék |
| Napi felhasználói limit elérve | 429 + magyar üzenet; a korábbi elemzések elérhetők |
| Időtúllépés (60 s) | Következő szolgáltató |

## 16. Tesztelési útmutató

| # | Teszt | Elvárt |
|---|---|---|
| 1 | Validátor: helyes válasz / kitalált szám / rossz enum / hiányzó szakasz / tiltott kifejezés / számot tartalmazó `general_knowledge` szakasz | elfogad / 5× elutasít |
| 2 | Szabálymotor: küszöbhatárok (pl. ROIC 0.12 → +1), kevés adat → `neutral` + `high` | PASS |
| 3 | Kanonikus JSON: kulcssorrend-függetlenség, stabil hash | PASS |
| 4 | Use case: cache-találat, lánc, tartalék (helyettesített adapterekkel) | PASS |
| 5 | Rate limit: a 31. kérés 429 | PASS |
| 6 | RLS: B nem látja A elemzéseit | pgTAP PASS |
| 7 | E2E (fixture): AI-fül → érvénytelen válasz → szabályalapú elemzés jelvénnyel | PASS |
| 8 | Kézi értékelőkészlet (10 eset) | 0 kitalált adat; a hiányok jelezve; magyar nyelv |

## 17. A várt eredmény

Az AI-fül strukturált, magyar nyelvű, validált elemzést mutat (vagy szabályalapú tartalékot), az adatok dátumával, a szolgáltató megjelölésével és a kötelező figyelmeztetéssel.

## 18. Gyakori hibák és megoldásuk

| Hiba | Megoldás |
|---|---|
| A modell nem tartja a sémát | Az SDK strukturáltkimenet-funkcióját használd (ne szabad szöveg + JSON-kivágás), és ellenőrizd a séma támogatott elemeit |
| Sok elutasítás a számellenőrzés miatt | A prompt kérje, hogy a modell a számokat pontosan a megadott formában idézze; a tűrést **ne** lazítsd indoklás nélkül |
| Angol nyelvű válasz | A rendszerprompt elején legyen a magyar nyelvi utasítás, és a séma mezőnevei utaljanak rá (`…Hu`) |

## 19. Ellenőrzőlista

- [ ] ADR-0007 frissítve a választott szolgáltatóval.
- [ ] M05 + RLS; AI-engedélyek a profilban (alapértelmezés: ki).
- [ ] Pillanatkép, séma, validátor, szabálymotor, adapterek, promptok.
- [ ] Use case + API + rate limit; UI-fülek; figyelmeztetés.
- [ ] Tesztek PASS; kézi értékelés dokumentálva.

## 20. Definition of Done

FR-AI-01…08 (a pozíció/portfólió rész a Phase 11-ben) és FR-STK-08 teljesül, nincs kulcs a kódban, a tesztek ténylegesen PASS státuszúak, `docs/project/` frissítve.

## 21. A következő fázis előkészítése

- Gyűjtsd össze a saját tranzakcióidat (dátum, mennyiség, ár, díj, deviza) egy táblázatba – a Phase 11 tesztjeihez és első feltöltéséhez.
- Olvasd el: [PHASE_11_PORTFOLIO_MANAGEMENT.md](PHASE_11_PORTFOLIO_MANAGEMENT.md).
