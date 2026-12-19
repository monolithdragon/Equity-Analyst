# ADR-0004: Decimal.js, `numeric` oszlopok, szöveges szerializáció

- **Státusz:** Elfogadva
- **Dátum:** 2026-12-19
- **Kapcsolódó:** NFR-01, [06_FINANCIAL_FORMULAS.md](../06_FINANCIAL_FORMULAS.md), [05_DATABASE_DESIGN.md](../05_DATABASE_DESIGN.md)

## Kontextus

A JavaScript `number` típusa bináris lebegőpontos szám (`0.1 + 0.2 = 0.30000000000000004`). Pénzügyi számításnál ez halmozódó hibát okoz.
A PostgREST (Supabase API) a `numeric` oszlopot JSON-számként adja vissza, így a pontosság a kliensben elveszhet.

## Döntés

1. A domainben minden pénzügyi érték **`Decimal`** (Decimal.js 10.6.0), 34 értékes jegy pontossággal; köztes kerekítés nincs.
2. Az adatbázisban a pénzügyi oszlopok típusa **`numeric`**.
3. A repository-k a `numeric` oszlopokat **`::text` castolással** kérik le, és `Decimal`-lá alakítják.
4. Rétegek között (szerver ↔ kliens, Server Action, Route Handler) a decimálisok **szövegként** utaznak; a fogadó oldalon Zod-séma (`decimalString`) alakítja vissza.
5. Az arányok **törtként** (0.25), a százalékos megjelenítés csak a formázóban történik.

## Megfontolt alternatívák

| Alternatíva | Miért nem? |
|---|---|
| `number` + kerekítés | Rejtett pontosságvesztés; a felhasználó kifejezetten tiltja |
| Egész számú „centek” (`bigint`) | Árfolyamok, arányok, devizák és részvényszámok esetén kényelmetlen; nem minden érték pénz |
| `big.js` / `bignumber.js` | A Decimal.js a `pow` és `ln` függvényeket is pontosan tudja (CAGR, XIRR), ezért az a legjobb választás |

## Következmények

- Kicsit hosszabb kód (`a.plus(b)` az `a + b` helyett), cserébe pontos és tesztelhető eredmény.
- A grafikonoknak `number` kell: az átalakítás csak a megjelenítés utolsó lépésében, a formázó segédfüggvénnyel történik.

## Felülvizsgálat

Nincs tervezett felülvizsgálat.
