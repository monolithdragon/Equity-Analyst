---
paths:
  - 'supabase/**'
  - 'src/infrastructure/db/**'
---

# Adatbázis-szabályok

- Sémamódosítás csak új, időbélyeges migrációs fájllal (`supabase/migrations/`); a már lefuttatott migráció nem szerkeszthető.
- Pénzügyi érték oszloptípusa `numeric` – `real`/`double precision` tilos.
- PostgREST a `numeric` értéket JSON-számként adja vissza (pontosságvesztés): a repository a pénzügyi oszlopokat `::text` castolással kérje le, és `Decimal`-lá alakítsa.
- Minden táblán kötelező a Row Level Security (`alter table ... enable row level security`).
- Felhasználói tábla: `user_id = (select auth.uid())` alapú policy minden műveletre.
- Megosztott piaci/referenciatábla: `authenticated` szerepkörnek csak `select`; írás csak szerveroldalon, secret kulccsal.
- Éles adatbázison migráció (`supabase db push`) csak a felhasználó kifejezett jóváhagyásával.
- A hiányzó érték `NULL`, nem 0.
