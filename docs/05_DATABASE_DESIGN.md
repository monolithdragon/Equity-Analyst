# 05 – Adatbázisterv

| Mező | Érték |
|---|---|
| Adatbázis | PostgreSQL (Supabase) |
| Dokumentum verziója | 1.0 |
| Utolsó frissítés | 2026-12-19 |
| Kapcsolódó | [04_SYSTEM_ARCHITECTURE.md](04_SYSTEM_ARCHITECTURE.md) · [11_SECURITY.md](11_SECURITY.md) · [ADR-0010](adr/ADR-0010-instrument-listing-identity-model.md) |

## 1. Alapelvek

1. **Normalizált séma:** minden adat egy helyen él. Ami számolható (pl. Gross Profit, pozíció), azt nem tároljuk feleslegesen.
2. **Pénzügyi érték típusa: `numeric`** (pontos decimális). `real`/`double precision` tilos.
3. **Hiányzó érték = `NULL`**, soha nem 0.
4. **Provenance minden külső adaton:** `provider_id`, `source_ref`, `fetched_at`, `as_of`/időszak, `data_quality`.
5. **Előjel-konvenció:** a kiáramlások (CapEx, kifizetett osztalék, adósságtörlesztés) **pozitív nagyságként** tárolódnak `*_paid`, `capital_expenditure`, `debt_repayment` nevű oszlopokban. Az előjelet a normalizáló igazítja.
6. **Arányok törtként:** a TER 0,20% értéke `0.0020`.
7. **Row Level Security (RLS) minden táblán.** Az RLS az adatbázis beépített sorszintű jogosultságkezelése.
8. **Elnevezés:** angol `snake_case`, többes számú táblanevek; időbélyeg `timestamptz` (UTC), dátum `date`.
9. **Pontosság a lekérdezésnél:** a PostgREST (a Supabase API-ja) a `numeric` értéket JSON-**számként** adja vissza, és ez a JavaScriptben pontosságvesztést okozhat. Ezért a repository-k a pénzügyi oszlopokat `::text` castolással kérik le (pl. `select=revenue::text`), és `Decimal`-lá alakítják.

## 2. Entitás-leképezés (a követelményben felsorolt entitások)

| Követelmény szerinti entitás | Tábla / megoldás |
|---|---|
| User | `auth.users` (Supabase Auth) + `public.profiles` |
| Instrument | `instruments` (+ `instrument_identifiers`) |
| Stock | `stock_details` (+ `stock_key_stats`) |
| ETF | `etf_details` (+ `etf_metric_snapshots`) |
| Exchange | `exchanges` (+ `provider_exchange_codes`) |
| Currency | `currencies` |
| MarketPrice | `market_quotes` (jegyzésenként a legutóbbi ár) |
| HistoricalPrice | `historical_prices` |
| IncomeStatement | `income_statements` |
| BalanceSheet | `balance_sheets` |
| CashFlowStatement | `cash_flow_statements` |
| Dividend | `dividends` (+ `stock_splits`) |
| ETFHolding | `etf_holdings_snapshots` + `etf_holdings` |
| ETFAllocation | `etf_allocations` |
| Portfolio | `portfolios` |
| PortfolioPosition | **Származtatott** read model: a domain réteg számolja a tranzakciókból (nincs külön tábla → nincs inkonzisztencia) |
| Transaction | `portfolio_transactions` |
| Watchlist / WatchlistItem | `watchlists` / `watchlist_items` |
| AIAnalysis | `ai_analyses` |
| DataProvider | `data_providers` (+ `provider_quota_usage`) |
| DataUpdateLog | `data_update_logs` |
| *(kiegészítő)* | `listings`, `provider_symbols`, `fx_rates`, `dcf_scenarios`, `instrument_views` |

## 3. ER-diagram

```mermaid
erDiagram
    currencies ||--o{ listings : "kereskedési deviza"
    exchanges ||--o{ listings : "tőzsde (MIC)"
    instruments ||--o{ listings : "jegyzései"
    instruments ||--o{ instrument_identifiers : "ISIN, CIK, LEI, FIGI"
    listings ||--o{ provider_symbols : "szolgáltatói szimbólumok"
    data_providers ||--o{ provider_symbols : ""
    instruments ||--o| stock_details : "ha részvény"
    instruments ||--o| etf_details : "ha ETF"
    instruments ||--o{ stock_key_stats : ""
    instruments ||--o{ income_statements : ""
    instruments ||--o{ balance_sheets : ""
    instruments ||--o{ cash_flow_statements : ""
    instruments ||--o{ stock_splits : ""
    listings ||--o| market_quotes : "legutóbbi ár"
    listings ||--o{ historical_prices : ""
    listings ||--o{ dividends : ""
    instruments ||--o{ etf_metric_snapshots : ""
    instruments ||--o{ etf_holdings_snapshots : ""
    etf_holdings_snapshots ||--o{ etf_holdings : ""
    etf_holdings_snapshots ||--o{ etf_allocations : ""
    profiles ||--o{ portfolios : ""
    portfolios ||--o{ portfolio_transactions : ""
    listings ||--o{ portfolio_transactions : ""
    profiles ||--o{ watchlists : ""
    watchlists ||--o{ watchlist_items : ""
    listings ||--o{ watchlist_items : ""
    profiles ||--o{ ai_analyses : ""
    profiles ||--o{ dcf_scenarios : ""
    profiles ||--o{ instrument_views : ""
    data_providers ||--o{ data_update_logs : ""
    data_providers ||--o{ provider_quota_usage : ""
```

## 4. Felsorolt típusok (Postgres `enum`)

| Típus | Értékek |
|---|---|
| `instrument_type` | `stock`, `etf` |
| `data_quality` | `A` (hivatalos bejelentés), `B` (aggregátor API), `C` (kibocsátói fájl), `D` (kézi bevitel) |
| `data_delay` | `realtime`, `delayed`, `end_of_day`, `periodic` |
| `period_type` | `FY` (pénzügyi év), `H` (félév), `Q` (negyedév), `TTM` (utolsó 12 hónap) |
| `accounting_standard` | `US_GAAP`, `IFRS`, `OTHER`, `UNKNOWN` |
| `price_interval` | `1d`, `1wk`, `1mo` |
| `replication_method` | `physical_full`, `physical_sampling`, `synthetic_swap`, `unknown` |
| `distribution_policy` | `accumulating`, `distributing`, `unknown` |
| `holdings_source` | `provider_api`, `issuer_file_import` |
| `allocation_dimension` | `country`, `region`, `sector`, `asset_class`, `market_cap`, `style`, `currency` |
| `transaction_type` | `buy`, `sell`, `dividend`, `fee`, `deposit`, `withdrawal` |
| `ai_rating` | `positive`, `cautiously_positive`, `neutral`, `cautiously_negative`, `negative` |
| `update_status` | `success`, `partial`, `not_found`, `rate_limited`, `quota_exhausted`, `failed`, `skipped_fresh` |

## 5. Referencia- és piaci adattáblák (megosztott, csak szerver írja)

### 5.1. `currencies`

| Oszlop | Típus | Megjegyzés |
|---|---|---|
| `code` | `char(3)` PK | ISO 4217 (pl. `HUF`), vagy piaci alegység (pl. `GBX`) |
| `name_hu` | `text` not null | pl. „Magyar forint” |
| `decimals` | `smallint` not null | Megjelenítési tizedesjegyek (HUF: 0, EUR: 2) |
| `symbol` | `text` | pl. `Ft`, `€` |
| `parent_code` | `char(3)` FK null | Alegységnél a fő deviza (GBX → GBP) |
| `parent_factor` | `numeric` null | Váltószám a fő devizára (GBX: `0.01`) |

### 5.2. `exchanges`, `provider_exchange_codes`

`exchanges`: `mic char(4)` PK (ISO 10383, pl. `XNAS`, `XETR`, `XLON`, `XBUD`), `operating_mic`, `name`, `country_code char(2)`, `city`, `timezone` (IANA, pl. `Europe/Berlin`), `is_active`.

`provider_exchange_codes`: `provider_id` FK, `provider_code` (pl. Alpha Vantage `DEX`, OpenFIGI `GY`), `mic` FK; PK (`provider_id`, `provider_code`).
**Célja:** minden szolgáltató más tőzsdekódot használ; a belső modell mindig a MIC-et.

### 5.3. `data_providers`

`id text` PK (pl. `sec_edgar`, `alpha_vantage`), `name`, `capabilities text[]` (pl. `{search,prices,statements}`), `website`, `terms_url`,
`requires_api_key bool`, `daily_limit int null`, `per_minute_limit int null`, `default_quality data_quality`, `priority int`, `is_enabled bool`, `notes_hu text`.

### 5.4. `instruments`, `instrument_identifiers`, `listings`, `provider_symbols`

**`instruments`** – a gazdasági értékpapír (egy vállalat részvénye vagy egy ETF-alap egy osztálya):

| Oszlop | Típus | Megjegyzés |
|---|---|---|
| `id` | `uuid` PK default `gen_random_uuid()` | Belső azonosító (URL-ben is ezt használjuk) |
| `instrument_type` | `instrument_type` not null | |
| `name` | `text` not null | |
| `country_code` | `char(2)` null | Székhely / domicílium |
| `sector`, `industry` | `text` null | Forrás szerinti besorolás (a forrás neve a provenance-ben) |
| `description` | `text` null | |
| `website` | `text` null | |
| `provider_id`, `fetched_at`, `data_quality` | provenance | |
| `created_at`, `updated_at` | `timestamptz` | |

**`instrument_identifiers`** – `instrument_id` FK, `id_type` (`ISIN`, `CIK`, `LEI`, `FIGI_SHARE_CLASS`, `FIGI_COMPOSITE`), `value`; egyedi (`id_type`, `value`).

**`listings`** – egy instrumentum egy tőzsdei jegyzése (**a pénznem ide tartozik!**):

| Oszlop | Típus | Megjegyzés |
|---|---|---|
| `id` | `uuid` PK | |
| `instrument_id` | `uuid` FK not null | |
| `exchange_mic` | `char(4)` FK not null | |
| `symbol` | `text` not null | Tőzsdei ticker (pl. `SAP`) |
| `trading_currency` | `char(3)` FK not null | A forrás metaadatából (FR-SRCH-04) |
| `figi` | `text` null | Jegyzésszintű FIGI |
| `is_primary` | `bool` default false | Elsődleges jegyzés |
| egyedi | (`exchange_mic`, `symbol`) | Ugyanaz a ticker más tőzsdén külön sor |

**`provider_symbols`** – `listing_id` FK, `provider_id` FK, `provider_symbol` (pl. `SAP.DEX`); egyedi (`provider_id`, `provider_symbol`) és (`listing_id`, `provider_id`).

### 5.5. Részvény-specifikus táblák

**`stock_details`** (1:1 az `instruments`-szel): `instrument_id` PK/FK, `reporting_currency char(3)`, `accounting_standard`, `fiscal_year_end_month smallint`, provenance.

**`stock_key_stats`** (időbeli pillanatképek): `instrument_id`, `as_of_date`, `shares_outstanding numeric`, `float_shares numeric`, `beta numeric`,
`forward_eps numeric`, `forward_eps_currency char(3)`, `is_estimate bool`, provenance; PK (`instrument_id`, `as_of_date`, `provider_id`).

### 5.6. Pénzügyi kimutatások

Mindhárom kimutatás közös oszlopai: `id uuid` PK, `instrument_id` FK, `period_type`, `fiscal_year smallint`, `fiscal_period text` (`FY`, `Q1`…`Q4`, `H1`, `H2`), `line_sources jsonb` (M02c: sor → forráscímke, pl. `{"revenue": "us-gaap:Revenues"}`),
`period_start date`, `period_end date`, `currency char(3)`, `accounting_standard`, `provider_id`, `source_ref` (pl. SEC accession number, ESEF fájl-hash),
`filed_at date`, `fetched_at timestamptz`, `data_quality`, `is_restated bool`; egyedi (`instrument_id`, `period_type`, `period_end`, `provider_id`).

| Tábla | Sorok (mind `numeric null`) |
|---|---|
| `income_statements` | `revenue`, `cost_of_revenue`, `gross_profit`, `research_development`, `selling_general_admin`, `operating_expenses`, `operating_income`, `interest_expense`, `interest_income`, `other_non_operating_income`, `pretax_income`, `income_tax`, `net_income`, `net_income_attributable_parent`, `preferred_dividends`, `eps_basic`, `eps_diluted`, `weighted_shares_basic`, `weighted_shares_diluted`, `depreciation_amortization`, `ebitda` |
| `balance_sheets` | `cash_and_equivalents`, `short_term_investments`, `receivables`, `inventory`, `total_current_assets`, `ppe_net`, `goodwill`, `intangible_assets`, `total_non_current_assets`, `total_assets`, `accounts_payable`, `short_term_debt`, `commercial_paper`, `current_portion_long_term_debt` (M02e), `total_current_liabilities`, `long_term_debt`, `lease_liabilities`, `total_non_current_liabilities`, `total_liabilities`, `preferred_equity`, `minority_interest`, `total_equity`, `equity_attributable_parent`, `shares_outstanding` |
| `cash_flow_statements` | `operating_cash_flow`, `capital_expenditure` (+), `depreciation_amortization`, `stock_based_compensation`, `change_in_working_capital`, `dividends_paid` (+), `debt_issued`, `debt_repayment` (+), `share_repurchase` (+), `interest_paid` (+), `income_taxes_paid` (+), `free_cash_flow_reported` |

> A **Gross Profit** a forrásból is tárolódhat (`gross_profit`). Ha hiányzik, a domain **származtatott** értékként számolja
> (`status = 'derived'`), és ezt a felület jelzi.

### 5.7. Árfolyamok, osztalékok, devizaárfolyamok

**`market_quotes`**: `listing_id` PK/FK, `price`, `previous_close`, `open`, `day_high`, `day_low`, `volume`, `week52_high`, `week52_low`,
`currency char(3)`, `quote_time timestamptz`, `delay data_delay`, `provider_id`, `fetched_at`.

**`historical_prices`**: `listing_id`, `interval price_interval`, `price_date date`, `open`, `high`, `low`, `close`, `adjusted_close`, `volume`,
`currency`, `provider_id`, `fetched_at`; PK (`listing_id`, `interval`, `price_date`). Index: (`listing_id`, `price_date desc`).
Méretbecslés: 10 év napi adat ≈ 2 520 sor/jegyzés; 200 jegyzésnél ≈ 0,5 millió sor (≈ 50–80 MB) – a Free keret (500 MB) elég.

**`dividends`**: `id`, `listing_id`, `ex_date`, `pay_date`, `record_date`, `amount`, `currency`, `dividend_type` (`regular`, `special`, `etf_distribution`),
provenance; egyedi (`listing_id`, `ex_date`, `dividend_type`, `provider_id`).

**`stock_splits`**: `instrument_id`, `split_date`, `ratio_from numeric`, `ratio_to numeric`, provenance.

**`fx_rates`**: `base_currency`, `quote_currency`, `rate_date date`, `rate numeric` (1 egység `base` = `rate` egység `quote`), `provider_id`, `fetched_at`;
PK (`base_currency`, `quote_currency`, `rate_date`, `provider_id`). Az ECB-adatok EUR-bázisúak; a keresztárfolyamot a domain számolja (P-14).

### 5.8. ETF-táblák

**`etf_details`** (1:1): `instrument_id` PK/FK, `issuer`, `domicile_country char(2)`, `base_currency char(3)`, `benchmark_name`, `ter numeric` (tört),
`replication_method`, `distribution_policy`, `distribution_frequency text`, `is_currency_hedged bool null`, `hedge_currency char(3) null`, `inception_date`,
`is_ucits bool null`, `kid_url`, `factsheet_url`, provenance (`provider_id`, `source_ref`, `as_of`, `fetched_at`, `data_quality`), `entered_by uuid null` (kézi bevitelnél).

**`etf_metric_snapshots`**: `instrument_id`, `as_of_date`, `aum numeric`, `aum_currency`, `holdings_count int`, provenance; PK (`instrument_id`, `as_of_date`, `provider_id`).

**`etf_holdings_snapshots`**: `id uuid`, `instrument_id`, `as_of_date`, `source holdings_source`, `provider_id`, `file_name`, `file_sha256`, `source_url`,
`imported_by uuid null`, `holdings_count`, `total_weight numeric`, `fetched_at`; egyedi (`instrument_id`, `as_of_date`, `source`).

**`etf_holdings`**: `snapshot_id` FK (on delete cascade), `position int`, `holding_name`, `holding_ticker`, `holding_isin`, `holding_instrument_id uuid null`,
`weight numeric` (tört), `market_value numeric null`, `currency char(3) null`, `sector`, `country_code`, `asset_class`; PK (`snapshot_id`, `position`).

**`etf_allocations`**: `snapshot_id` FK, `dimension allocation_dimension`, `bucket text` (pl. `US`, `Information Technology`), `weight numeric`; PK (`snapshot_id`, `dimension`, `bucket`).

### 5.9. Üzemeltetési táblák

**`data_update_logs`**: `id bigint generated always as identity` PK, `provider_id`, `capability`, `operation`, `instrument_id null`, `listing_id null`,
`status update_status`, `http_status int null`, `error_code text null`, `message text null` (**titok és személyes adat nélkül**), `duration_ms int`, `requested_at timestamptz default now()`.
Index: (`provider_id`, `requested_at desc`). Megőrzés: 90 nap (régebbi sorokat a napi cron törli).

**`provider_quota_usage`**: `provider_id`, `window_type` (`minute` | `day`), `window_start timestamptz`, `used int`; PK (`provider_id`, `window_type`, `window_start`).

## 6. Felhasználói táblák (RLS: csak a saját sorok)

| Tábla | Fő oszlopok | Megjegyzés |
|---|---|---|
| `profiles` | `id uuid` PK = `auth.users.id` (on delete cascade), `display_name`, `base_currency char(3)` default `'HUF'`, `theme` (`light`/`dark`/`system`), `cost_basis_method` (`average`/`fifo`) default `'average'`, `created_at`, `updated_at` | Trigger hozza létre regisztrációkor |
| `portfolios` | `id`, `user_id`, `name`, `base_currency`, `description`, timestamps; egyedi (`id`, `user_id`) | Az összetett egyediség az összetett idegen kulcshoz kell |
| `portfolio_transactions` | `id`, `portfolio_id`, `user_id`, `listing_id null`, `transaction_type`, `trade_date`, `quantity null`, `price null`, `gross_amount null`, `currency`, `fee_amount numeric not null default 0`, `fee_currency`, `withholding_tax null`, `fx_rate_to_portfolio null`, `note`, timestamps | Összetett FK: (`portfolio_id`, `user_id`) → `portfolios(id, user_id)` – így tranzakció csak saját portfólióba kerülhet |
| `watchlists` | `id`, `user_id`, `name`, `created_at`; egyedi (`id`, `user_id`) | |
| `watchlist_items` | `id`, `watchlist_id`, `user_id`, `listing_id`, `note`, `added_at`; egyedi (`watchlist_id`, `listing_id`) | Összetett FK a `watchlists`-re |
| `ai_analyses` | `id`, `user_id`, `instrument_id null`, `portfolio_id null`, `analysis_type` (`stock`/`etf`/`portfolio`), `provider_id`, `model`, `prompt_version`, `input_hash`, `input_snapshot jsonb`, `output jsonb`, `rating ai_rating`, `is_rules_based bool`, `status` (`completed`/`fallback`/`failed_validation`), `data_as_of date`, `token_usage jsonb`, `created_at` | Index: (`user_id`, `instrument_id`, `created_at desc`) |
| `dcf_scenarios` | `id`, `user_id`, `instrument_id`, `name`, `scenario_kind` (`bear`/`base`/`bull`/`custom`), `method` (`fcff`/`fcfe`/`simplified_fcf`), `assumptions jsonb` (számok **szövegként**), timestamps | Az `assumptions` szerkezetét Zod-séma validálja |
| `instrument_views` | `user_id`, `instrument_id`, `last_viewed_at`; PK (`user_id`, `instrument_id`) | „Legutóbb elemzett” lista |

**`portfolio_transactions` ellenőrzései (CHECK):**

```sql
check (
  (transaction_type in ('buy','sell') and listing_id is not null and quantity > 0 and price >= 0)
  or (transaction_type = 'dividend' and listing_id is not null and gross_amount > 0)
  or (transaction_type = 'fee' and gross_amount > 0)
  or (transaction_type in ('deposit','withdrawal') and listing_id is null and gross_amount > 0)
),
check (fee_amount >= 0)
```

Az eladott mennyiség ≤ nyitott pozíció szabályt (FR-PF-10) az application réteg ellenőrzi (a pozíció a tranzakciókból számolódik).

## 7. Row Level Security

### 7.1. Felhasználói tábla – minta

```sql
alter table public.portfolios enable row level security;

create policy "portfolios_select_own" on public.portfolios
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "portfolios_insert_own" on public.portfolios
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "portfolios_update_own" on public.portfolios
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "portfolios_delete_own" on public.portfolios
  for delete to authenticated using ((select auth.uid()) = user_id);
```

> A `(select auth.uid())` forma a Supabase ajánlása: a függvény soronként egyszer helyett lekérdezésenként egyszer fut le (gyorsabb).

### 7.2. Megosztott referencia- és piaci tábla – minta

```sql
alter table public.instruments enable row level security;
create policy "instruments_read_authenticated" on public.instruments
  for select to authenticated using (true);
-- Nincs insert/update/delete policy: írni csak a szerveroldali secret kulccsal lehet (az megkerüli az RLS-t).
```

A `data_update_logs` és a `provider_quota_usage` táblához az `authenticated` szerepkör **semmilyen** hozzáférést nem kap.

### 7.3. RLS-tesztek (Phase 04, 11, 12)

Két tesztfelhasználó (A és B): B nem látja, nem módosítja és nem törli A portfólióját, tranzakcióit, figyelőlistáját, AI-elemzéseit és DCF-szcenárióit.
B nem szúrhat be tranzakciót A portfóliójába (az összetett FK és az RLS is megakadályozza).

## 8. Adatbázis-függvények és triggerek

```sql
-- Profil létrehozása regisztrációkor
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id) values (new.id);
  return new;
end; $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Atomi kvótafelhasználás (csak a szerver hívhatja) – EREDETI TERV; a végleges forma lent, a megjegyzésben
create function public.consume_provider_quota(p_provider text, p_cost int default 1)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_day_limit int; v_min_limit int; v_day_used int; v_min_used int;
begin
  select daily_limit, per_minute_limit into v_day_limit, v_min_limit
    from public.data_providers where id = p_provider and is_enabled;
  if not found then return false; end if;

  insert into public.provider_quota_usage as q (provider_id, window_type, window_start, used)
    values (p_provider, 'day', date_trunc('day', now() at time zone 'utc'), p_cost)
    on conflict (provider_id, window_type, window_start) do update set used = q.used + p_cost
    returning used into v_day_used;
  insert into public.provider_quota_usage as q (provider_id, window_type, window_start, used)
    values (p_provider, 'minute', date_trunc('minute', now()), p_cost)
    on conflict (provider_id, window_type, window_start) do update set used = q.used + p_cost
    returning used into v_min_used;

  if (v_day_limit is not null and v_day_used > v_day_limit)
     or (v_min_limit is not null and v_min_used > v_min_limit) then
    raise exception 'QUOTA_EXHAUSTED';  -- a tranzakció visszagördül, így a számláló sem nő
  end if;
  return true;
end; $$;
revoke all on function public.consume_provider_quota(text, int) from public, anon, authenticated;
```

> **Végleges forma (Phase 06, T-06-03, 2026-12-19):** `supabase/migrations/20261219180324_provider_quota.sql`. Eltérések a fenti vázlattól:
>
> 1. **`false` visszatérés kivétel helyett.** Mindkét ablak növelése egy belső alblokkban történik. Ha bármelyik túllépné a keretet, az alblokk mindkét növelést visszagördíti. A hívó (registry) így nem hibát kap, hanem `false`-t, és a számlálók nem nőnek.
> 2. **Feltételes upsert:** `on conflict … do update … where q.used + excluded.used <= limit`. A sorzár miatt a párhuzamos hívások sorba állnak. Ellenőrizve: 30 egyidejű hívásból 5-ös keretnél pontosan 5 ment át.
> 3. **UTC-ablak: `date_trunc('day', now(), 'UTC')`.** A vázlat `date_trunc('day', now() at time zone 'utc')` kifejezése időzóna nélküli értéket ad. Ezt a `timestamptz` oszlop a munkamenet időzónája szerint értelmezi, így Budapest időzónájú munkamenetben a nap 23:00 UTC-kor kezdődne. Ezt PostgreSQL 17-en ellenőriztük.
> 4. **`security invoker`** (nem `security definer`): csak a `service_role` kap `execute` jogot, és a saját jogával fut.
> 5. A `p_cost < 1` értékre hibát dob (`22023`). A NULL keret „nincs korlát”, de a felhasználás ilyenkor is számolódik. A szolgáltató egy napnál régebbi percablak-sorait a függvény menet közben törli.
>
> Teszt: `supabase/tests/quota.test.sql` (24 állítás).

`updated_at` mező automatikus frissítése: közös `set_updated_at()` trigger.

## 9. Migrációs terv

Migrációs fájl létrehozása: `npx supabase migration new <név>` (időbélyeges fájl a `supabase/migrations/` mappában).

| # | Fázis | Migráció neve | Tartalom |
|---|---|---|---|
| M01 | 04 | `core_profiles` | `currencies` + 16 pénznem (referenciaadat), `profiles`, `handle_new_user`, `set_updated_at`, RLS + kifejezett jogosultságok – **kész** (`20261219144959_core_profiles.sql`). A `pgcrypto` nem kell (a `gen_random_uuid()` beépített), enum nem kellett |
| M02 | 06 | `market_data` | `exchanges`, `provider_exchange_codes`, `data_providers`, `instruments`, `instrument_identifiers`, `listings`, `provider_symbols`, `stock_details`, `stock_key_stats`, `market_quotes`, `historical_prices`, kimutatások, `dividends`, `stock_splits`, `fx_rates`, `data_update_logs`, `provider_quota_usage`, `instrument_views`, RLS + referenciaadat (27 tőzsde, 8 szolgáltató, 78 tőzsdekód-megfeleltetés) – **kész** (`20261219175555_market_data.sql`, pgTAP: `rls_market_data.test.sql`). A `consume_provider_quota()` külön migrációban jön (T-06-03) |
| M02b | 06 | `provider_quota` | `consume_provider_quota()` – **kész** (`20261219180324_provider_quota.sql`, T-06-03) |
| M02e | 07 | `balance_sheet_current_debt_parts` | `balance_sheets.commercial_paper`, `current_portion_long_term_debt` (a `DebtCurrent` összetevői; az összeget a domain számolja, S-19) – **kész** (`20261220140000_balance_sheet_current_debt_parts.sql`, T-07-15) |
| M02d | 07 | `stock_split_checks` | A felosztástörténet lekérésének ténye instrumentumonként (`provider_id`, `fetched_at`, `data_quality`, `split_count`), hogy felosztás nélkül se kérjük le minden frissítéskor; RLS: az authenticated olvas – **kész** (`20261220120000_stock_split_checks.sql`, pgTAP: `stock_split_checks.test.sql`, T-07-14, ADR-0019) |
| M02c | 06 | `statement_line_sources` | `line_sources jsonb` a három kimutatás-táblán (sor → forráscímke, NFR-02) – **kész** (`20261219203314_statement_line_sources.sql`, T-06-11) |
| M03 | 08 | `dcf_scenarios` | `dcf_scenarios`, RLS |
| M04 | 09 | `etf_data` | `etf_details`, `etf_metric_snapshots`, `etf_holdings_snapshots`, `etf_holdings`, `etf_allocations`, RLS |
| M05 | 10 | `ai_analyses` | `ai_analyses`, RLS |
| M06 | 11 | `portfolio` | `portfolios`, `portfolio_transactions`, `watchlists`, `watchlist_items`, RLS |

**Referenciaadat – a migrációkban** ([ADR-0014](adr/ADR-0014-reference-data-in-migrations.md)), mert a `seed.sql` élesben nem fut le: pénznemek (M01: HUF, EUR, USD, GBP, GBX, CHF, JPY, SEK, NOK, DKK, PLN, CZK, CAD, AUD, HKD, CNY), fő tőzsdék MIC-kel
(M02: XNYS, XNAS, XLON, XETR, XPAR, XAMS, XMIL, XSWX, XBUD, XWBO, XSTO, XCSE, XHEL, XTKS, XHKG, XTSE, XASX…), adatszolgáltatók (M02).
**Seed** (`supabase/seed.sql`): csak helyi fejlesztési tesztadat.

**Típusgenerálás:** `npm run db:types` (= `supabase gen types typescript --local > src/infrastructure/db/database.types.ts`).

## 10. Mentés és visszaállítás

- Helyi fejlesztés: `npx supabase db reset` újraépíti a sémát a migrációkból + seedből (helyi adat törlődik!).
- Éles (Free plan): rendszeres, kézi mentés `npx supabase db dump` paranccsal (séma + adat külön fájlba), a dump **nem** kerül Gitbe. Részletek: [12_DEPLOYMENT.md](12_DEPLOYMENT.md).
- A portfólióadat (tranzakciók) CSV-exportja a felületről is elérhető (Phase 11, ajánlott).
