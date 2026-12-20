import type { InstrumentCandidate } from '@/application/ports/instrument-search-provider';
import type { FigiRecord } from './schemas';

/**
 * OpenFIGI `securityType` → belső instrumentumtípus. Ami nincs itt (pl. `SINGLE STOCK FUTURE`, `CEDEAR`,
 * `Mutual Fund`), azt az alkalmazás nem kezeli, ezért kimarad.
 */
const SECURITY_TYPES: Readonly<Record<string, 'stock' | 'etf'>> = {
  'Common Stock': 'stock',
  ADR: 'stock',
  GDR: 'stock',
  REIT: 'stock',
  ETP: 'etf',
};

export interface NormalizeFigiOptions {
  /** OpenFIGI `exchCode` → MIC (a `provider_exchange_codes` táblából). */
  readonly exchangeCodes: ReadonlyMap<string, string>;
  /** ISIN szerinti keresésnél a keresett ISIN (a sorok nem tartalmazzák); egyébként `null`. */
  readonly isin: string | null;
}

/**
 * OpenFIGI-sorok → jegyzésjelöltek. Csak a kezelt típusú, leképezhető tőzsdekódú, tickerrel rendelkező sorok
 * maradnak (az összevont kódok – pl. `US`, `GR` – és az ismeretlen helyszínek kimaradnak). Ugyanaz a
 * (MIC, ticker) pár csak egyszer szerepel (pl. a SIX `SE` és `SW` kódja). A pénznem mindig `null`.
 */
export function normalizeFigiRecords(
  records: readonly FigiRecord[],
  options: NormalizeFigiOptions,
): InstrumentCandidate[] {
  const seen = new Set<string>();
  const candidates: InstrumentCandidate[] = [];

  for (const record of records) {
    const instrumentType = record.securityType ? SECURITY_TYPES[record.securityType] : undefined;
    const ticker = record.ticker?.trim();
    const mic = record.exchCode ? options.exchangeCodes.get(record.exchCode) : undefined;
    if (!instrumentType || !ticker || !mic) continue;

    const key = `${mic}:${ticker}`;
    if (seen.has(key)) continue;
    seen.add(key);

    candidates.push({
      name: record.name?.trim() || ticker,
      symbol: ticker,
      exchangeMic: mic,
      tradingCurrency: null,
      instrumentType,
      isin: options.isin,
      figi: record.figi,
      shareClassFigi: record.shareClassFIGI,
      providerSymbol: record.figi,
    });
  }

  return candidates;
}
