---
paths:
  - "src/domain/**/*.ts"
---

# Pénzügyi domain szabályok

- Pénzügyi érték csak `Decimal` (Decimal.js) típussal számolható; natív `number` aritmetika tilos (kivétel: darabszám, index, idő).
- Az arányok belső ábrázolása tört (0.25 = 25%). Százalékká alakítás csak a megjelenítésnél.
- Minden képlet `CalcResult<T>`-t ad vissza: sikeres eredmény (érték + mértékegység + bemenetek) vagy érvénytelen eredmény okkal (`MISSING_INPUT`, `ZERO_DENOMINATOR`, `NEGATIVE_BASE`, `DISCOUNT_RATE_NOT_ABOVE_GROWTH` stb.).
- Negatív vagy nulla nevező esetén nincs félrevezető eredmény; negatív EPS mellett nincs „normál” P/E.
- Pénzösszeg csak azonos pénznemben adható össze; eltérő pénznem → `CURRENCY_MISMATCH`, explicit devizaátváltás kell.
- A képlet metaadata (név, leírás, mértékegység, érvényesség) a képletregiszterben (`src/domain/formulas/registry.ts`) szerepel, és egyezik a `docs/06_FINANCIAL_FORMULAS.md` ID-jával (S-xx, E-xx, P-xx).
- Minden képlethez unit teszt tartozik: normál, nulla, negatív, hiányzó, hibás, szélsőséges és kerekítési eset; az előre kiszámolt értékek a `docs/06_FINANCIAL_FORMULAS.md`-ből származnak.
- A domain réteg nem importálhat Reactet, Next.js-t, Supabase-t, `fetch`-et vagy `process.env`-et.
