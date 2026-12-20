-- =====================================================================
-- M02d – stock_split_checks (Phase 07, T-07-14, ADR-0019)
-- A felosztástörténet lekérésének ténye instrumentumonként. A legtöbb cégnek nincs felosztása, ezért a
-- `stock_splits` sorai alapján nem derülne ki, hogy már lekértük-e → a frissítés minden alkalommal újra kérné
-- (az Alpha Vantage napi kerete 25 kérés). Új migráció, mert a lefuttatott M02 nem szerkeszthető.
-- =====================================================================

create table public.stock_split_checks (
  instrument_id uuid primary key references public.instruments (id) on delete cascade,
  provider_id text not null references public.data_providers (id),
  fetched_at timestamptz not null,
  data_quality public.data_quality not null,
  -- Hány felosztást adott a forrás a lekéréskor (0 = ténylegesen nincs; a hiányzó lekérés: nincs sor).
  split_count integer not null check (split_count >= 0)
);

comment on table public.stock_split_checks is
  'A felosztástörténet utolsó sikeres lekérése; sor nélkül a felosztás ismeretlen (nem „nincs”).';

-- Megosztott piaci tábla, mint a stock_splits: az authenticated csak olvas, írni csak a secret kulccsal lehet.
alter table public.stock_split_checks enable row level security;
revoke all on table public.stock_split_checks from anon, authenticated;
grant select on table public.stock_split_checks to authenticated;
create policy stock_split_checks_read_authenticated on public.stock_split_checks
  for select to authenticated using (true);
