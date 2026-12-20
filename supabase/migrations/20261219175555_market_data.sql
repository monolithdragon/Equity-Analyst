-- =====================================================================
-- M02 – market_data (Phase 06, T-06-02)
-- Tartalom: közös enumok; referenciaadat-táblák (exchanges, data_providers,
--           provider_exchange_codes) + referenciaadat; instrumentumok és jegyzések;
--           részvényadatok; pénzügyi kimutatások; árfolyamok, osztalékok, splitek,
--           devizaárfolyamok; üzemeltetési táblák; instrument_views; RLS + jogosultságok.
-- Terv: docs/05_DATABASE_DESIGN.md 4., 5., 6., 7. fejezet; ADR-0006, ADR-0010, ADR-0014.
--
-- Megjegyzések:
-- * A referenciaadat (tőzsdék, szolgáltatók, tőzsdekód-megfeleltetés) ADR-0014 szerint itt van,
--   nem a seed.sql-ben. A tőzsdekódok a T-06-01 próbaválaszaiban ténylegesen látott kódok.
-- * A consume_provider_quota() függvény a következő migrációban jön (T-06-03, külön teszttel).
-- * Megosztott piaci tábla: az authenticated szerepkör csak olvas; írni csak a szerveroldali
--   secret kulccsal (service_role) lehet. Az üzemeltetési táblákhoz az authenticated nem fér hozzá.
-- * Minden pénzügyi érték numeric; a hiányzó érték NULL (soha nem 0).
-- =====================================================================

-- ---------------------------------------------------------------------
-- Enumok (05_DATABASE_DESIGN.md 4. fejezet; az ETF-, AI- és portfólió-enumok a saját migrációjukkal jönnek)
-- ---------------------------------------------------------------------
create type public.instrument_type as enum ('stock', 'etf');
create type public.data_quality as enum ('A', 'B', 'C', 'D');
create type public.data_delay as enum ('realtime', 'delayed', 'end_of_day', 'periodic');
create type public.period_type as enum ('FY', 'H', 'Q', 'TTM');
create type public.accounting_standard as enum ('US_GAAP', 'IFRS', 'OTHER', 'UNKNOWN');
create type public.price_interval as enum ('1d', '1wk', '1mo');
create type public.update_status as enum (
  'success', 'partial', 'not_found', 'rate_limited', 'quota_exhausted', 'failed', 'skipped_fresh'
);

comment on type public.data_quality is 'A: hivatalos bejelentés · B: aggregátor API · C: kibocsátói fájl · D: kézi bevitel.';

-- ---------------------------------------------------------------------
-- exchanges – tőzsdék ISO 10383 MIC-kóddal (megosztott referenciaadat)
-- ---------------------------------------------------------------------
create table public.exchanges (
  mic char(4) primary key,
  operating_mic char(4),
  name text not null,
  country_code char(2) not null,
  city text,
  timezone text not null,
  is_active boolean not null default true,
  constraint exchanges_mic_format check (mic ~ '^[A-Z0-9]{4}$'),
  constraint exchanges_operating_mic_format check (operating_mic ~ '^[A-Z0-9]{4}$'),
  constraint exchanges_country_format check (country_code ~ '^[A-Z]{2}$')
);

comment on table public.exchanges is 'Tőzsdék (ISO 10383 MIC). A belső modell mindig a MIC-et használja.';
comment on column public.exchanges.operating_mic is 'Üzemeltetői MIC; csak ott kitöltve, ahol biztosan ismert (különben NULL).';

-- ---------------------------------------------------------------------
-- data_providers – adatszolgáltatók (megosztott referenciaadat)
-- ---------------------------------------------------------------------
create table public.data_providers (
  id text primary key,
  name text not null,
  capabilities text[] not null,
  website text not null,
  terms_url text,
  requires_api_key boolean not null,
  daily_limit integer,
  per_minute_limit integer,
  default_quality public.data_quality not null,
  priority integer not null,
  is_enabled boolean not null default true,
  notes_hu text,
  constraint data_providers_id_format check (id ~ '^[a-z][a-z0-9_]*$'),
  constraint data_providers_capabilities_known check (
    capabilities <@ array['search', 'identify', 'quote', 'price_history', 'statements', 'dividends', 'splits', 'etf_profile', 'fx']::text[]
    and cardinality(capabilities) > 0
  ),
  constraint data_providers_daily_limit_positive check (daily_limit > 0),
  constraint data_providers_per_minute_limit_positive check (per_minute_limit > 0)
);

comment on table public.data_providers is 'Adatszolgáltatók. A képességenkénti fallback-lánc sorrendje a kódban van (ADR-0006); a priority csak a megjelenítési sorrend.';
comment on column public.data_providers.daily_limit is 'Napi kéréskeret (NULL = nincs napi keret). A consume_provider_quota() használja.';
comment on column public.data_providers.per_minute_limit is 'Percenkénti keret (NULL = nincs); ahol a szolgáltató nem ad számot, saját, óvatos korlát.';

-- ---------------------------------------------------------------------
-- provider_exchange_codes – szolgáltatói tőzsdekód → MIC
-- ---------------------------------------------------------------------
create table public.provider_exchange_codes (
  provider_id text not null references public.data_providers (id),
  provider_code text not null,
  mic char(4) not null references public.exchanges (mic),
  primary key (provider_id, provider_code),
  constraint provider_exchange_codes_code_not_blank check (char_length(btrim(provider_code)) > 0)
);

create index provider_exchange_codes_mic_idx on public.provider_exchange_codes (mic);

comment on table public.provider_exchange_codes is 'Minden szolgáltató más tőzsdekódot használ (pl. OpenFIGI GY, Alpha Vantage DEX) – itt képezzük le MIC-re.';

-- ---------------------------------------------------------------------
-- instruments – a gazdasági értékpapír (ADR-0010)
-- ---------------------------------------------------------------------
create table public.instruments (
  id uuid primary key default gen_random_uuid(),
  instrument_type public.instrument_type not null,
  name text not null,
  country_code char(2),
  sector text,
  industry text,
  description text,
  website text,
  provider_id text references public.data_providers (id),
  fetched_at timestamptz,
  data_quality public.data_quality,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint instruments_name_not_blank check (char_length(btrim(name)) > 0),
  constraint instruments_country_format check (country_code ~ '^[A-Z]{2}$')
);

create trigger instruments_set_updated_at
  before update on public.instruments
  for each row execute function public.set_updated_at();

comment on table public.instruments is 'Gazdasági értékpapír (részvény vagy ETF-osztály); a jegyzései a listings táblában vannak.';

-- ---------------------------------------------------------------------
-- instrument_identifiers – ISIN, CIK, LEI, FIGI
-- ---------------------------------------------------------------------
create table public.instrument_identifiers (
  instrument_id uuid not null references public.instruments (id) on delete cascade,
  id_type text not null,
  value text not null,
  primary key (id_type, value),
  constraint instrument_identifiers_type_values check (
    id_type in ('ISIN', 'CIK', 'LEI', 'FIGI_SHARE_CLASS', 'FIGI_COMPOSITE')
  ),
  constraint instrument_identifiers_value_format check (
    (id_type = 'ISIN' and value ~ '^[A-Z]{2}[A-Z0-9]{9}[0-9]$')
    or (id_type = 'CIK' and value ~ '^[0-9]{10}$')
    or (id_type = 'LEI' and value ~ '^[A-Z0-9]{20}$')
    or (id_type in ('FIGI_SHARE_CLASS', 'FIGI_COMPOSITE') and value ~ '^BBG[A-Z0-9]{9}$')
  )
);

create index instrument_identifiers_instrument_idx on public.instrument_identifiers (instrument_id);

comment on column public.instrument_identifiers.value is 'CIK: 10 jegyű, nullákkal kitöltve (a SEC URL-formája).';

-- ---------------------------------------------------------------------
-- listings – egy instrumentum egy tőzsdei jegyzése (a pénznem ide tartozik!)
-- ---------------------------------------------------------------------
create table public.listings (
  id uuid primary key default gen_random_uuid(),
  instrument_id uuid not null references public.instruments (id) on delete cascade,
  exchange_mic char(4) not null references public.exchanges (mic),
  symbol text not null,
  trading_currency char(3) not null references public.currencies (code),
  figi text,
  is_primary boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint listings_exchange_symbol_unique unique (exchange_mic, symbol),
  constraint listings_symbol_not_blank check (char_length(btrim(symbol)) > 0),
  constraint listings_figi_format check (figi ~ '^BBG[A-Z0-9]{9}$')
);

create index listings_instrument_idx on public.listings (instrument_id);
create unique index listings_figi_unique on public.listings (figi) where figi is not null;
-- Egy instrumentumnak legfeljebb egy elsődleges jegyzése lehet.
create unique index listings_one_primary_per_instrument on public.listings (instrument_id) where is_primary;

create trigger listings_set_updated_at
  before update on public.listings
  for each row execute function public.set_updated_at();

comment on column public.listings.trading_currency is 'Kereskedési pénznem a forrás metaadatából (FR-SRCH-04), pl. GBX a londoni pennys jegyzésnél.';

-- ---------------------------------------------------------------------
-- provider_symbols – szolgáltatói szimbólum jegyzésenként (pl. SAP.DEX)
-- ---------------------------------------------------------------------
create table public.provider_symbols (
  listing_id uuid not null references public.listings (id) on delete cascade,
  provider_id text not null references public.data_providers (id),
  provider_symbol text not null,
  primary key (listing_id, provider_id),
  constraint provider_symbols_provider_symbol_unique unique (provider_id, provider_symbol),
  constraint provider_symbols_symbol_not_blank check (char_length(btrim(provider_symbol)) > 0)
);

-- ---------------------------------------------------------------------
-- stock_details, stock_key_stats – részvény-specifikus adatok
-- ---------------------------------------------------------------------
create table public.stock_details (
  instrument_id uuid primary key references public.instruments (id) on delete cascade,
  reporting_currency char(3) references public.currencies (code),
  accounting_standard public.accounting_standard not null default 'UNKNOWN',
  fiscal_year_end_month smallint,
  provider_id text references public.data_providers (id),
  fetched_at timestamptz,
  data_quality public.data_quality,
  updated_at timestamptz not null default now(),
  constraint stock_details_fiscal_month_range check (fiscal_year_end_month between 1 and 12)
);

create trigger stock_details_set_updated_at
  before update on public.stock_details
  for each row execute function public.set_updated_at();

create table public.stock_key_stats (
  instrument_id uuid not null references public.instruments (id) on delete cascade,
  as_of_date date not null,
  provider_id text not null references public.data_providers (id),
  shares_outstanding numeric,
  float_shares numeric,
  beta numeric,
  forward_eps numeric,
  forward_eps_currency char(3) references public.currencies (code),
  is_estimate boolean not null default false,
  source_ref text,
  fetched_at timestamptz not null,
  data_quality public.data_quality not null,
  primary key (instrument_id, as_of_date, provider_id),
  constraint stock_key_stats_shares_non_negative check (shares_outstanding >= 0 and float_shares >= 0),
  constraint stock_key_stats_eps_currency_pair check ((forward_eps is null) or (forward_eps_currency is not null))
);

-- ---------------------------------------------------------------------
-- Pénzügyi kimutatások (05_DATABASE_DESIGN.md 5.6)
-- Előjel: a kiáramlások (capex, kifizetett osztalék, adósságtörlesztés …) POZITÍV nagyságként.
-- ---------------------------------------------------------------------
create table public.income_statements (
  id uuid primary key default gen_random_uuid(),
  instrument_id uuid not null references public.instruments (id) on delete cascade,
  period_type public.period_type not null,
  fiscal_year smallint not null,
  fiscal_period text not null,
  period_start date,
  period_end date not null,
  currency char(3) not null references public.currencies (code),
  accounting_standard public.accounting_standard not null,
  provider_id text not null references public.data_providers (id),
  source_ref text,
  filed_at date,
  fetched_at timestamptz not null,
  data_quality public.data_quality not null,
  is_restated boolean not null default false,
  revenue numeric,
  cost_of_revenue numeric,
  gross_profit numeric,
  research_development numeric,
  selling_general_admin numeric,
  operating_expenses numeric,
  operating_income numeric,
  interest_expense numeric,
  interest_income numeric,
  other_non_operating_income numeric,
  pretax_income numeric,
  income_tax numeric,
  net_income numeric,
  net_income_attributable_parent numeric,
  preferred_dividends numeric,
  eps_basic numeric,
  eps_diluted numeric,
  weighted_shares_basic numeric,
  weighted_shares_diluted numeric,
  depreciation_amortization numeric,
  ebitda numeric,
  constraint income_statements_period_unique unique (instrument_id, period_type, period_end, provider_id),
  constraint income_statements_fiscal_period_values check (fiscal_period in ('FY', 'Q1', 'Q2', 'Q3', 'Q4', 'H1', 'H2', 'TTM')),
  constraint income_statements_period_order check (period_start is null or period_start <= period_end),
  constraint income_statements_shares_non_negative check (weighted_shares_basic >= 0 and weighted_shares_diluted >= 0)
);

create table public.balance_sheets (
  id uuid primary key default gen_random_uuid(),
  instrument_id uuid not null references public.instruments (id) on delete cascade,
  period_type public.period_type not null,
  fiscal_year smallint not null,
  fiscal_period text not null,
  period_start date,
  period_end date not null,
  currency char(3) not null references public.currencies (code),
  accounting_standard public.accounting_standard not null,
  provider_id text not null references public.data_providers (id),
  source_ref text,
  filed_at date,
  fetched_at timestamptz not null,
  data_quality public.data_quality not null,
  is_restated boolean not null default false,
  cash_and_equivalents numeric,
  short_term_investments numeric,
  receivables numeric,
  inventory numeric,
  total_current_assets numeric,
  ppe_net numeric,
  goodwill numeric,
  intangible_assets numeric,
  total_non_current_assets numeric,
  total_assets numeric,
  accounts_payable numeric,
  short_term_debt numeric,
  total_current_liabilities numeric,
  long_term_debt numeric,
  lease_liabilities numeric,
  total_non_current_liabilities numeric,
  total_liabilities numeric,
  preferred_equity numeric,
  minority_interest numeric,
  total_equity numeric,
  equity_attributable_parent numeric,
  shares_outstanding numeric,
  constraint balance_sheets_period_unique unique (instrument_id, period_type, period_end, provider_id),
  constraint balance_sheets_fiscal_period_values check (fiscal_period in ('FY', 'Q1', 'Q2', 'Q3', 'Q4', 'H1', 'H2', 'TTM')),
  constraint balance_sheets_period_order check (period_start is null or period_start <= period_end),
  constraint balance_sheets_shares_non_negative check (shares_outstanding >= 0)
);

create table public.cash_flow_statements (
  id uuid primary key default gen_random_uuid(),
  instrument_id uuid not null references public.instruments (id) on delete cascade,
  period_type public.period_type not null,
  fiscal_year smallint not null,
  fiscal_period text not null,
  period_start date,
  period_end date not null,
  currency char(3) not null references public.currencies (code),
  accounting_standard public.accounting_standard not null,
  provider_id text not null references public.data_providers (id),
  source_ref text,
  filed_at date,
  fetched_at timestamptz not null,
  data_quality public.data_quality not null,
  is_restated boolean not null default false,
  operating_cash_flow numeric,
  capital_expenditure numeric,
  depreciation_amortization numeric,
  stock_based_compensation numeric,
  change_in_working_capital numeric,
  dividends_paid numeric,
  debt_issued numeric,
  debt_repayment numeric,
  share_repurchase numeric,
  interest_paid numeric,
  income_taxes_paid numeric,
  free_cash_flow_reported numeric,
  constraint cash_flow_statements_period_unique unique (instrument_id, period_type, period_end, provider_id),
  constraint cash_flow_statements_fiscal_period_values check (fiscal_period in ('FY', 'Q1', 'Q2', 'Q3', 'Q4', 'H1', 'H2', 'TTM')),
  constraint cash_flow_statements_period_order check (period_start is null or period_start <= period_end)
);

comment on column public.cash_flow_statements.capital_expenditure is 'Pozitív nagyság (kiáramlás); az előjelet a normalizáló igazítja.';
comment on column public.cash_flow_statements.dividends_paid is 'Pozitív nagyság (kiáramlás).';
comment on column public.cash_flow_statements.debt_repayment is 'Pozitív nagyság (kiáramlás).';
comment on column public.cash_flow_statements.share_repurchase is 'Pozitív nagyság (kiáramlás).';

-- ---------------------------------------------------------------------
-- Árfolyamok (05_DATABASE_DESIGN.md 5.7)
-- ---------------------------------------------------------------------
create table public.market_quotes (
  listing_id uuid primary key references public.listings (id) on delete cascade,
  price numeric not null,
  previous_close numeric,
  open numeric,
  day_high numeric,
  day_low numeric,
  volume numeric,
  week52_high numeric,
  week52_low numeric,
  currency char(3) not null references public.currencies (code),
  quote_time timestamptz not null,
  delay public.data_delay not null,
  provider_id text not null references public.data_providers (id),
  fetched_at timestamptz not null,
  constraint market_quotes_prices_non_negative check (
    price >= 0 and previous_close >= 0 and open >= 0 and day_high >= 0 and day_low >= 0
    and week52_high >= 0 and week52_low >= 0
  ),
  constraint market_quotes_volume_non_negative check (volume >= 0)
);

comment on table public.market_quotes is 'Jegyzésenként a legutóbbi ismert ár (upsert).';

create table public.historical_prices (
  listing_id uuid not null references public.listings (id) on delete cascade,
  interval public.price_interval not null,
  price_date date not null,
  open numeric,
  high numeric,
  low numeric,
  close numeric not null,
  adjusted_close numeric,
  volume numeric,
  currency char(3) not null references public.currencies (code),
  provider_id text not null references public.data_providers (id),
  fetched_at timestamptz not null,
  -- A PK (listing_id, interval, price_date) indexe szolgálja ki a (listing_id, interval) szerinti, dátum szerint rendezett lekérdezést.
  primary key (listing_id, interval, price_date),
  constraint historical_prices_non_negative check (
    open >= 0 and high >= 0 and low >= 0 and close >= 0 and adjusted_close >= 0
  ),
  constraint historical_prices_volume_non_negative check (volume >= 0)
);

create table public.dividends (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings (id) on delete cascade,
  ex_date date not null,
  pay_date date,
  record_date date,
  declaration_date date,
  amount numeric not null,
  currency char(3) not null references public.currencies (code),
  dividend_type text not null default 'regular',
  provider_id text not null references public.data_providers (id),
  source_ref text,
  fetched_at timestamptz not null,
  data_quality public.data_quality not null,
  constraint dividends_unique unique (listing_id, ex_date, dividend_type, provider_id),
  constraint dividends_amount_positive check (amount > 0),
  constraint dividends_type_values check (dividend_type in ('regular', 'special', 'etf_distribution'))
);

create index dividends_listing_ex_date_idx on public.dividends (listing_id, ex_date desc);

create table public.stock_splits (
  instrument_id uuid not null references public.instruments (id) on delete cascade,
  split_date date not null,
  provider_id text not null references public.data_providers (id),
  ratio_from numeric not null,
  ratio_to numeric not null,
  source_ref text,
  fetched_at timestamptz not null,
  data_quality public.data_quality not null,
  primary key (instrument_id, split_date, provider_id),
  constraint stock_splits_ratio_positive check (ratio_from > 0 and ratio_to > 0)
);

comment on column public.stock_splits.ratio_to is 'Pl. 4:1 split → ratio_from = 1, ratio_to = 4.';

-- ---------------------------------------------------------------------
-- fx_rates – devizaárfolyamok (1 egység base = rate egység quote)
-- ---------------------------------------------------------------------
create table public.fx_rates (
  base_currency char(3) not null references public.currencies (code),
  quote_currency char(3) not null references public.currencies (code),
  rate_date date not null,
  provider_id text not null references public.data_providers (id),
  rate numeric not null,
  source_ref text,
  fetched_at timestamptz not null,
  primary key (base_currency, quote_currency, rate_date, provider_id),
  constraint fx_rates_rate_positive check (rate > 0),
  constraint fx_rates_distinct_pair check (base_currency <> quote_currency)
);

create index fx_rates_pair_date_idx on public.fx_rates (base_currency, quote_currency, rate_date desc);

comment on column public.fx_rates.source_ref is 'Pl. a Frankfurter-szolgáltató kulcsa (ECB, MNB). A keresztárfolyamot a domain számolja (P-14).';

-- ---------------------------------------------------------------------
-- Üzemeltetési táblák (05_DATABASE_DESIGN.md 5.9) – az authenticated NEM fér hozzá
-- ---------------------------------------------------------------------
create table public.data_update_logs (
  id bigint generated always as identity primary key,
  provider_id text not null references public.data_providers (id),
  capability text not null,
  operation text not null,
  instrument_id uuid references public.instruments (id) on delete set null,
  listing_id uuid references public.listings (id) on delete set null,
  status public.update_status not null,
  http_status integer,
  error_code text,
  message text,
  duration_ms integer,
  requested_at timestamptz not null default now(),
  constraint data_update_logs_message_length check (char_length(message) <= 500),
  constraint data_update_logs_http_status_range check (http_status between 100 and 599),
  constraint data_update_logs_duration_non_negative check (duration_ms >= 0)
);

create index data_update_logs_provider_time_idx on public.data_update_logs (provider_id, requested_at desc);
create index data_update_logs_instrument_time_idx on public.data_update_logs (instrument_id, requested_at desc)
  where instrument_id is not null;

comment on column public.data_update_logs.message is 'Rövid, titok és személyes adat nélküli leírás (max. 500 karakter). Megőrzés: 90 nap.';

create table public.provider_quota_usage (
  provider_id text not null references public.data_providers (id),
  window_type text not null,
  window_start timestamptz not null,
  used integer not null default 0,
  primary key (provider_id, window_type, window_start),
  constraint provider_quota_usage_window_values check (window_type in ('minute', 'day')),
  constraint provider_quota_usage_used_non_negative check (used >= 0)
);

-- ---------------------------------------------------------------------
-- instrument_views – „Legutóbb elemzett” (felhasználói tábla)
-- ---------------------------------------------------------------------
create table public.instrument_views (
  user_id uuid not null references auth.users (id) on delete cascade,
  instrument_id uuid not null references public.instruments (id) on delete cascade,
  last_viewed_at timestamptz not null default now(),
  primary key (user_id, instrument_id)
);

create index instrument_views_user_time_idx on public.instrument_views (user_id, last_viewed_at desc);

-- =====================================================================
-- Row Level Security és jogosultságok
-- =====================================================================

-- Megosztott referencia- és piaci táblák: az authenticated csak olvas.
do $$
declare
  t text;
begin
  foreach t in array array[
    'exchanges', 'data_providers', 'provider_exchange_codes',
    'instruments', 'instrument_identifiers', 'listings', 'provider_symbols',
    'stock_details', 'stock_key_stats',
    'income_statements', 'balance_sheets', 'cash_flow_statements',
    'market_quotes', 'historical_prices', 'dividends', 'stock_splits', 'fx_rates'
  ]
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from anon, authenticated', t);
    execute format('grant select on table public.%I to authenticated', t);
    execute format(
      'create policy %I on public.%I for select to authenticated using (true)',
      t || '_read_authenticated', t
    );
  end loop;
end;
$$;
-- Nincs insert/update/delete policy: írni csak a szerveroldali secret kulccsal lehet.

-- Üzemeltetési táblák: RLS bekapcsolva, policy és jogosultság nincs (csak a service_role éri el).
alter table public.data_update_logs enable row level security;
alter table public.provider_quota_usage enable row level security;
revoke all on table public.data_update_logs from anon, authenticated;
revoke all on table public.provider_quota_usage from anon, authenticated;

-- instrument_views: minden művelet csak a saját sorokra.
alter table public.instrument_views enable row level security;
revoke all on table public.instrument_views from anon, authenticated;
grant select, insert, delete on table public.instrument_views to authenticated;
grant update (last_viewed_at) on table public.instrument_views to authenticated;

create policy "instrument_views_select_own" on public.instrument_views
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "instrument_views_insert_own" on public.instrument_views
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "instrument_views_update_own" on public.instrument_views
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "instrument_views_delete_own" on public.instrument_views
  for delete to authenticated using ((select auth.uid()) = user_id);

-- =====================================================================
-- Referenciaadat (ADR-0014)
-- =====================================================================

-- Tőzsdék. operating_mic csak ott, ahol biztosan ismert.
insert into public.exchanges (mic, operating_mic, name, country_code, city, timezone) values
  ('XNYS', 'XNYS', 'New York Stock Exchange',        'US', 'New York',   'America/New_York'),
  ('XNAS', 'XNAS', 'Nasdaq',                         'US', 'New York',   'America/New_York'),
  ('ARCX', 'XNYS', 'NYSE Arca',                      'US', 'New York',   'America/New_York'),
  ('XASE', 'XNYS', 'NYSE American',                  'US', 'New York',   'America/New_York'),
  ('BATS', null,   'Cboe BZX Exchange',              'US', 'Chicago',    'America/Chicago'),
  ('XLON', 'XLON', 'London Stock Exchange',          'GB', 'London',     'Europe/London'),
  ('XETR', null,   'Xetra (Deutsche Börse)',         'DE', 'Frankfurt',  'Europe/Berlin'),
  ('XFRA', null,   'Frankfurti Értéktőzsde',         'DE', 'Frankfurt',  'Europe/Berlin'),
  ('XPAR', 'XPAR', 'Euronext Paris',                 'FR', 'Párizs',     'Europe/Paris'),
  ('XAMS', 'XAMS', 'Euronext Amsterdam',             'NL', 'Amszterdam', 'Europe/Amsterdam'),
  ('XBRU', 'XBRU', 'Euronext Brüsszel',              'BE', 'Brüsszel',   'Europe/Brussels'),
  ('XLIS', 'XLIS', 'Euronext Lisszabon',             'PT', 'Lisszabon',  'Europe/Lisbon'),
  ('XMIL', null,   'Borsa Italiana (Euronext Milánó)', 'IT', 'Milánó',   'Europe/Rome'),
  ('XMAD', null,   'Bolsa de Madrid (BME)',          'ES', 'Madrid',     'Europe/Madrid'),
  ('XSWX', null,   'SIX Swiss Exchange',             'CH', 'Zürich',     'Europe/Zurich'),
  ('XWBO', null,   'Bécsi Értéktőzsde',              'AT', 'Bécs',       'Europe/Vienna'),
  ('XBUD', null,   'Budapesti Értéktőzsde',          'HU', 'Budapest',   'Europe/Budapest'),
  ('XWAR', null,   'Varsói Értéktőzsde',             'PL', 'Varsó',      'Europe/Warsaw'),
  ('XPRA', null,   'Prágai Értéktőzsde',             'CZ', 'Prága',      'Europe/Prague'),
  ('XSTO', null,   'Nasdaq Stockholm',               'SE', 'Stockholm',  'Europe/Stockholm'),
  ('XCSE', null,   'Nasdaq Koppenhága',              'DK', 'Koppenhága', 'Europe/Copenhagen'),
  ('XHEL', null,   'Nasdaq Helsinki',                'FI', 'Helsinki',   'Europe/Helsinki'),
  ('XOSL', null,   'Oslo Børs (Euronext)',           'NO', 'Oslo',       'Europe/Oslo'),
  ('XTKS', 'XJPX', 'Tokiói Értéktőzsde',             'JP', 'Tokió',      'Asia/Tokyo'),
  ('XHKG', null,   'Hongkongi Értéktőzsde',          'HK', 'Hongkong',   'Asia/Hong_Kong'),
  ('XTSE', null,   'Torontói Értéktőzsde',           'CA', 'Toronto',    'America/Toronto'),
  ('XASX', null,   'Ausztrál Értéktőzsde (ASX)',     'AU', 'Sydney',     'Australia/Sydney');

-- Adatszolgáltatók (ADR-0006). Ahol a szolgáltató nem ad számot, a per_minute_limit saját, óvatos korlát.
insert into public.data_providers
  (id, name, capabilities, website, terms_url, requires_api_key, daily_limit, per_minute_limit, default_quality, priority, notes_hu)
values
  ('sec_edgar', 'SEC EDGAR', array['identify', 'statements'], 'https://www.sec.gov/search-filings/edgar-application-programming-interfaces',
   'https://www.sec.gov/os/accessing-edgar-data', false, null, 300, 'A', 10,
   'Legfeljebb 10 kérés/s; kötelező User-Agent (SEC_USER_AGENT). Az adapter 5 kérés/s-re korlátoz.'),
  ('xbrl_filings', 'filings.xbrl.org (ESEF)', array['statements'], 'https://filings.xbrl.org/',
   'https://filings.xbrl.org/about.html', false, null, 30, 'A', 20,
   'Éves IFRS-jelentések; német és ír kibocsátó nincs benne (2026-12-19). Számkorlát nincs közölve – saját korlát: 30/perc.'),
  ('openfigi', 'OpenFIGI', array['search', 'identify'], 'https://www.openfigi.com/',
   'https://www.openfigi.com/docs/terms-of-service', false, null, 20, 'B', 30,
   'Kulccsal: mapping 250/perc, search 20/perc (kulcs nélkül 25 és 5). Pénznemet nem ad.'),
  ('gleif', 'GLEIF', array['identify'], 'https://www.gleif.org/',
   'https://www.gleif.org/en/meta/lei-data-terms-of-use', false, null, 30, 'A', 40,
   'ISIN → LEI; CC0 licenc. Saját korlát: 30/perc.'),
  ('frankfurter', 'Frankfurter (ECB / MNB)', array['fx'], 'https://frankfurter.dev/',
   'https://frankfurter.dev/docs/', false, null, 30, 'A', 50,
   'Mindig providers=ECB (tartalék: MNB) paraméterrel; nincs kvóta, csak visszaélés elleni korlát. Saját korlát: 30/perc.'),
  ('twelve_data', 'Twelve Data', array['search', 'quote', 'price_history'], 'https://twelvedata.com/',
   'https://twelvedata.com/terms', true, 800, 8, 'B', 60,
   'Basic: 800 kredit/nap, 8/perc; árfolyam ingyen csak USA. A keresés globálisan ad MIC-et és pénznemet. Csak személyes használat.'),
  ('fmp', 'Financial Modeling Prep', array['search', 'quote', 'price_history', 'statements', 'dividends'], 'https://site.financialmodelingprep.com/',
   'https://site.financialmodelingprep.com/terms-of-service', true, 250, null, 'B', 70,
   'Ingyenes keret: csak USA-jegyzések (nem USA → HTTP 402). A 250/nap keret harmadik féltől származik – ELLENŐRIZENDŐ.'),
  ('alpha_vantage', 'Alpha Vantage', array['search', 'quote', 'price_history', 'statements', 'dividends', 'etf_profile'], 'https://www.alphavantage.co/',
   'https://www.alphavantage.co/terms_of_service/', true, 25, 5, 'B', 80,
   '25 kérés/nap, legfeljebb 1 kérés/s (különben „Information” válasz). Budapest és Tokió nincs.');

-- Szolgáltatói tőzsdekódok → MIC. Csak a T-06-01 próbáiban látott vagy a szolgáltató által dokumentált kódok.
insert into public.provider_exchange_codes (provider_id, provider_code, mic) values
  -- OpenFIGI (Bloomberg exchCode). Az összevont 'US' kódnak nincs MIC-je – azt más forrás pontosítja.
  ('openfigi', 'UN', 'XNYS'), ('openfigi', 'UW', 'XNAS'), ('openfigi', 'UQ', 'XNAS'), ('openfigi', 'UR', 'XNAS'),
  ('openfigi', 'UP', 'ARCX'), ('openfigi', 'UA', 'XASE'), ('openfigi', 'UF', 'BATS'),
  ('openfigi', 'LN', 'XLON'), ('openfigi', 'GY', 'XETR'), ('openfigi', 'GF', 'XFRA'),
  ('openfigi', 'FP', 'XPAR'), ('openfigi', 'NA', 'XAMS'), ('openfigi', 'BB', 'XBRU'), ('openfigi', 'PL', 'XLIS'),
  ('openfigi', 'IM', 'XMIL'), ('openfigi', 'SM', 'XMAD'), ('openfigi', 'SE', 'XSWX'), ('openfigi', 'SW', 'XSWX'),
  ('openfigi', 'AV', 'XWBO'), ('openfigi', 'HB', 'XBUD'), ('openfigi', 'PW', 'XWAR'), ('openfigi', 'CP', 'XPRA'),
  ('openfigi', 'SS', 'XSTO'), ('openfigi', 'DC', 'XCSE'), ('openfigi', 'FH', 'XHEL'), ('openfigi', 'NO', 'XOSL'),
  ('openfigi', 'JT', 'XTKS'), ('openfigi', 'HK', 'XHKG'), ('openfigi', 'CT', 'XTSE'), ('openfigi', 'AT', 'XASX'),
  -- Alpha Vantage szimbólum-utótag (pl. SAP.DEX). Utótag nélkül = USA, a pontos MIC más forrásból.
  ('alpha_vantage', 'LON', 'XLON'), ('alpha_vantage', 'DEX', 'XETR'), ('alpha_vantage', 'FRK', 'XFRA'),
  ('alpha_vantage', 'AMS', 'XAMS'), ('alpha_vantage', 'TRT', 'XTSE'),
  -- FMP exchange mező (az 'AMEX' teljes neve az FMP-nél „New York Stock Exchange Arca”).
  ('fmp', 'NYSE', 'XNYS'), ('fmp', 'NASDAQ', 'XNAS'), ('fmp', 'AMEX', 'ARCX'), ('fmp', 'LSE', 'XLON'),
  ('fmp', 'XETRA', 'XETR'), ('fmp', 'PAR', 'XPAR'), ('fmp', 'STO', 'XSTO'), ('fmp', 'OSL', 'XOSL'),
  ('fmp', 'TSX', 'XTSE'), ('fmp', 'ASX', 'XASX'), ('fmp', 'JPX', 'XTKS'),
  -- SEC company_tickers_exchange.json (az OTC-nek és a CBOE-nak nincs megfeleltetése).
  ('sec_edgar', 'NYSE', 'XNYS'), ('sec_edgar', 'Nasdaq', 'XNAS'),
  -- Twelve Data: mic_code mezőt ad; a Nasdaq szegmens-MIC-jei (XNGS, XNMS, XNCM) a XNAS-ra mutatnak.
  ('twelve_data', 'XNGS', 'XNAS'), ('twelve_data', 'XNMS', 'XNAS'), ('twelve_data', 'XNCM', 'XNAS');

-- Twelve Data: minden ismert MIC önmagára mutat.
insert into public.provider_exchange_codes (provider_id, provider_code, mic)
select 'twelve_data', mic, mic from public.exchanges;
