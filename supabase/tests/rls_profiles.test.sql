-- =====================================================================
-- RLS-teszt: profiles és currencies (Phase 04, T-04-12)
-- Futtatás: npx supabase test db   (a projekt gyökeréből, futó helyi Supabase mellett)
-- Minden a tranzakción belül történik, a végén rollback: a helyi adatbázis nem változik.
-- =====================================================================
begin;
create extension if not exists pgtap with schema extensions;

select plan(13);

-- Két tesztfelhasználó (A és B). A trigger mindkettőnek létrehozza a profilját.
insert into auth.users (id, email, aud, role)
values
  ('11111111-1111-1111-1111-111111111111', 'a@rls.test', 'authenticated', 'authenticated'),
  ('22222222-2222-2222-2222-222222222222', 'b@rls.test', 'authenticated', 'authenticated');

update public.profiles set display_name = 'B eredeti neve'
where id = '22222222-2222-2222-2222-222222222222';

-- 1–3. Séma és trigger
select is(
  (select count(*)::int from public.profiles
   where id in ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222')),
  2,
  'a handle_new_user() trigger mindkét felhasználónak létrehozta a profilt'
);
select is(
  (select base_currency::text from public.profiles where id = '11111111-1111-1111-1111-111111111111'),
  'HUF',
  'az alapdeviza alapértelmezése HUF'
);
select ok(
  (select bool_and(relrowsecurity) from pg_class
   where oid in ('public.profiles'::regclass, 'public.currencies'::regclass)),
  'az RLS be van kapcsolva a profiles és a currencies táblán'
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

-- 4–5. Olvasás
select results_eq(
  'select id from public.profiles',
  $$ values ('11111111-1111-1111-1111-111111111111'::uuid) $$,
  'A csak a saját profilját látja'
);
select is_empty(
  $$ select 1 from public.profiles where id = '22222222-2222-2222-2222-222222222222' $$,
  'A nem látja B profilját'
);

-- 6. A módosíthatja a saját profilját
update public.profiles set display_name = 'A új neve', theme = 'dark'
where id = '11111111-1111-1111-1111-111111111111';
select is(
  (select display_name from public.profiles where id = '11111111-1111-1111-1111-111111111111'),
  'A új neve',
  'A módosíthatja a saját profilját'
);

-- 7. A nem módosíthatja B profilját (0 sort érint; az ellenőrzés lent, jogosult szerepkörrel)
update public.profiles set display_name = 'Feltörve'
where id = '22222222-2222-2222-2222-222222222222';

-- 8. Az id oszlop nem írható (oszlopszintű jog)
select throws_ok(
  $$ update public.profiles set id = '33333333-3333-3333-3333-333333333333'
     where id = '11111111-1111-1111-1111-111111111111' $$,
  '42501',
  null,
  'A nem írhatja át a profil azonosítóját'
);

-- 9. Profilt nem lehet közvetlenül beszúrni
select throws_ok(
  $$ insert into public.profiles (id) values ('11111111-1111-1111-1111-111111111111') $$,
  '42501',
  null,
  'A nem szúrhat be profilt (csak a trigger hozhatja létre)'
);

-- 10. Érvénytelen érték: CHECK-megszorítás
select throws_ok(
  $$ update public.profiles set theme = 'purple' where id = '11111111-1111-1111-1111-111111111111' $$,
  '23514',
  null,
  'érvénytelen témaértéket a CHECK-megszorítás elutasít'
);

-- 11–12. Pénznemek: olvasható, de nem írható
select ok(
  (select count(*) from public.currencies) >= 16,
  'a bejelentkezett felhasználó olvashatja a pénznemeket'
);
select throws_ok(
  $$ insert into public.currencies (code, name_hu, decimals) values ('XXX', 'Teszt', 2) $$,
  '42501',
  null,
  'a bejelentkezett felhasználó nem írhat a currencies táblába'
);

-- ---------------------------------------------------------------------
-- Bejelentkezés nélkül (anon)
-- ---------------------------------------------------------------------
reset role;
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);

-- 13. anon semmit sem olvashat
select throws_ok(
  'select 1 from public.profiles',
  '42501',
  null,
  'bejelentkezés nélkül a profiles tábla nem olvasható'
);

-- ---------------------------------------------------------------------
-- Ellenőrzés jogosult (postgres) szerepkörrel
-- ---------------------------------------------------------------------
reset role;

-- 14. B profilja változatlan (a 7. lépés update-je hatástalan volt)
select is(
  (select display_name from public.profiles where id = '22222222-2222-2222-2222-222222222222'),
  'B eredeti neve',
  'A nem módosíthatta B profilját'
);

select * from finish();
rollback;
