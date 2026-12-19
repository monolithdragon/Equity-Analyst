-- =====================================================================
-- M01 – core_profiles (Phase 04)
-- Tartalom: set_updated_at(), currencies (+ referenciaadat), profiles,
--           handle_new_user() + trigger, Row Level Security, jogosultságok.
-- Terv: docs/05_DATABASE_DESIGN.md 5.1, 6., 7., 8. fejezet.
--
-- Megjegyzések:
-- * A gen_random_uuid() a PostgreSQL 13 óta beépített, ezért a pgcrypto kiterjesztés itt nem kell.
-- * Enumot ez a migráció nem hoz létre: egyik táblája sem használ enumot (a közös enumok az M02-vel jönnek).
-- * A jogosultságokat kifejezetten adjuk meg (revoke + grant), hogy ne függjünk a Supabase
--   alapértelmezett jogosultságaitól. A service_role (szerveroldali secret kulcs) érintetlen marad.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Közös trigger-függvény: updated_at automatikus frissítése
-- ---------------------------------------------------------------------
create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

revoke all on function public.set_updated_at() from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- currencies – pénznemek és piaci alegységek (megosztott referenciaadat)
-- ---------------------------------------------------------------------
create table public.currencies (
  code char(3) primary key,
  name_hu text not null,
  decimals smallint not null,
  symbol text,
  parent_code char(3) references public.currencies (code),
  parent_factor numeric,
  constraint currencies_code_format check (code ~ '^[A-Z]{3}$'),
  constraint currencies_decimals_range check (decimals between 0 and 6),
  constraint currencies_parent_pair check ((parent_code is null) = (parent_factor is null)),
  constraint currencies_parent_factor_positive check (parent_factor > 0),
  constraint currencies_not_own_parent check (parent_code is distinct from code)
);

comment on table public.currencies is 'ISO 4217 pénznemek és piaci alegységek (pl. GBX = 0,01 GBP).';
comment on column public.currencies.decimals is 'Megjelenítési tizedesjegyek (HUF, JPY: 0).';
comment on column public.currencies.parent_factor is 'Váltószám a fő devizára: 1 alegység = parent_factor fő egység.';

alter table public.currencies enable row level security;

revoke all on table public.currencies from anon, authenticated;
grant select on table public.currencies to authenticated;

create policy "currencies_read_authenticated" on public.currencies
  for select to authenticated using (true);
-- Nincs insert/update/delete policy: írni csak a szerveroldali secret kulccsal lehet.

-- Referenciaadat: a migrációban (nem a seed.sql-ben) van, mert élesben is kell
-- (a profiles.base_currency idegen kulcsa erre a táblára mutat).
insert into public.currencies (code, name_hu, decimals, symbol, parent_code, parent_factor) values
  ('HUF', 'Magyar forint',      0, 'Ft',  null, null),
  ('EUR', 'Euró',               2, '€',   null, null),
  ('USD', 'Amerikai dollár',    2, '$',   null, null),
  ('GBP', 'Angol font',         2, '£',   null, null),
  ('CHF', 'Svájci frank',       2, 'CHF', null, null),
  ('JPY', 'Japán jen',          0, '¥',   null, null),
  ('SEK', 'Svéd korona',        2, 'kr',  null, null),
  ('NOK', 'Norvég korona',      2, 'kr',  null, null),
  ('DKK', 'Dán korona',         2, 'kr',  null, null),
  ('PLN', 'Lengyel złoty',      2, 'zł',  null, null),
  ('CZK', 'Cseh korona',        2, 'Kč',  null, null),
  ('CAD', 'Kanadai dollár',     2, 'CA$', null, null),
  ('AUD', 'Ausztrál dollár',    2, 'A$',  null, null),
  ('HKD', 'Hongkongi dollár',   2, 'HK$', null, null),
  ('CNY', 'Kínai jüan',         2, 'CN¥', null, null);

-- Piaci alegység: a londoni tőzsde sok papírt pennyben (GBX) jegyez.
insert into public.currencies (code, name_hu, decimals, symbol, parent_code, parent_factor) values
  ('GBX', 'Penny (az angol font századrésze)', 2, 'p', 'GBP', 0.01);

-- ---------------------------------------------------------------------
-- profiles – felhasználói beállítások (1:1 az auth.users táblával)
-- ---------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  base_currency char(3) not null default 'HUF' references public.currencies (code),
  theme text not null default 'system',
  cost_basis_method text not null default 'average',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_display_name_length check (char_length(display_name) between 1 and 100),
  constraint profiles_theme_values check (theme in ('light', 'dark', 'system')),
  constraint profiles_cost_basis_method_values check (cost_basis_method in ('average', 'fifo'))
);

comment on table public.profiles is 'Felhasználói profil és beállítások; regisztrációkor a handle_new_user() trigger hozza létre.';

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

alter table public.profiles enable row level security;

revoke all on table public.profiles from anon, authenticated;
grant select on table public.profiles to authenticated;
-- Oszlopszintű jog: az id és az időbélyegek nem módosíthatók a felhasználó által.
grant update (display_name, base_currency, theme, cost_basis_method) on table public.profiles to authenticated;

-- A (select auth.uid()) forma lekérdezésenként egyszer fut le, nem soronként (Supabase-ajánlás).
create policy "profiles_select_own" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);

create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);
-- Nincs insert policy (a sort a trigger hozza létre) és nincs delete policy
-- (a profil a felhasználó törlésekor kaszkádolva törlődik).

-- ---------------------------------------------------------------------
-- handle_new_user() – profil létrehozása regisztrációkor
-- ---------------------------------------------------------------------
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id);
  return new;
end;
$$;

-- RPC-n keresztül senki ne hívhassa; a trigger a függvény tulajdonosának jogával fut.
revoke all on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
