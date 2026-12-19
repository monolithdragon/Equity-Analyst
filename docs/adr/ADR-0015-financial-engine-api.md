# ADR-0015: A pénzügyi motor API-ja: `Money`-bemenetek, zárt képletazonosítók, központi figyelmeztetéslista

- **Státusz:** Elfogadva
- **Dátum:** 2026-12-19
- **Döntéshozó:** fejlesztő (Phase 05, T-05-02 … T-05-11)
- **Kapcsolódó:** [06_FINANCIAL_FORMULAS.md](../06_FINANCIAL_FORMULAS.md) 0. fejezet · [PHASE_05_FINANCIAL_CALCULATIONS.md](../phases/PHASE_05_FINANCIAL_CALCULATIONS.md) 18. fejezet · [ADR-0004](ADR-0004-decimal-arithmetic-for-money.md) · `.claude/rules/30-financial-domain.md`

## Kontextus

A Phase 05-ben 106 képlet készült el a `src/domain`-ben. A képletgyűjtemény 0. fejezete előírja, hogy pénzösszegek
csak azonos pénznemben kombinálhatók (`CURRENCY_MISMATCH`). Előírja azt is, hogy minden képlet `CalcResult`-ot adjon,
és hogy a hiányzó adat soha ne legyen 0. A fázisdokumentum kódmintája (`growthRate`) még pénznem nélküli `Dec`
számokkal dolgozott. Ezért el kellett dönteni, hogyan kapják meg a képletek a pénznemet, hogyan azonosítjuk a képleteket,
és hol él a figyelmeztetések szövege.

## Döntés

1. **Pénzösszeg-bemenet `Money` típussal.** Minden pénzösszeg-jellegű bemenet `Money | null` (összeg + pénznem).
   A képlet maga ellenőrzi a pénznemek egyezését (`CURRENCY_MISMATCH`), átváltani nem próbál – az a hívó dolga (P-14).
   Pénzösszeg-eredménynél az érték is `Money`, az arányoké és szorzóké `Dec`. Arány-, ráta- és darabszám-bemenet `Dec | null`.
2. **A DCF-motor `Dec` számokkal és egyetlen `currency` mezővel dolgozik.** Egy DCF-modell minden összege egy
   pénznemű, ezért a feltételezéskészlet egy pénznemet hordoz. A módszer (`fcff` / `fcfe` / `simplified_fcf`)
   diszkriminált unió: FCFE-nél a nettóadósság-híd mezői nem is léteznek.
3. **Zárt képletazonosító.** A `FormulaId` a `formulas/formula-id.ts` 106 elemű listájából származó szöveges unió;
   a `CalcResult.formulaId` is ezt használja, így elírt azonosító fordítási hiba. A regiszter (`registry.ts`) teszttel
   ellenőrzi, hogy mind a 106 bejegyzés létező modulra és exportált függvényre mutat.
4. **Központi figyelmeztetéslista.** Minden figyelmeztetés kódja és magyar szövege a `formulas/warnings.ts`-ben van;
   a képletek csak a `warning(kód)` segédet hívják.
5. **„A közölt érték az elsődleges.”** Az S-02, S-04, S-06, S-16, S-17, S-22 opcionális `reported` paramétert kap:
   ha a forrás közli a tételt, az az eredmény. A részekből számolt érték ilyenkor csak ellenőrzés, és 0,5%-nál nagyobb
   eltérésnél `REPORTED_VALUE_DIFFERS` figyelmeztetést ad.

## Megfontolt alternatívák

| Alternatíva | Előny | Hátrány | Miért nem? |
|---|---|---|---|
| Csak `Dec` bemenetek (a fázisdokumentum mintája) | Rövidebb hívás és teszt | A pénznem-ellenőrzés a hívóra hárul, könnyű elfelejteni | Sérülne a 0/6. szabály: eltérő pénznemű összegek csendben összeadódnának |
| `Money` a DCF minden mezőjén | Egységes a többi képlettel | Sok ismétlődő pénznem, plusz ellenőrzés minden mezőre | Egy modell egy pénznemű; egy mező elég és egyértelmű |
| `FormulaId = string` (Phase 04 állapot) | Nincs függés a `formulas` mappától | Elírt azonosító csak futáskor derül ki | A regiszter és az AI-pillanatkép az azonosítóra épít |
| Figyelmeztetésszövegek a képletek mellett | Közel a használat helyéhez | Szétszórt, nehezen fordítható / ellenőrizhető | A fázisdokumentum 15. fejezete egy listát ír elő |

## Következmények

- Pozitív: a pénznemhiba nem maradhat rejtve; a regiszter és a kód nem csúszhat el egymástól (teszt őrzi);
  a felület és az AI egy helyről olvassa a neveket és a figyelmeztetéseket.
- Negatív / kockázat: a hívóknak (Phase 07, 11) `Money`-t kell előállítaniuk a `DataPoint` értékéből és pénzneméből;
  a `shared/calc-result.ts` típusszinten a `formulas/formula-id.ts`-től függ (csak `import type`, körkörös futásidejű függés nincs).
- Teendő: a Phase 07 use case-ei a `DataPoint` → `Money` átalakítást egy közös segéddel végezzék; a devizaátváltás (P-14)
  a képlethívás előtt történjen, és a figyelmeztetése kerüljön az eredmény mellé.

## Felülvizsgálat

Ha egy képletnek vegyes pénznemű bemenetet kellene kezelnie (pl. osztalék más pénznemben, mint az ár), vagy ha a
képletek száma a regiszter kézi karbantartását túl nehézzé teszi.
