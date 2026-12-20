import type { FixtureRoute } from './fixture-fetch';

/**
 * A fixture mód útvonaltáblája: melyik kérésre melyik rögzített valódi válasz jár (a fájlok a szolgáltatók
 * `__fixtures__` mappáiban; 2026-12-19/20). A lefedett forgatókönyvek: „SAP” / „AAPL” / ISIN keresés,
 * SAP (Xetra) és AAPL (Nasdaq) hozzáadása és frissítése, OTP (ESEF) kimutatásai, EUR-bázisú devizaárfolyam.
 */
const dir = (provider: string) => `src/infrastructure/providers/${provider}/__fixtures__`;

const param = (url: URL, name: string) => url.searchParams.get(name);
const upper = (value: string | null) => (value ?? '').trim().toUpperCase();

function route(
  name: string,
  file: string,
  host: string,
  path: string,
  params: Readonly<Record<string, string>> = {},
): FixtureRoute {
  return {
    name,
    file,
    matches: (url) =>
      url.hostname === host &&
      url.pathname === path &&
      Object.entries(params).every(
        ([key, value]) => upper(param(url, key)) === value.toUpperCase(),
      ),
  };
}

/** A Frankfurter-fixture csak a kért pénznemeket adja vissza (a normalizáló a nem kértet hibának veszi). */
function frankfurter(name: string, file: string, base: string, provider: string): FixtureRoute {
  return {
    ...route(name, file, 'api.frankfurter.dev', '/v2/rates', { base, providers: provider }),
    transform: (json, url) => {
      const quotes = new Set(upper(param(url, 'quotes')).split(','));
      return Array.isArray(json)
        ? json.filter((row: { quote?: string }) => quotes.has(row.quote ?? ''))
        : json;
    },
  };
}

function openFigiMapping(name: string, file: string, isin: string): FixtureRoute {
  return {
    name,
    file,
    matches: (url, body) =>
      url.hostname === 'api.openfigi.com' &&
      url.pathname === '/v3/mapping' &&
      Array.isArray(body) &&
      upper((body[0] as { idValue?: string } | undefined)?.idValue ?? null) === isin,
  };
}

const AV = 'www.alphavantage.co';
const av = (name: string, file: string, fn: string, subject: Record<string, string>) =>
  route(name, `${dir('alpha-vantage')}/${file}`, AV, '/query', { function: fn, ...subject });

const FMP = 'financialmodelingprep.com';
const fmp = (name: string, file: string, endpoint: string, params: Record<string, string>) =>
  route(name, `${dir('fmp')}/${file}`, FMP, `/stable/${endpoint}`, params);

const TD = 'api.twelvedata.com';
const OTP_LEI = '529900W3MOO00A18X956';

export const FIXTURE_ROUTES: readonly FixtureRoute[] = [
  // --- Deviza ---
  frankfurter('frankfurter-ecb', `${dir('frankfurter')}/rates-ecb-eur-latest.json`, 'EUR', 'ECB'),
  frankfurter('frankfurter-mnb', `${dir('frankfurter')}/rates-mnb-huf-latest.json`, 'HUF', 'MNB'),

  // --- OpenFIGI ---
  openFigiMapping(
    'openfigi-isin-aapl',
    `${dir('openfigi')}/mapping-isin-aapl.json`,
    'US0378331005',
  ),
  openFigiMapping('openfigi-isin-sap', `${dir('openfigi')}/mapping-isin-sap.json`, 'DE0007164600'),
  openFigiMapping(
    'openfigi-isin-vwce',
    `${dir('openfigi')}/mapping-isin-vwce.json`,
    'IE00BK5BQT80',
  ),
  {
    name: 'openfigi-search-sap',
    file: `${dir('openfigi')}/search-sap.json`,
    matches: (url, body) =>
      url.hostname === 'api.openfigi.com' &&
      url.pathname === '/v3/search' &&
      upper((body as { query?: string } | null)?.query ?? null) === 'SAP',
  },

  // --- Twelve Data ---
  route(
    'twelve-data-search-sap',
    `${dir('twelve-data')}/symbol-search-sap.json`,
    TD,
    '/symbol_search',
    { symbol: 'SAP' },
  ),
  route('twelve-data-quote-aapl', `${dir('twelve-data')}/quote-aapl.json`, TD, '/quote', {
    symbol: 'AAPL',
  }),
  route(
    'twelve-data-series-aapl',
    `${dir('twelve-data')}/time-series-aapl-demo.json`,
    TD,
    '/time_series',
    { symbol: 'AAPL' },
  ),

  // --- Alpha Vantage ---
  av('av-search-sap', 'search-sap.json', 'SYMBOL_SEARCH', { keywords: 'SAP' }),
  av('av-search-vwce', 'search-vwce.json', 'SYMBOL_SEARCH', { keywords: 'VWCE' }),
  av('av-search-otp', 'search-otp-bank.json', 'SYMBOL_SEARCH', { keywords: 'OTP Bank' }),
  av('av-quote-sap', 'quote-sap-dex.json', 'GLOBAL_QUOTE', { symbol: 'SAP.DEX' }),
  av('av-quote-cspx', 'quote-cspx-lon.json', 'GLOBAL_QUOTE', { symbol: 'CSPX.LON' }),
  av('av-daily-sap', 'daily-sap-dex.json', 'TIME_SERIES_DAILY', { symbol: 'SAP.DEX' }),
  av('av-weekly-sap', 'weekly-sap-dex.json', 'TIME_SERIES_WEEKLY', { symbol: 'SAP.DEX' }),
  av('av-dividends-aapl', 'dividends-aapl.json', 'DIVIDENDS', { symbol: 'AAPL' }),
  av('av-etf-spy', 'etf-profile-spy.json', 'ETF_PROFILE', { symbol: 'SPY' }),
  av('av-income-sap', 'income-statement-sap.json', 'INCOME_STATEMENT', { symbol: 'SAP' }),
  av('av-income-ibm', 'income-statement-ibm-demo.json', 'INCOME_STATEMENT', { symbol: 'IBM' }),
  av('av-balance-ibm', 'balance-sheet-ibm-demo.json', 'BALANCE_SHEET', { symbol: 'IBM' }),
  av('av-cash-ibm', 'cash-flow-ibm-demo.json', 'CASH_FLOW', { symbol: 'IBM' }),

  // --- FMP ---
  fmp('fmp-search-symbol-sap', 'search-symbol-sap.json', 'search-symbol', { query: 'SAP' }),
  fmp('fmp-search-name-sap', 'search-name-sap.json', 'search-name', { query: 'SAP' }),
  fmp('fmp-quote-aapl', 'quote-aapl.json', 'quote', { symbol: 'AAPL' }),
  fmp('fmp-quote-spy', 'quote-spy.json', 'quote', { symbol: 'SPY' }),
  fmp('fmp-eod-aapl', 'eod-aapl.json', 'historical-price-eod/full', { symbol: 'AAPL' }),
  fmp('fmp-dividends-aapl', 'dividends-aapl.json', 'dividends', { symbol: 'AAPL' }),
  fmp('fmp-income-aapl', 'income-statement-aapl.json', 'income-statement', {
    symbol: 'AAPL',
    period: 'annual',
  }),
  fmp('fmp-balance-aapl', 'balance-sheet-statement-aapl.json', 'balance-sheet-statement', {
    symbol: 'AAPL',
    period: 'annual',
  }),
  fmp('fmp-cash-aapl', 'cash-flow-statement-aapl.json', 'cash-flow-statement', {
    symbol: 'AAPL',
    period: 'annual',
  }),

  // --- SEC EDGAR ---
  route(
    'sec-tickers',
    `${dir('sec-edgar')}/company-tickers-exchange.json`,
    'www.sec.gov',
    '/files/company_tickers_exchange.json',
  ),
  route(
    'sec-facts-aapl',
    `${dir('sec-edgar')}/companyfacts-aapl.json`,
    'data.sec.gov',
    '/api/xbrl/companyfacts/CIK0000320193.json',
  ),
  route(
    'sec-facts-sap',
    `${dir('sec-edgar')}/companyfacts-sap.json`,
    'data.sec.gov',
    '/api/xbrl/companyfacts/CIK0001000184.json',
  ),

  // --- filings.xbrl.org (OTP) és GLEIF ---
  route(
    'xbrl-otp-filings',
    `${dir('xbrl-filings')}/otp-filings.json`,
    'filings.xbrl.org',
    `/api/entities/${OTP_LEI}/filings`,
  ),
  route(
    'xbrl-otp-2025',
    `${dir('xbrl-filings')}/otp-2025-en.json`,
    'filings.xbrl.org',
    `/${OTP_LEI}/2025-12-31/ESEF/HU/0/${OTP_LEI}-2025-12-31-1-en.json`,
  ),
  route(
    'xbrl-otp-2024',
    `${dir('xbrl-filings')}/otp-2024-en.json`,
    'filings.xbrl.org',
    `/${OTP_LEI}/2024-12-31/ESEF/HU/1/${OTP_LEI}-2024-12-31-0-en.json`,
  ),
  {
    name: 'xbrl-entity-otp',
    file: `${dir('xbrl-filings')}/entities-name-otp.json`,
    matches: (url) =>
      url.hostname === 'filings.xbrl.org' &&
      url.pathname === '/api/entities' &&
      param(url, 'filter[name]') === 'OTP Bank Nyrt.',
  },
  route(
    'gleif-isin-sap',
    `${dir('gleif')}/lei-records-isin-sap.json`,
    'api.gleif.org',
    '/api/v1/lei-records',
    { 'filter[isin]': 'DE0007164600' },
  ),
  route(
    'gleif-isin-otp',
    `${dir('gleif')}/lei-records-isin-otp-empty.json`,
    'api.gleif.org',
    '/api/v1/lei-records',
    { 'filter[isin]': 'HU0000061726' },
  ),
  route(
    'gleif-name-otp-bank-hu',
    `${dir('gleif')}/lei-records-name-otp-bank-hu.json`,
    'api.gleif.org',
    '/api/v1/lei-records',
    { 'filter[entity.names]': 'OTP BANK', 'filter[entity.legalAddress.country]': 'HU' },
  ),
];
