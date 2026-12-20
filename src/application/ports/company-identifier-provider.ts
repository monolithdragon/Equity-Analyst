import type { ProviderId } from '@/domain/shared/data-point';
import type { ProviderResult } from './provider-result';

/** Egy kibocsátó hatósági azonosítója a tickere alapján (pl. SEC: ticker → CIK). */
export interface CompanyIdentity {
  readonly name: string;
  readonly ticker: string;
  /** SEC Central Index Key, 10 jegyre nullákkal kitöltve (pl. `0000320193`). */
  readonly cik: string;
  /** ISO 10383 MIC; `null`, ha a forrás tőzsdéje nem képezhető le (pl. OTC). */
  readonly exchangeMic: string | null;
}

export interface CompanyIdentifierProvider {
  readonly id: ProviderId;
  findByTicker(ticker: string): Promise<ProviderResult<CompanyIdentity>>;
  /**
   * A hatósági lista cégneve PONTOSAN egyezik a megadott hivatalos névvel (csak formai normalizálás: kis/nagybetű,
   * írásjel). Csak akkor ad találatot, ha a név egyetlen kibocsátóhoz tartozik; különben `NOT_FOUND`.
   */
  findByLegalName(legalName: string): Promise<ProviderResult<CompanyIdentity>>;
}
