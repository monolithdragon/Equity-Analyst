/** Szolgáltató-azonosító → megjelenített név (a forrásjelöléshez). */
const PROVIDER_LABELS: Readonly<Record<string, string>> = {
  sec_edgar: 'SEC EDGAR',
  xbrl_filings: 'filings.xbrl.org (ESEF)',
  openfigi: 'OpenFIGI',
  gleif: 'GLEIF',
  frankfurter: 'Frankfurter (ECB)',
  twelve_data: 'Twelve Data',
  fmp: 'Financial Modeling Prep',
  alpha_vantage: 'Alpha Vantage',
};

export function providerLabel(providerId: string): string {
  return PROVIDER_LABELS[providerId] ?? providerId;
}

/** Az adatminőségi szint magyarázata (docs/07_DATA_SOURCES.md 2. fejezet). */
export const QUALITY_LABELS: Readonly<Record<string, string>> = {
  A: 'A – hivatalos bejelentés',
  B: 'B – aggregátor',
  C: 'C – kibocsátói fájl',
  D: 'D – kézi bevitel',
};
