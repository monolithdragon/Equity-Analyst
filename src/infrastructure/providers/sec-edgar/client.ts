export const SEC_DATA_BASE_URL = 'https://data.sec.gov';
export const SEC_TICKERS_URL = 'https://www.sec.gov/files/company_tickers_exchange.json';

const CIK_LENGTH = 10;
const CIK_PATTERN = /^\d{1,10}$/;

/** CIK → 10 jegyű, nullákkal kitöltött alak (a SEC URL-formája); érvénytelen bemenetnél `null`. */
export function padCik(cik: string | number): string | null {
  const text = String(cik).trim();
  if (!CIK_PATTERN.test(text) || Number(text) === 0) return null;
  return text.padStart(CIK_LENGTH, '0');
}

export function companyFactsUrl(paddedCik: string, baseUrl: string = SEC_DATA_BASE_URL): URL {
  return new URL(`${baseUrl}/api/xbrl/companyfacts/CIK${paddedCik}.json`);
}

/**
 * A SEC kötelező fejléce: `User-Agent: <alkalmazás> <kapcsolattartó e-mail>` (SEC_USER_AGENT).
 * Az érték csak a fejlécbe kerül; a `fetchJson` naplója csak az URL-t (origin + útvonal) írja ki.
 */
export function secHeaders(userAgent: string): Record<string, string> {
  return { 'User-Agent': userAgent, Accept: 'application/json' };
}
