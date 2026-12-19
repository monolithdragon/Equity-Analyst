# PHASE 08 – Valuation and DCF (DCF-modell, szenzitivitás, szcenáriók)

| Mező | Érték |
|---|---|
| Fázis | 08 |
| Státusz | BACKLOG |
| Becsült idő | 12–18 óra |
| Dokumentum állapota | **TERV** – a DCF-motor a Phase 05-ben készül; itt a felület, a bemenet-előkészítés és a mentés véglegesül |
| Backlog | T-08-01 … T-08-08 |
| Kapcsolódó | FR-DCF-01…10 · [06_FINANCIAL_FORMULAS.md 5. fejezet](../06_FINANCIAL_FORMULAS.md#5-dcf-modell--teljes-leírás) |

## 1. Fázis célja

Interaktív DCF-értékelés a részvényoldal DCF-fülén: választható módszer (FCFF / FCFE / egyszerűsített FCF), módosítható feltételezések, azonnal frissülő eredmény,
szenzitivitási tábla (diszkontráta × terminális növekedés), Bear/Base/Bull szcenáriók a különbségeket okozó tényezők kimutatásával, és a szcenáriók mentése.

## 2. Mit fogunk elkészíteni?

- `PrepareDcfInputs` use case: a kimutatásokból az alapértelmezett bemenetek (kiinduló cash flow módszerenként, történeti növekedés, nettó adósság, részvényszám, ár) a hiányok listájával.
- DCF-feltételezés-űrlap (React Hook Form + Zod; százalékos mezők; a változásra a domain-motor a **böngészőben** azonnal újraszámol).
- Eredménypanel: évenkénti CF és PV, TV, PV of TV, EV (csak FCFF), Equity Value, Intrinsic Value / részvény, Margin of Safety, a TV aránya, figyelmeztetések.
- Szenzitivitási hőtérkép-tábla (divergáló skála: kék, ha a belső érték az ár felett van; piros, ha alatta; szürke középpont; cellánként számmal is), érvénytelen cellák „Érvénytelen (r ≤ g)” felirattal.
- Szcenáriók: Bear/Base/Bull egymás mellett, attribúciós (tornádó) tábla és divergáló oszlop.
- M03 migráció (`dcf_scenarios`) + mentés/betöltés Server Actionnel.

## 3. Miért van szükség erre?

A belső érték becslése a részvényelemzés kulcsa (US-04), de nagyon érzékeny a feltételezésekre. A szenzitivitási tábla és a szcenáriók ezt az érzékenységet teszik láthatóvá,
így a felhasználó nem egyetlen, hamisan pontos számot lát.

## 4. Előfeltételek

- A Phase 05 (DCF-motor) és a Phase 07 (részvényoldal) DONE.

## 5. Szükséges programok és eszközök

| Csomag | Verzió | Megjegyzés |
|---|---|---|
| `react-hook-form` | 7.94.0 | Űrlapkezelés |
| `@hookform/resolvers` | 7.0.22 | Zod-séma az űrlaphoz |
| shadcn `form` vagy `field` komponens | a CLI aktuális ajánlása szerint | `npx shadcn@4.24.1 add form` – ha a CLI már a `field` komponenst ajánlja, azt használjuk (a fázis elején ellenőrizendő) |

## 6. Új fogalmak magyarázata

| Fogalom | Magyarázat |
|---|---|
| **FCFF / FCFE / egyszerűsített FCF** | Lásd [13_GLOSSARY.md](../13_GLOSSARY.md); a módszerek nem keverhetők |
| **Szenzitivitási tábla** | A belső érték két feltételezés különböző kombinációinál |
| **Szcenárió** | Teljes, önálló feltételezéskészlet (pesszimista / alap / optimista) |
| **Tornádótábla** | Egyszerre egy feltételezést változtatunk, és megmutatjuk, mennyit mozdít az eredményen |
| **Kontrollált űrlapmező** | Az űrlap értékét a React Hook Form kezeli; változáskor újraszámolás indul |

## 7. A létrehozandó fájlok listája

| Terület | Fájlok |
|---|---|
| Application | `src/application/use-cases/{prepare-dcf-inputs,save-dcf-scenario,list-dcf-scenarios}.ts` (+ tesztek), `src/application/dto/dcf-dto.ts` (Zod: decimálisok szövegként) |
| Migráció | `supabase/migrations/<ts>_dcf_scenarios.sql`, `supabase/tests/rls_dcf_scenarios.test.sql` |
| UI | `src/features/dcf/components/{dcf-workspace,assumptions-form,method-selector,results-panel,sensitivity-table,scenario-comparison,attribution-table}.tsx`, `src/features/dcf/use-dcf-calculation.ts` |
| Útvonal | `src/app/(app)/stocks/[instrumentId]/dcf/page.tsx` |
| Server Action | `src/server/actions/dcf-scenarios.ts` |

## 8. A fájlok és mappák pontos helye

A DCF-felület a `src/features/dcf/` mappában van; a fül oldala csak összerakja (Server Component: alapértelmezett bemenetek → Client `DcfWorkspace`).

## 9. Részletes, lépésenkénti útmutató

1. **T-08-01** Csomagok + shadcn űrlapkomponens.
2. **T-08-02** `PrepareDcfInputs` + teszt (hiányzó adat → lista, nincs érték).
3. **T-08-03** Űrlap: módszerválasztó (az egyszerűsített FCF-nél kötelező figyelmeztetés és a „WACC / Ke” értelmezés választása), 3 növekedési ráta, `r`, `g`, nettó adósság, részvényszám; Zod-validálás (pl. `r` 0–50%, `g` −5…+10%).
4. **T-08-04** Eredménypanel; az újraszámolás a `useDcfCalculation` hookban (`useMemo`), a domain `runDcf` függvényével.
5. **T-08-05** Szenzitivitási tábla (`buildSensitivityGrid`), billentyűzettel bejárható, minden cella `aria-label`-lel.
6. **T-08-06** Szcenáriók (`deriveScenarios`, `attributeScenarioDifference`), egymás melletti összehasonlítás + tornádó.
7. **T-08-07** M03 migráció, RLS-teszt, mentés/betöltés (az `assumptions` JSON-ban a számok szövegként).
8. **T-08-08** Tesztek, commit.

## 10. Minden szükséges terminálparancs

```powershell
npm install --save-exact react-hook-form@7.94.0 @hookform/resolvers@7.0.22
npx shadcn@4.24.1 add form
npx supabase migration new dcf_scenarios
npx supabase db reset
npx supabase gen types typescript --local | Out-File -Encoding utf8 src\infrastructure\db\database.types.ts
npx supabase test db
npm run verify
npm run test:e2e
git add .
git commit -m "feat: interactive DCF with sensitivity and scenarios"
```

## 11. A terminálparancsok részletes magyarázata

A `npx shadcn add form` bemásolja az űrlap-segédkomponenseket; a többi parancs a korábbi fázisokból ismert.

## 12. A szükséges kód

### 12.1. Űrlapséma (vázlat)

```ts
// src/features/dcf/assumptions-schema.ts
import { z } from 'zod';

const percent = (min: number, max: number) =>
  z.string().regex(/^-?\d+(\.\d+)?$/, 'Számot adj meg').refine((v) => Number(v) >= min && Number(v) <= max, `${min}–${max}% közötti érték`);

export const DcfAssumptionsFormSchema = z
  .object({
    method: z.enum(['fcff', 'fcfe', 'simplified_fcf']),
    simplifiedTreatment: z.enum(['as_fcff', 'as_fcfe']).optional(),
    growth1: percent(-50, 100), growth2: percent(-50, 100), growth3: percent(-50, 100),
    discountRate: percent(0.1, 50),
    terminalGrowth: percent(-5, 10),
  })
  .refine((v) => Number(v.discountRate) > Number(v.terminalGrowth), {
    path: ['terminalGrowth'],
    message: 'A diszkontrátának nagyobbnak kell lennie a terminális növekedésnél (r > g).',
  })
  .refine((v) => v.method !== 'simplified_fcf' || v.simplifiedTreatment !== undefined, {
    path: ['simplifiedTreatment'],
    message: 'Válaszd ki, hogy az egyszerűsített FCF-et FCFF- vagy FCFE-közelítésként kezeljük.',
  });
// Az űrlap százalékban kér (pl. "10"), a domain törtet kap ("0.10") – az átalakítás a hookban, Decimal-lal történik.
```

> A `Number()` itt csak a **tartomány-validáláshoz** kell (megjelenítési szintű ellenőrzés); a számítás a domainben Decimal-lal történik.

### 12.2. Újraszámolás a böngészőben (vázlat)

```ts
// src/features/dcf/use-dcf-calculation.ts
'use client';
export function useDcfCalculation(base: DcfBaseInputs, form: DcfAssumptionsForm) {
  return useMemo(() => {
    const assumptions = toDomainAssumptions(base, form);     // százalék → tört, szöveg → Decimal
    return { result: runDcf(assumptions), grid: buildSensitivityGrid(assumptions) };
  }, [base, form]);
}
```

## 13. A kód részletes, kezdőknek szóló magyarázata

- A **Zod-séma** két szinten véd: mezőnként (szám-e, tartományon belül van-e) és mezők között (`r > g`). A hibaüzenet magyarul, a mező alatt jelenik meg.
- A **`useMemo`** csak akkor számol újra, ha a bemenetek változtak, így a gépelés gördülékeny marad.
- A **domain-motor** ugyanaz, amit a Phase 05 tesztelt. A böngészőben futva is ugyanazt az eredményt adja, mint a szerveren.

## 14. A komponensek közötti kapcsolat

```text
dcf/page.tsx (Server) → PrepareDcfInputs → alapértelmezett bemenetek + hiánylista
   └─ DcfWorkspace (Client) → AssumptionsForm (RHF+Zod) → useDcfCalculation → domain runDcf / buildSensitivityGrid / deriveScenarios
         ├─ ResultsPanel · SensitivityTable · ScenarioComparison · AttributionTable
         └─ Mentés → Server Action → SaveDcfScenario → dcf_scenarios (RLS)
```

## 15. A hibakezelés

- Hiányzó kritikus bemenet → nincs belső érték; a panel felsorolja, mi hiányzik, és melyik mezőben adható meg kézzel („Saját adat” jelöléssel).
- `r ≤ g` → űrlaphiba és „Érvénytelen” cellák.
- `TERMINAL_VALUE_DOMINATES` és más figyelmeztetések a panel tetején, állapotszínnel, ikonnal és szöveggel.
- Mentési hiba → `toast` értesítés, a beírt adatok megmaradnak.

## 16. Tesztelési útmutató

| # | Teszt | Elvárt |
|---|---|---|
| 1 | `PrepareDcfInputs` hiányzó nettó adóssággal (FCFF) | hiánylista, nincs érték |
| 2 | Űrlapséma: `r = 3`, `g = 3` | hiba a `terminalGrowth` mezőn |
| 3 | Komponens: a feltételezés módosítása frissíti a belső értéket | PASS |
| 4 | Szenzitivitási tábla: érvénytelen cella felirata; a középső cella = Base | PASS |
| 5 | RLS: B nem látja A szcenárióit | pgTAP PASS |
| 6 | E2E: módosítás → frissül; mentés → újratöltés után betölthető | PASS |

## 17. A várt eredmény

A DCF-fülön a felhasználó választhat módszert, módosíthatja a feltételezéseket, és azonnal látja az eredményt, az érzékenységet és a szcenáriók közti különbségeket.
Ezeket el is mentheti.

## 18. Gyakori hibák és megoldásuk

| Hiba | Megoldás |
|---|---|
| Minden gépelésre lassú újraszámolás | `useMemo` + a szenzitivitási rács méretének korlátozása (5×5) |
| A mentett szcenárió számai eltérnek | Ellenőrizd, hogy szövegként (nem `number`-ként) kerültek-e a JSON-ba |
| Űrlaphiba nem látszik | A mező `FormMessage` komponense hiányzik |

## 19. Ellenőrzőlista

- [ ] Három módszer, a keverés típusszinten kizárva; egyszerűsített FCF figyelmeztetéssel.
- [ ] Azonnali újraszámolás; szenzitivitás; szcenáriók + attribúció.
- [ ] Mentés/betöltés RLS-sel.
- [ ] Tesztek PASS.

## 20. Definition of Done

FR-DCF-01…10 teljesül, a tesztek ténylegesen PASS státuszúak, a felületen nincs hamis pontosság (hiányzó adatnál nincs érték), `docs/project/` frissítve.

## 21. A következő fázis előkészítése

- Töltsd le egy UCITS ETF (pl. iShares Core MSCI World) hivatalos holdings-fájlját a kibocsátó oldaláról, a Phase 09 tesztjeihez.
- Olvasd el: [PHASE_09_ETF_ANALYSIS.md](PHASE_09_ETF_ANALYSIS.md).
