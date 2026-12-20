-- =====================================================================
-- M02e – a rövid lejáratú adósság összetevői (Phase 07, T-07-15)
-- Egyes kibocsátók (pl. Apple) nem közlik az összesített `DebtCurrent`-et, hanem két sorban:
-- kereskedelmi papír (`CommercialPaper`) és a hosszú lejáratú adósság rövid lejáratú része (`LongTermDebtCurrent`).
-- A normalizáló nem ad össze (xbrl-line-mapping.ts) – az összeget a domain számolja (S-19, közölt érték az elsődleges).
-- Új migráció, mert a lefuttatott M02 nem szerkeszthető.
-- =====================================================================

alter table public.balance_sheets
  add column commercial_paper numeric,
  add column current_portion_long_term_debt numeric;

comment on column public.balance_sheets.commercial_paper is
  'Kereskedelmi papír (rövid lejáratú adósság része), us-gaap:CommercialPaper.';
comment on column public.balance_sheets.current_portion_long_term_debt is
  'A hosszú lejáratú adósság egy éven belül esedékes része, us-gaap:LongTermDebtCurrent.';
