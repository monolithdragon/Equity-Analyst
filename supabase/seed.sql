-- =====================================================================
-- Helyi fejlesztési seed (csak `npx supabase db reset` / első `supabase start` futtatja).
--
-- Élesben NEM fut le, ezért ide csak helyi tesztadat kerülhet.
-- Az alkalmazás működéséhez szükséges referenciaadat (pl. pénznemek) a migrációkban van:
-- supabase/migrations/20261219144959_core_profiles.sql
--
-- Phase 04: nincs helyi tesztadat. A tőzsdék és adatszolgáltatók referenciaadata az M02 migrációval jön (Phase 06).
-- =====================================================================
select 1;
