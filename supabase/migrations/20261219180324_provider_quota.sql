-- =====================================================================
-- M02b – provider_quota (Phase 06, T-06-03)
-- Tartalom: consume_provider_quota() – atomi kvótafelhasználás szolgáltatónként
--           (napi és percenkénti ablak), csak a szerver (service_role) hívhatja.
-- Terv: docs/05_DATABASE_DESIGN.md 8. fejezet; ADR-0005 (DB-alapú kvóta).
--
-- Működés:
-- * Mindkét ablak (day, minute) számlálóját feltételesen növeli; ha bármelyik túllépné a keretet,
--   egy belső alblokk visszagördíti MINDKÉT növelést, és a függvény false-t ad (nem dob hibát).
-- * Az ON CONFLICT … DO UPDATE sorzárat tesz a számlálósorra, így párhuzamos hívásoknál
--   a keret nem léphető túl (a hívások sorba állnak a soron).
-- * Az ablakok UTC szerint kezdődnek: date_trunc(…, 'UTC') – a munkamenet időzónájától független.
--   (A tervben szereplő date_trunc('day', now() at time zone 'utc') időzóna nélküli értéket ad, amely
--   timestamptz-be írva a munkamenet időzónája szerint értelmeződne → eltolt napkezdet.)
-- * A NULL keret „nincs korlát”, de a felhasználás akkor is számolódik (az állapotkártyához).
-- * A szolgáltató egy napnál régebbi percablak-sorait a függvény menet közben törli.
-- * security invoker (alapértelmezés): a service_role saját jogával fut; security definer nem kell.
-- =====================================================================

create function public.consume_provider_quota(p_provider text, p_cost integer default 1)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  v_day_limit integer;
  v_minute_limit integer;
  v_day_start timestamptz := date_trunc('day', now(), 'UTC');
  v_minute_start timestamptz := date_trunc('minute', now(), 'UTC');
begin
  if p_cost is null or p_cost < 1 then
    raise exception 'consume_provider_quota: p_cost must be a positive integer, got %', p_cost
      using errcode = '22023';
  end if;

  select daily_limit, per_minute_limit
    into v_day_limit, v_minute_limit
    from public.data_providers
   where id = p_provider and is_enabled;

  if not found then
    return false;
  end if;

  begin
    -- Napi ablak: a feltétel nélküli ágon is ellenőrzünk (az első kérés is lehet nagyobb a keretnél).
    if v_day_limit is not null and p_cost > v_day_limit then
      raise exception using errcode = 'P0001', message = 'QUOTA_EXHAUSTED';
    end if;
    insert into public.provider_quota_usage as q (provider_id, window_type, window_start, used)
      values (p_provider, 'day', v_day_start, p_cost)
      on conflict (provider_id, window_type, window_start)
      do update set used = q.used + excluded.used
      where v_day_limit is null or q.used + excluded.used <= v_day_limit;
    if not found then
      raise exception using errcode = 'P0001', message = 'QUOTA_EXHAUSTED';
    end if;

    -- Percenkénti ablak.
    if v_minute_limit is not null and p_cost > v_minute_limit then
      raise exception using errcode = 'P0001', message = 'QUOTA_EXHAUSTED';
    end if;
    insert into public.provider_quota_usage as q (provider_id, window_type, window_start, used)
      values (p_provider, 'minute', v_minute_start, p_cost)
      on conflict (provider_id, window_type, window_start)
      do update set used = q.used + excluded.used
      where v_minute_limit is null or q.used + excluded.used <= v_minute_limit;
    if not found then
      raise exception using errcode = 'P0001', message = 'QUOTA_EXHAUSTED';
    end if;
  exception
    when sqlstate 'P0001' then
      -- Csak a saját QUOTA_EXHAUSTED jelzésünket nyeljük el; minden más hiba továbbmegy.
      if sqlerrm = 'QUOTA_EXHAUSTED' then
        return false;  -- az alblokk visszagördült: egyik számláló sem nőtt
      end if;
      raise;
  end;

  -- Takarítás: a szolgáltató egy napnál régebbi percablakai (a napi sorok megmaradnak).
  delete from public.provider_quota_usage
   where provider_id = p_provider
     and window_type = 'minute'
     and window_start < v_minute_start - interval '1 day';

  return true;
end;
$$;

comment on function public.consume_provider_quota(text, integer) is
  'Atomi kvótafelhasználás: true = a hívás mehet (a számlálók nőttek); false = a keret kimerült, a szolgáltató ismeretlen vagy ki van kapcsolva (nem nőtt semmi).';

revoke all on function public.consume_provider_quota(text, integer) from public, anon, authenticated;
grant execute on function public.consume_provider_quota(text, integer) to service_role;
