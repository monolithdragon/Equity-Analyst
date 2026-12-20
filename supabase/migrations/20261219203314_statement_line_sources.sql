-- =====================================================================
-- M02c – statement_line_sources (Phase 06, T-06-11)
-- Visszakövethetőség (NFR-02): kimutatássoronként a forrás címkéje
-- (pl. {"revenue": "us-gaap:RevenueFromContractWithCustomerExcludingAssessedTax"}).
-- A `source_ref` (SEC accession number, ESEF-csomag hash) időszakonként marad.
-- Új migráció, mert a lefuttatott M02 nem szerkeszthető.
-- =====================================================================

alter table public.income_statements
  add column line_sources jsonb not null default '{}'::jsonb,
  add constraint income_statements_line_sources_object check (jsonb_typeof(line_sources) = 'object');

alter table public.balance_sheets
  add column line_sources jsonb not null default '{}'::jsonb,
  add constraint balance_sheets_line_sources_object check (jsonb_typeof(line_sources) = 'object');

alter table public.cash_flow_statements
  add column line_sources jsonb not null default '{}'::jsonb,
  add constraint cash_flow_statements_line_sources_object check (jsonb_typeof(line_sources) = 'object');

comment on column public.income_statements.line_sources is 'Sor → forráscímke (pl. us-gaap:Revenues); csak a kitöltött sorokhoz.';
comment on column public.balance_sheets.line_sources is 'Sor → forráscímke; csak a kitöltött sorokhoz.';
comment on column public.cash_flow_statements.line_sources is 'Sor → forráscímke; csak a kitöltött sorokhoz.';
