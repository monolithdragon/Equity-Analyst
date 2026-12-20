import type { ExchangeCodeMaps } from '@/infrastructure/db/repositories/exchange-code-repository';
import type { KnownProviderId } from './provider-catalog';

/** USA-tőzsdék (az FMP és a Twelve Data ingyenes kerete csak ezeket szolgálja ki). */
export const US_MICS: ReadonlySet<string> = new Set(['XNYS', 'XNAS', 'ARCX', 'XASE', 'BATS']);

export function isUsListing(exchangeMic: string): boolean {
  return US_MICS.has(exchangeMic);
}

/**
 * Jegyzés (MIC + ticker) → szolgáltatói szimbólumok, a szolgáltatók saját formátumában:
 * - Alpha Vantage: USA-ban a ticker; máshol `TICKER.UTÓTAG` (az utótag a `provider_exchange_codes` fordítottja, pl. XETR → DEX);
 * - Twelve Data: USA-ban a ticker; máshol `TICKER:MIC` (a TD a szabványos MIC-et használja);
 * - FMP: csak USA (az ingyenes keret másra 402-t ad) – a ticker.
 * Ahol a formátum nem képezhető, az a szolgáltató kimarad (a láncban `UNSUPPORTED`).
 */
export function deriveProviderSymbols(
  exchangeMic: string,
  symbol: string,
  exchangeCodes: ExchangeCodeMaps,
): Partial<Record<KnownProviderId, string>> {
  const ticker = symbol.trim();
  if (ticker.length === 0) return {};
  if (isUsListing(exchangeMic)) {
    return { alpha_vantage: ticker, twelve_data: ticker, fmp: ticker };
  }
  const result: Partial<Record<KnownProviderId, string>> = {
    twelve_data: `${ticker}:${exchangeMic}`,
  };
  for (const [suffix, mic] of exchangeCodes.get('alpha_vantage') ?? []) {
    if (mic === exchangeMic) {
      result.alpha_vantage = `${ticker}.${suffix}`;
      break;
    }
  }
  return result;
}
