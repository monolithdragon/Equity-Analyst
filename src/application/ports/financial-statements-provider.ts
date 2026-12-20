import type { CurrencyCode } from '@/domain/shared/currency';
import type { ProviderId } from '@/domain/shared/data-point';
import type { Dec } from '@/domain/shared/decimal';
import type { IsoDate, Period, PeriodType } from '@/domain/shared/period';
import type { ProviderInstrumentRef } from './provider-refs';
import type { ProviderResult } from './provider-result';

export interface StatementRequest {
  readonly periodTypes: readonly PeriodType[];
  /** Legfeljebb ennyi időszak visszamenőleg időszaktípusonként. */
  readonly limit: number;
}

/**
 * Egy időszak normalizált kimutatássora: sorazonosító → érték (a hiányzó sor `null`).
 * A sorazonosítók a docs/05_DATABASE_DESIGN.md 5.6. fejezetének oszlopnevei; a pontos domain-modell
 * (`src/domain/financials/*`) a Phase 05–06-ban készül el, és ezt a lazább alakot váltja.
 */
export interface NormalizedStatementPeriod {
  readonly period: Period;
  readonly currency: CurrencyCode;
  readonly accountingStandard: 'US_GAAP' | 'IFRS' | 'OTHER' | 'UNKNOWN';
  /** Pl. SEC accession number (a legkésőbbi felhasznált bejelentésé), ESEF fájl-hash. */
  readonly sourceRef: string | null;
  /** A legkésőbbi felhasznált bejelentés dátuma. */
  readonly filedAt: IsoDate | null;
  /** Igaz, ha egy felhasznált érték egy későbbi bejelentésben módosult (a legújabbat vesszük át). */
  readonly isRestated: boolean;
  /** Visszakövethetőség (NFR-02): sorazonosító → a forrás címkéje (pl. `us-gaap:Revenues`). */
  readonly lineSources: Readonly<Record<string, string>>;
  readonly incomeStatement: Readonly<Record<string, Dec | null>>;
  readonly balanceSheet: Readonly<Record<string, Dec | null>>;
  readonly cashFlow: Readonly<Record<string, Dec | null>>;
}

export interface NormalizedStatements {
  readonly periods: readonly NormalizedStatementPeriod[];
}

export interface FinancialStatementsProvider {
  readonly id: ProviderId;
  getStatements(
    instrument: ProviderInstrumentRef,
    request: StatementRequest,
  ): Promise<ProviderResult<NormalizedStatements>>;
}
