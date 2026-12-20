-- =====================================================================
-- RLS- és sémateszt: M02d stock_split_checks (Phase 07, T-07-14)
-- Futtatás: npm run test:db (futó helyi Supabase mellett). Tranzakcióban, a végén rollback.
-- =====================================================================
begin;
create extension if not exists pgtap with schema extensions;

select plan(6);

insert into public.instruments (id, instrument_type, name, country_code)
values ('cccccccc-0000-0000-0000-000000000001', 'stock', 'Split Teszt Inc.', 'US');

select lives_ok(
  $$ insert into public.stock_split_checks (instrument_id, provider_id, fetched_at, data_quality, split_count)
     values ('cccccccc-0000-0000-0000-000000000001', 'alpha_vantage', now(), 'B', 0) $$,
  'a lekérés ténye 0 felosztással is menthető'
);
select throws_ok(
  $$ insert into public.stock_split_checks (instrument_id, provider_id, fetched_at, data_quality, split_count)
     values ('cccccccc-0000-0000-0000-000000000001', 'alpha_vantage', now(), 'B', 1) $$,
  '23505', null,
  'instrumentumonként egy sor (elsődleges kulcs)'
);
select throws_ok(
  $$ update public.stock_split_checks set split_count = -1 $$,
  '23514', null,
  'negatív darabszámot a CHECK elutasít'
);

set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}',
  true
);
select is(
  (select count(*)::int from public.stock_split_checks
   where instrument_id = 'cccccccc-0000-0000-0000-000000000001'),
  1,
  'a bejelentkezett felhasználó olvashatja'
);
select throws_ok(
  $$ insert into public.stock_split_checks (instrument_id, provider_id, fetched_at, data_quality, split_count)
     values ('cccccccc-0000-0000-0000-000000000001', 'fmp', now(), 'B', 0) $$,
  '42501', null,
  'a bejelentkezett felhasználó nem írhat (csak a szerveroldali secret kulcs)'
);

reset role;
set local role anon;
select throws_ok(
  $$ select count(*) from public.stock_split_checks $$,
  '42501', null,
  'névtelen felhasználó nem olvashat'
);

select * from finish();
rollback;
