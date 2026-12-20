-- =====================================================================
-- RLS- és sémateszt: M02 market_data (Phase 06, T-06-02)
-- Futtatás: npm run test:db   (a projekt gyökeréből, futó helyi Supabase mellett)
-- Minden a tranzakción belül történik, a végén rollback: a helyi adatbázis nem változik.
-- =====================================================================
begin;
create extension if not exists pgtap with schema extensions;

select plan(26);

-- ---------------------------------------------------------------------
-- 1–2. RLS minden új táblán
-- ---------------------------------------------------------------------
select is(
  (select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity),
  0,
  'a public séma minden tábláján be van kapcsolva az RLS'
);
select is(
  (select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r' and c.relname in (
     'exchanges', 'data_providers', 'provider_exchange_codes', 'instruments', 'instrument_identifiers',
     'listings', 'provider_symbols', 'stock_details', 'stock_key_stats', 'income_statements',
     'balance_sheets', 'cash_flow_statements', 'market_quotes', 'historical_prices', 'dividends',
     'stock_splits', 'fx_rates', 'data_update_logs', 'provider_quota_usage', 'instrument_views')),
  20,
  'mind a 20 M02-tábla létezik'
);

-- ---------------------------------------------------------------------
-- 3–7. Referenciaadat
-- ---------------------------------------------------------------------
select is((select count(*)::int from public.exchanges), 27, '27 tőzsde van a referenciaadatban');
select is(
  (select array_agg(id order by id) from public.data_providers),
  array['alpha_vantage', 'fmp', 'frankfurter', 'gleif', 'openfigi', 'sec_edgar', 'twelve_data', 'xbrl_filings'],
  'a 8 adatszolgáltató megvan (ADR-0006)'
);
select is(
  (select mic::text from public.provider_exchange_codes where provider_id = 'openfigi' and provider_code = 'HB'),
  'XBUD',
  'OpenFIGI HB → XBUD'
);
select is(
  (select mic::text from public.provider_exchange_codes where provider_id = 'twelve_data' and provider_code = 'XNGS'),
  'XNAS',
  'Twelve Data XNGS (Nasdaq Global Select) → XNAS'
);
select is(
  (select count(*)::int from public.provider_exchange_codes where provider_id = 'twelve_data' and provider_code = mic),
  27,
  'a Twelve Data minden ismert MIC-et önmagára képez'
);

-- ---------------------------------------------------------------------
-- Tesztadat (postgres szerepkörrel, mint a szerveroldali írás)
-- ---------------------------------------------------------------------
insert into auth.users (id, email, aud, role)
values
  ('11111111-1111-1111-1111-111111111111', 'a@rls.test', 'authenticated', 'authenticated'),
  ('22222222-2222-2222-2222-222222222222', 'b@rls.test', 'authenticated', 'authenticated');

insert into public.instruments (id, instrument_type, name, country_code)
values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'stock', 'Teszt Nyrt.', 'HU'),
  ('aaaaaaaa-0000-0000-0000-000000000002', 'etf', 'Teszt ETF', 'IE');

insert into public.listings (id, instrument_id, exchange_mic, symbol, trading_currency, is_primary)
values ('bbbbbbbb-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'XBUD', 'TESZT', 'HUF', true);

insert into public.instrument_views (user_id, instrument_id)
values ('22222222-2222-2222-2222-222222222222', 'aaaaaaaa-0000-0000-0000-000000000001');

insert into public.data_update_logs (provider_id, capability, operation, status)
values ('frankfurter', 'fx', 'getRates', 'success');

-- ---------------------------------------------------------------------
-- 8–14. Integritási szabályok (CHECK, UNIQUE, FK)
-- ---------------------------------------------------------------------
select throws_ok(
  $$ insert into public.listings (instrument_id, exchange_mic, symbol, trading_currency)
     values ('aaaaaaaa-0000-0000-0000-000000000001', 'XBUD', 'TESZT', 'HUF') $$,
  '23505', null,
  'ugyanaz a ticker ugyanazon a tőzsdén nem jegyezhető kétszer'
);
select lives_ok(
  $$ insert into public.listings (instrument_id, exchange_mic, symbol, trading_currency)
     values ('aaaaaaaa-0000-0000-0000-000000000001', 'XETR', 'TESZT', 'EUR') $$,
  'ugyanaz a ticker más tőzsdén külön jegyzés lehet (FR-SRCH-03)'
);
select throws_ok(
  $$ insert into public.listings (instrument_id, exchange_mic, symbol, trading_currency, is_primary)
     values ('aaaaaaaa-0000-0000-0000-000000000001', 'XLON', 'TESZT', 'GBX', true) $$,
  '23505', null,
  'egy instrumentumnak legfeljebb egy elsődleges jegyzése lehet'
);
select throws_ok(
  $$ insert into public.listings (instrument_id, exchange_mic, symbol, trading_currency)
     values ('aaaaaaaa-0000-0000-0000-000000000001', 'XLON', 'TESZT2', 'INR') $$,
  '23503', null,
  'nem támogatott pénznemű jegyzés nem menthető (idegen kulcs)'
);
select throws_ok(
  $$ insert into public.instrument_identifiers (instrument_id, id_type, value)
     values ('aaaaaaaa-0000-0000-0000-000000000001', 'ISIN', 'HU123') $$,
  '23514', null,
  'hibás formátumú ISIN-t a CHECK elutasít'
);
select throws_ok(
  $$ insert into public.fx_rates (base_currency, quote_currency, rate_date, provider_id, rate, fetched_at)
     values ('EUR', 'HUF', '2026-12-18', 'frankfurter', 0, now()) $$,
  '23514', null,
  'nulla devizaárfolyamot a CHECK elutasít'
);
select lives_ok(
  $$ insert into public.historical_prices (listing_id, interval, price_date, close, currency, provider_id, fetched_at)
     values ('bbbbbbbb-0000-0000-0000-000000000001', '1d', '2026-12-18', 123.4567890123456789, 'HUF', 'alpha_vantage', now()) $$,
  'napi záróár menthető'
);

-- 15. numeric pontosság: a szöveges visszaolvasás nem veszít jegyet
select is(
  (select close::text from public.historical_prices where listing_id = 'bbbbbbbb-0000-0000-0000-000000000001'),
  '123.4567890123456789',
  'a numeric oszlop minden tizedesjegyet megőriz (::text olvasás)'
);

-- ---------------------------------------------------------------------
-- Bejelentkezés A felhasználóként
-- ---------------------------------------------------------------------
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}',
  true
);

-- 16–17. Megosztott táblák: olvasható
-- Csak a teszt saját sorait számoljuk: a helyi adatbázisban élő próbából származó instrumentumok is lehetnek.
select is(
  (select count(*)::int from public.instruments
   where id in ('aaaaaaaa-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000002')),
  2,
  'a bejelentkezett felhasználó olvassa az instrumentumokat'
);
select ok((select count(*) from public.data_providers) = 8, 'a bejelentkezett felhasználó olvassa a szolgáltatólistát');

-- 18–20. Megosztott táblák: nem írható
select throws_ok(
  $$ insert into public.instruments (instrument_type, name) values ('stock', 'Hamis') $$,
  '42501', null,
  'a bejelentkezett felhasználó nem szúrhat be instrumentumot'
);
select throws_ok(
  $$ update public.listings set symbol = 'X' $$,
  '42501', null,
  'a bejelentkezett felhasználó nem módosíthat jegyzést'
);
select throws_ok(
  $$ delete from public.data_providers $$,
  '42501', null,
  'a bejelentkezett felhasználó nem törölhet szolgáltatót'
);

-- 21–22. Üzemeltetési táblák: semmilyen hozzáférés
select throws_ok(
  'select 1 from public.data_update_logs',
  '42501', null,
  'a bejelentkezett felhasználó nem olvashatja a frissítési naplót'
);
select throws_ok(
  'select 1 from public.provider_quota_usage',
  '42501', null,
  'a bejelentkezett felhasználó nem olvashatja a kvótahasználatot'
);

-- 23–25. instrument_views: csak a saját sorok
select is_empty(
  'select 1 from public.instrument_views',
  'A nem látja B megtekintési előzményét'
);
select lives_ok(
  $$ insert into public.instrument_views (user_id, instrument_id)
     values ('11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000001') $$,
  'A rögzítheti a saját megtekintését'
);
select throws_ok(
  $$ insert into public.instrument_views (user_id, instrument_id)
     values ('22222222-2222-2222-2222-222222222222', 'aaaaaaaa-0000-0000-0000-000000000002') $$,
  '42501', null,
  'A nem rögzíthet megtekintést B nevében'
);

-- ---------------------------------------------------------------------
-- Bejelentkezés nélkül (anon)
-- ---------------------------------------------------------------------
reset role;
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);

-- 26. anon semmit sem olvashat
select throws_ok(
  'select 1 from public.instruments',
  '42501', null,
  'bejelentkezés nélkül az instruments tábla nem olvasható'
);

reset role;
select * from finish();
rollback;
