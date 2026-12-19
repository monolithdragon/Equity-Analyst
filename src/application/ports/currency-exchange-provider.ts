import type { CurrencyCode } from '@/domain/shared/currency';
import type { ProviderId } from '@/domain/shared/data-point';
import type { Dec } from '@/domain/shared/decimal';
import type { IsoDate } from '@/domain/shared/period';
import type { ProviderResult } from './provider-result';

/** 1 egység `base` = `rate` egység `quote` az adott napon. */
export interface FxRate {
  readonly base: CurrencyCode;
  readonly quote: CurrencyCode;
  readonly rateDate: IsoDate;
  readonly rate: Dec;
}

export interface CurrencyExchangeProvider {
  readonly id: ProviderId;
  getRates(
    base: CurrencyCode,
    quotes: readonly CurrencyCode[],
    date?: IsoDate,
  ): Promise<ProviderResult<FxRate[]>>;
}
