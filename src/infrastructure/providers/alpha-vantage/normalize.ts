import type {
  EtfHolding,
  EtfHoldingsSnapshot,
  EtfProfile,
} from '@/application/ports/etf-data-provider';
import type { InstrumentCandidate } from '@/application/ports/instrument-search-provider';
import type {
  DividendEvent,
  PriceBar,
  PriceRange,
  Quote,
  SplitEvent,
} from '@/application/ports/market-data-provider';
import type { ProviderErrorCode } from '@/application/ports/provider-result';
import type { CurrencyCode } from '@/domain/shared/currency';
import { D, type Dec, dec } from '@/domain/shared/decimal';
import { type IsoDate, isIsoDate } from '@/domain/shared/period';
import { toCurrencyCode } from '@/infrastructure/providers/shared/currency-input';
import { toDecimalInput } from '@/infrastructure/providers/shared/decimal-input';
import { splitSymbol } from './client';
import type { AvBar, SymbolMatch } from './schemas';

/** `"None"`, üres vagy nem szám → `null` (soha nem 0). */
export function avDecimal(value: string | undefined): Dec | null {
  const text = toDecimalInput(value);
  return text === null ? null : dec(text);
}

const avDate = (value: string | undefined): IsoDate | null =>
  value && isIsoDate(value) ? value : null;

// ---------------------------------------------------------------------------------------------
// Üzenetválaszok (HTTP 200)
// ---------------------------------------------------------------------------------------------

const RATE_LIMIT_HINT = /rate limit|requests per day|sparingly|per second|call frequency/i;
const PREMIUM_HINT = /premium endpoint|premium (function|feature)/i;

/**
 * `Information` / `Note` → `RATE_LIMITED` (túl sűrű hívás vagy napi keret); ha csak a prémium végpontra utal,
 * `UNSUPPORTED`. `Error Message` → `NOT_FOUND` (az AV így jelzi az ismeretlen szimbólumot is, pl. `OTP.BUD`).
 */
export function classifyMessage(message: {
  kind: 'information' | 'note' | 'error';
  text: string;
}): ProviderErrorCode {
  if (message.kind === 'error') return 'NOT_FOUND';
  if (PREMIUM_HINT.test(message.text) && !RATE_LIMIT_HINT.test(message.text)) return 'UNSUPPORTED';
  return 'RATE_LIMITED';
}

// ---------------------------------------------------------------------------------------------
// Keresés
// ---------------------------------------------------------------------------------------------

const MATCH_TYPES: Readonly<Record<string, 'stock' | 'etf'>> = { Equity: 'stock', ETF: 'etf' };

/**
 * SYMBOL_SEARCH találatok → jelöltek. Utótagos szimbólumnál a tőzsde a `provider_exchange_codes`
 * `alpha_vantage` soraiból (pl. `DEX` → `XETR`); ismeretlen utótag (pl. `.SAO`) → kimarad.
 * Utótag nélkül USA-jegyzés, de a pontos tőzsde nem ismert → `exchangeMic: null` (más forrás pótolja).
 */
export function normalizeSearch(
  matches: readonly SymbolMatch[],
  exchangeCodes: ReadonlyMap<string, string>,
): InstrumentCandidate[] {
  const candidates: InstrumentCandidate[] = [];
  for (const match of matches) {
    const instrumentType = MATCH_TYPES[match['3. type']];
    const providerSymbol = match['1. symbol'].trim();
    if (!instrumentType || providerSymbol.length === 0) continue;
    const { ticker, suffix } = splitSymbol(providerSymbol);
    const exchangeMic = suffix === null ? null : (exchangeCodes.get(suffix) ?? undefined);
    if (exchangeMic === undefined) continue;
    candidates.push({
      name: match['2. name'].trim() || ticker,
      symbol: ticker,
      exchangeMic,
      tradingCurrency: toCurrencyCode(match['8. currency']),
      instrumentType,
      isin: null,
      figi: null,
      shareClassFigi: null,
      providerSymbol,
    });
  }
  return candidates;
}

// ---------------------------------------------------------------------------------------------
// Árfolyam, idősor, osztalék
// ---------------------------------------------------------------------------------------------

/** GLOBAL_QUOTE → `Quote`. Az ingyenes kulcs napvégi adatot ad; a pénznemet a jegyzés adja (az AV nem közli). */
export function normalizeQuote(
  quote: { '05. price': string; '07. latest trading day': string; '08. previous close'?: string },
  currency: CurrencyCode,
): Quote | null {
  const price = avDecimal(quote['05. price']);
  const day = avDate(quote['07. latest trading day']);
  if (!price || price.isNegative() || !day) return null;
  return {
    price,
    previousClose: avDecimal(quote['08. previous close']),
    currency,
    quoteTime: `${day}T00:00:00.000Z`,
    delay: 'end_of_day',
  };
}

/** Idősor → a tartományba eső napok, időrendben. Hibás sor kimarad; a záróár kötelező. Az igazított ár nincs (prémium). */
export function normalizeBars(
  bars: Readonly<Record<string, AvBar>>,
  range: PriceRange,
): PriceBar[] {
  const result: PriceBar[] = [];
  for (const [date, bar] of Object.entries(bars)) {
    if (!isIsoDate(date) || date < range.from || date > range.to) continue;
    const close = avDecimal(bar['4. close']);
    if (!close || close.isNegative()) continue;
    result.push({
      date,
      open: avDecimal(bar['1. open']),
      high: avDecimal(bar['2. high']),
      low: avDecimal(bar['3. low']),
      close,
      adjustedClose: null,
      volume: avDecimal(bar['5. volume']),
    });
  }
  return result.sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * DIVIDENDS → események. Az összeg az AV szerint NEM igazított a későbbi splitekre (pl. AAPL 2016: 0.57);
 * az igazítás a domain feladata. A pénznem a jegyzésé. Nem pozitív összeg vagy hibás dátum → kimarad.
 */
export function normalizeDividends(
  rows: readonly { ex_dividend_date: string; payment_date?: string; amount: string }[],
  currency: CurrencyCode,
): DividendEvent[] {
  const events: DividendEvent[] = [];
  for (const row of rows) {
    const exDate = avDate(row.ex_dividend_date);
    const amount = avDecimal(row.amount);
    if (!exDate || !amount || !amount.isPositive() || amount.isZero()) continue;
    events.push({
      exDate,
      payDate: avDate(row.payment_date),
      amount,
      currency,
      dividendType: 'regular',
    });
  }
  return events.sort((a, b) => b.exDate.localeCompare(a.exDate));
}

/**
 * SPLITS → felosztási események (`ratioFrom` = 1, `ratioTo` = a szorzó). Nem pozitív szorzó vagy hibás dátum → kimarad.
 * Az AV a leválás miatti árigazítást is „split”-ként adja (pl. IBM 2021: 1.046) – a szűrés a domainben történik (X-16).
 */
export function normalizeSplits(
  rows: readonly { effective_date: string; split_factor: string }[],
): SplitEvent[] {
  const events: SplitEvent[] = [];
  for (const row of rows) {
    const effectiveDate = avDate(row.effective_date);
    const factor = avDecimal(row.split_factor);
    if (!effectiveDate || !factor || !factor.isPositive() || factor.isZero()) continue;
    events.push({ effectiveDate, ratioFrom: new D(1), ratioTo: factor });
  }
  return events.sort((a, b) => a.effectiveDate.localeCompare(b.effectiveDate));
}

// ---------------------------------------------------------------------------------------------
// ETF
// ---------------------------------------------------------------------------------------------

/** ETF_PROFILE → `EtfProfile`. Csak a TER-t adja (törtként: 0.000945 = 0,0945%); a többi mező `null` / `unknown`. */
export function normalizeEtfProfile(profile: { net_expense_ratio: string }): EtfProfile {
  return {
    name: null,
    issuer: null,
    domicileCountry: null,
    baseCurrency: null,
    benchmarkName: null,
    ter: avDecimal(profile.net_expense_ratio),
    distributionPolicy: 'unknown',
    replicationMethod: 'unknown',
  };
}

/** ETF_PROFILE holdings → pillanatkép (súly törtként). A dátum a `last_updated` napja. */
export function normalizeEtfHoldings(profile: {
  last_updated: string;
  holdings: readonly { symbol: string; description: string; weight: string }[];
}): EtfHoldingsSnapshot | null {
  const asOfDate = avDate(profile.last_updated.slice(0, 10));
  if (!asOfDate) return null;
  const holdings: EtfHolding[] = [];
  for (const holding of profile.holdings) {
    const weight = avDecimal(holding.weight);
    if (!weight || weight.isNegative()) continue;
    const ticker = holding.symbol.trim();
    holdings.push({
      name: holding.description.trim() || ticker,
      ticker: ticker.length > 0 && ticker !== 'n/a' ? ticker : null,
      isin: null,
      weight,
      sector: null,
      countryCode: null,
    });
  }
  return holdings.length > 0 ? { asOfDate, holdings } : null;
}
