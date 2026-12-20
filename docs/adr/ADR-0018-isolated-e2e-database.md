# ADR-0018: Az E2E-tesztek külön, helyi Supabase-példányon futnak

- **Státusz:** Elfogadva
- **Dátum:** 2026-12-20
- **Döntéshozó:** felhasználó („Külön teszt-adatbázis”) és fejlesztő (T-06-19)
- **Kapcsolódó:** [ADR-0014](ADR-0014-reference-data-in-migrations.md) · [10_TESTING_STRATEGY.md](../10_TESTING_STRATEGY.md) 3.4 · [ADR-0010](ADR-0010-instrument-listing-identity-model.md)

## Kontextus

A piaci adatok (instrumentum, jegyzés, ár, kimutatás) közösek, és a tőzsde + ticker azonosítja őket. Az E2E eddig a
fejlesztői adatbázisba írt. A fixture-teszt (`e2e/fixture-search.spec.ts`) emiatt a futás előtt és után törölte a Xetra SAP-ot,
és ezzel az élő próbán betöltött valódi SAP-ot is a kimutatásaival együtt. Ha nem törölt volna, a hozzáadás „Már hozzáadott”
lett volna, és a teszt elbukik. A Phase 11-től a törlés kaszkádja a portfólió saját adataira is kiterjedhetne.

## Döntés

1. **Második helyi Supabase-példány** csak az E2E-hez (`scripts/e2e-db.mjs`). A git-ignorált `.e2e-db/` mappába a fő
   `supabase/config.jsonc`-ből generálódik: projektnév `Equity_Analyst_E2E`, a portok 553xx helyett 554xx (API 55421,
   adatbázis 55422), a migrációk és a seed másolata. Csak az adatbázis, az auth, a REST és az API-átjáró indul el (kb. 300 MB).
2. **Minden futás tiszta állapotból:** az `npm run test:e2e` előbb indít, majd `db reset`-tel visszaállítja a teszt-példányt.
   Így mindig a legfrissebb migrációk futnak, és nincs tesztadat. A szkript csak a generált, `_E2E` nevű, 55421-es API-portú
   példányon fut.
3. **A Playwright saját dev szervere** (3100-as port, fixture mód) a teszt-példányhoz kapcsolódik (`.e2e-db/env.json` →
   környezeti változók, a `.env.local` előtt). A már futó szervert nem használja újra.
4. **Védőkorlát:** a tesztadat törlése (`deleteInstrumentByListing`) és az adatot író fixture-teszt csak akkor fut, ha a cím a
   teszt-példányé (`E2E_ISOLATED_SUPABASE_URL`). Külső szervernél (`E2E_BASE_URL`, fejlesztői adatbázis) kimarad.

## Megfontolt alternatívák

| Alternatíva | Előny | Hátrány | Miért nem? |
|---|---|---|---|
| Védőkorlát ugyanabban az adatbázisban | Nincs új konténer | Élő SAP mellett a hozzáadás-folyamat nem tesztelhető | A felhasználó a teljes elszigetelést választotta |
| Mentés és visszaállítás a teszt körül | Egy adatbázis | Kaszkád: a kapcsolódó saját adatok is mozognak | Adatvesztési kockázat |
| Külön séma ugyanabban a Postgresben | Egy példány | A teljes séma duplikálása, PostgREST-profilok | Túl bonyolult |

## Következmények

- Pozitív: az E2E soha nem ér a fejlesztői adatbázishoz; a teljes `npm run test:e2e` bármikor futtatható; determinisztikus kezdőállapot.
- Negatív: kb. 300 MB memória, amíg fut; az első indulás kb. 1 perc, utána a visszaállítás kb. 10–25 s.
  Leállítás: `npm run e2e:db:stop`.
- A `test:int` és a `test:db` továbbra is a fejlesztői példányon fut: csak a saját, egyedi azonosítójú soraikat írják és törlik.
