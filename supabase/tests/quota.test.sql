-- =====================================================================
-- Kvótateszt: consume_provider_quota() (Phase 06, T-06-03)
-- Futtatás: npm run test:db   (a projekt gyökeréből, futó helyi Supabase mellett)
-- Egy tranzakción belül a now() állandó, ezért a perc- és napablak determinisztikus.
-- A végén rollback: a helyi adatbázis nem változik.
-- =====================================================================
begin;
create extension if not exists pgtap with schema extensions;

select plan(24);

-- Tesztszolgáltatók: percenkénti keret (2), napi keret (3), korlát nélküli, kikapcsolt.
insert into public.data_providers
  (id, name, capabilities, website, requires_api_key, daily_limit, per_minute_limit, default_quality, priority, is_enabled)
values
  ('test_minute', 'Teszt – percenkénti keret', array['quote'], 'https://example.test', false, 100, 2, 'B', 900, true),
  ('test_day', 'Teszt – napi keret', array['quote'], 'https://example.test', false, 3, null, 'B', 901, true),
  ('test_unlimited', 'Teszt – korlát nélkül', array['fx'], 'https://example.test', false, null, null, 'A', 902, true),
  ('test_disabled', 'Teszt – kikapcsolva', array['fx'], 'https://example.test', false, 10, 10, 'A', 903, false);

-- ---------------------------------------------------------------------
-- 1–6. Percenkénti keret: a limitig enged, utána elutasít, és az elutasítás nem növel
-- ---------------------------------------------------------------------
select ok(public.consume_provider_quota('test_minute'), 'percablak: 1. hívás engedélyezett');
select ok(public.consume_provider_quota('test_minute'), 'percablak: 2. hívás engedélyezett (= limit)');
select ok(not public.consume_provider_quota('test_minute'), 'percablak: 3. hívás elutasítva (limit felett)');
select is(
  (select used from public.provider_quota_usage where provider_id = 'test_minute' and window_type = 'minute'),
  2, 'percablak: a számláló a limiten áll, az elutasított hívás nem növelte'
);
select is(
  (select used from public.provider_quota_usage where provider_id = 'test_minute' and window_type = 'day'),
  2, 'percablak elutasításakor a napi számláló is visszagördült (atomi)'
);
select ok(not public.consume_provider_quota('test_minute', 5), 'percablak: a limitnél nagyobb költség elutasítva');

-- ---------------------------------------------------------------------
-- 7–12. Napi keret és költség
-- ---------------------------------------------------------------------
select ok(public.consume_provider_quota('test_day', 2), 'napi keret: 2 egységnyi költség engedélyezett');
select ok(not public.consume_provider_quota('test_day', 2), 'napi keret: 2 + 2 > 3 → elutasítva');
select ok(public.consume_provider_quota('test_day'), 'napi keret: a maradék 1 egység még elfér');
select ok(not public.consume_provider_quota('test_day'), 'napi keret: kimerült');
select is(
  (select used from public.provider_quota_usage where provider_id = 'test_day' and window_type = 'day'),
  3, 'napi keret: a számláló pontosan a limiten áll'
);
select ok(not public.consume_provider_quota('test_day', 4),
  'napi keret: az első kérés is elutasítható, ha a költsége nagyobb a teljes keretnél');

-- ---------------------------------------------------------------------
-- 13–14. Korlát nélküli szolgáltató: mindig enged, de számol
-- ---------------------------------------------------------------------
select ok(
  (select bool_and(public.consume_provider_quota('test_unlimited')) from generate_series(1, 50)),
  'korlát nélküli szolgáltató: 50 hívás mind engedélyezett'
);
select is(
  (select used from public.provider_quota_usage where provider_id = 'test_unlimited' and window_type = 'day'),
  50, 'korlát nélküli szolgáltató: a felhasználás számolódik'
);

-- ---------------------------------------------------------------------
-- 15–17. Ismeretlen, kikapcsolt szolgáltató, érvénytelen költség
-- ---------------------------------------------------------------------
select ok(not public.consume_provider_quota('no_such_provider'), 'ismeretlen szolgáltató → false');
select ok(
  not public.consume_provider_quota('test_disabled')
  and not exists (select 1 from public.provider_quota_usage where provider_id = 'test_disabled'),
  'kikapcsolt szolgáltató → false, és nem jön létre számlálósor'
);
select throws_ok(
  $$ select public.consume_provider_quota('test_unlimited', 0) $$,
  '22023', null,
  'a nem pozitív költség hibát dob'
);

-- ---------------------------------------------------------------------
-- 18–19. Ablakok: UTC szerinti kezdet, a munkamenet időzónájától függetlenül
-- ---------------------------------------------------------------------
set local timezone = 'Europe/Budapest';
select ok(public.consume_provider_quota('test_unlimited'), 'budapesti időzónájú munkamenetben is működik');
select is(
  (select count(*)::int from public.provider_quota_usage
    where provider_id = 'test_unlimited' and window_type = 'day'
      and window_start = date_trunc('day', now(), 'UTC')),
  1, 'a napi ablak UTC éjféltől indul (nem jön létre eltolt második napi sor)'
);
reset timezone;

-- ---------------------------------------------------------------------
-- 20. Régi percablakok takarítása
-- ---------------------------------------------------------------------
insert into public.provider_quota_usage (provider_id, window_type, window_start, used)
values ('test_unlimited', 'minute', date_trunc('minute', now(), 'UTC') - interval '2 days', 7);
do $$ begin perform public.consume_provider_quota('test_unlimited'); end $$;
select is_empty(
  $$ select 1 from public.provider_quota_usage
     where provider_id = 'test_unlimited' and window_type = 'minute'
       and window_start < date_trunc('minute', now(), 'UTC') - interval '1 day' $$,
  'az egy napnál régebbi percablak-sorok törlődnek'
);

-- ---------------------------------------------------------------------
-- 21–24. Jogosultság: csak a service_role hívhatja
-- ---------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
select throws_ok(
  $$ select public.consume_provider_quota('test_unlimited') $$,
  '42501', null,
  'bejelentkezett felhasználó nem hívhatja a kvótafüggvényt'
);
reset role;

set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select throws_ok(
  $$ select public.consume_provider_quota('test_unlimited') $$,
  '42501', null,
  'bejelentkezés nélkül sem hívható'
);
reset role;

set local role service_role;
select ok(public.consume_provider_quota('test_unlimited'), 'a service_role (szerveroldali secret kulcs) hívhatja');
reset role;

select ok(
  not has_function_privilege('public', 'public.consume_provider_quota(text, integer)', 'execute'),
  'a PUBLIC pszeudoszerepkörnek nincs végrehajtási joga'
);

select * from finish();
rollback;
