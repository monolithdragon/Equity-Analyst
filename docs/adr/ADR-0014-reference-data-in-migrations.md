# ADR-0014: A referenciaadat a migrációkban van, a `seed.sql` csak helyi tesztadatot tartalmaz

- **Státusz:** Elfogadva
- **Dátum:** 2026-12-19
- **Döntéshozó:** fejlesztő (Phase 04, T-04-08)
- **Kapcsolódó:** [05_DATABASE_DESIGN.md](../05_DATABASE_DESIGN.md) 9. fejezet · [PHASE_04_CORE_ARCHITECTURE.md](../phases/PHASE_04_CORE_ARCHITECTURE.md) 18. fejezet · `.claude/rules/40-database.md`

## Kontextus

Az eredeti terv szerint a `supabase/seed.sql` tölti be a pénznemeket, a tőzsdéket és az adatszolgáltatókat.
A Supabase CLI viszont a seedet **csak helyben** futtatja (`supabase start`, `supabase db reset`); az éles adatbázisra
a `supabase db push` csak a migrációkat viszi fel. A `profiles.base_currency` idegen kulccsal a `currencies` táblára mutat
(alapértéke `'HUF'`), ezért pénznemek nélkül élesben már a felhasználó létrehozása (a `handle_new_user()` trigger) is elbukna.

## Döntés

Az alkalmazás működéséhez szükséges referenciaadat (pénznemek; az M02-től a tőzsdék, a szolgáltatói tőzsdekódok és az
adatszolgáltatók) **a migrációs fájlban**, `insert` utasításokkal kerül az adatbázisba. A `seed.sql` csak helyi fejlesztési
tesztadatot tartalmazhat.

## Megfontolt alternatívák

| Alternatíva | Előny | Hátrány | Miért nem? |
|---|---|---|---|
| Referenciaadat a `seed.sql`-ben (eredeti terv) | Egy helyen az összes kezdőadat | Élesben nem fut le | Az éles adatbázis hiányos lenne, a regisztráció elbukna |
| Seed kézi futtatása élesben (`psql -f seed.sql`) | Nincs adat a migrációban | Kézi, elfelejthető lépés; nincs verziókövetés az éles állapotról | Hibalehetőség, nem ismételhető |
| Idegen kulcs nélküli `base_currency` | Nincs függés | Érvénytelen pénznemkód kerülhet az adatbázisba | Adatintegritás sérül |

## Következmények

- Pozitív: a helyi és az éles adatbázis ugyanabból a migrációsorozatból épül fel; az idegen kulcsok mindig teljesülnek.
- Negatív / kockázat: új pénznem vagy tőzsde felvétele új migrációt igényel (a lefuttatott migráció nem szerkeszthető).
- Teendő: az M02 (Phase 06) a tőzsdéket, a `provider_exchange_codes` és a `data_providers` sorait is migrációban hozza létre.

## Felülvizsgálat

Ha a referenciaadat gyakran változik (pl. a szolgáltatók napi limitjei), érdemes lehet külön adminfelületet vagy
szinkronizáló feladatot bevezetni – legkorábban a Phase 13-ban.
