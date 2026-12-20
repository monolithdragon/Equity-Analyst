import type { InstrumentCandidate } from '@/application/ports/instrument-search-provider';
import type { PriceBar, PriceRange } from '@/application/ports/market-data-provider';
import type { ProviderErrorCode } from '@/application/ports/provider-result';
import { type Dec, dec } from '@/domain/shared/decimal';
import { isIsoDate } from '@/domain/shared/period';
import { toCurrencyCode } from '@/infrastructure/providers/shared/currency-input';
import { toDecimalInput } from '@/infrastructure/providers/shared/decimal-input';
import type { TdBar, TdSearchRow } from './schemas';

export const tdDecimal = (value: string | undefined): Dec | null => {
  const text = toDecimalInput(value);
  return text === null ? null : dec(text);
};

/** A Twelve Data szimbóluma a saját MIC-jével együtt egyedi: `SAP:XETR`, `AAPL:XNGS`. */
export function toProviderSymbol(symbol: string, micCode: string): string {
  return `${symbol}:${micCode}`;
}

export function fromProviderSymbol(
  providerSymbol: string,
): { symbol: string; micCode: string } | null {
  const index = providerSymbol.lastIndexOf(':');
  if (index <= 0 || index === providerSymbol.length - 1) return null;
  return { symbol: providerSymbol.slice(0, index), micCode: providerSymbol.slice(index + 1) };
}

const INSTRUMENT_TYPES: Readonly<Record<string, 'stock' | 'etf'>> = {
  'Common Stock': 'stock',
  'American Depositary Receipt': 'stock',
  'Global Depositary Receipt': 'stock',
  'Depositary Receipt': 'stock',
  REIT: 'stock',
  ETF: 'etf',
};

/**
 * `symbol_search` → jelöltek. A Twelve Data MIC-et ad (szegmens-MIC-et is, pl. XNGS); a belső MIC a
 * `provider_exchange_codes` `twelve_data` soraiból (XNGS → XNAS). Ismeretlen MIC, nem kezelt típus (Unit,
 * Mutual Fund …) → kimarad. A pénznem a közös normalizálóval (`ZAc` → nem támogatott → `null`).
 */
export function normalizeTdSearch(
  rows: readonly TdSearchRow[],
  exchangeCodes: ReadonlyMap<string, string>,
): InstrumentCandidate[] {
  const candidates: InstrumentCandidate[] = [];
  for (const row of rows) {
    const instrumentType = INSTRUMENT_TYPES[row.instrument_type];
    const exchangeMic = exchangeCodes.get(row.mic_code);
    const symbol = row.symbol.trim();
    if (!instrumentType || !exchangeMic || symbol.length === 0) continue;
    candidates.push({
      name: row.instrument_name.trim() || symbol,
      symbol,
      exchangeMic,
      tradingCurrency: toCurrencyCode(row.currency),
      instrumentType,
      isin: null,
      figi: null,
      shareClassFigi: null,
      providerSymbol: toProviderSymbol(symbol, row.mic_code),
    });
  }
  return candidates;
}

export function normalizeTdBars(values: readonly TdBar[], range: PriceRange): PriceBar[] {
  const bars: PriceBar[] = [];
  for (const value of values) {
    if (!isIsoDate(value.datetime) || value.datetime < range.from || value.datetime > range.to)
      continue;
    const close = tdDecimal(value.close);
    if (!close || close.isNegative()) continue;
    bars.push({
      date: value.datetime,
      open: tdDecimal(value.open),
      high: tdDecimal(value.high),
      low: tdDecimal(value.low),
      close,
      adjustedClose: null,
      volume: tdDecimal(value.volume),
    });
  }
  return bars.sort((a, b) => a.date.localeCompare(b.date));
}

const PLAN_HINT = /plan|upgrad|subscription/i;

/** Hibatörzs → szolgáltatói hibakód. A csomag-korlát (pl. „Grow or Venture plan”) `UNSUPPORTED`. */
export function classifyTdError(code: number, message: string): ProviderErrorCode {
  if (code === 429) return 'RATE_LIMITED';
  if (PLAN_HINT.test(message)) return 'UNSUPPORTED';
  if (code === 400 || code === 404) return 'NOT_FOUND';
  return 'UPSTREAM_ERROR';
}
