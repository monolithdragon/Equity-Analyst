import type { CurrencyCode } from '@/domain/shared/currency';
import type { ProviderId } from '@/domain/shared/data-point';
import type { ProviderResult } from './provider-result';

/**
 * Keresési találat egy szolgáltatótól, normalizálva: egy instrumentum egy tőzsdei jegyzése.
 * A hiányzó mező `null` (pl. az OpenFIGI pénznemet nem ad → a registry egy másik forrásból pótolja).
 */
export interface InstrumentCandidate {
  readonly name: string;
  /** Tőzsdei ticker (pl. `SAP`). */
  readonly symbol: string;
  /** ISO 10383 MIC (pl. `XETR`); `null`, ha a szolgáltató tőzsdekódja nem képezhető le. */
  readonly exchangeMic: string | null;
  readonly tradingCurrency: CurrencyCode | null;
  readonly instrumentType: 'stock' | 'etf' | null;
  readonly isin: string | null;
  /** Jegyzésszintű FIGI (pl. `BBG000BG7GX2` = SAP a Xetrán). */
  readonly figi: string | null;
  /** Részvényosztály-szintű FIGI: ugyanaz minden tőzsdén → ez fogja össze egy instrumentum jegyzéseit. */
  readonly shareClassFigi: string | null;
  /** A szolgáltató saját azonosítója a jegyzésre (pl. Alpha Vantage `SAP.DEX`, OpenFIGI: a FIGI). */
  readonly providerSymbol: string;
}

export interface InstrumentSearchProvider {
  readonly id: ProviderId;
  search(query: string, signal?: AbortSignal): Promise<ProviderResult<InstrumentCandidate[]>>;
}
