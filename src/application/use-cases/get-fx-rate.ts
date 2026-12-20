import { ValidationError } from '@/application/errors';
import type { Clock } from '@/application/ports/clock';
import type { FxRate as PortFxRate } from '@/application/ports/currency-exchange-provider';
import type { DataSources } from '@/application/ports/data-sources';
import type { FxRateRepository } from '@/application/ports/repositories';
import {
  CURRENCY_SUBUNITS,
  crossRate,
  type FxRate,
  MAX_FX_FALLBACK_DAYS,
} from '@/domain/fx/fx-conversion';
import { type CurrencyCode, currencyCode } from '@/domain/shared/currency';
import { D } from '@/domain/shared/decimal';
import { type IsoDate, isIsoDate } from '@/domain/shared/period';

/** Az ECB-referenciaárfolyamok bázisa: minden keresztárfolyam EUR-on át (P-14). */
const PIVOT = currencyCode('EUR');

export type GetFxRateResult =
  | {
      readonly ok: true;
      /** 1 egység `from` = `rate` egység `to`; a `date` az árfolyam tényleges napja. */
      readonly rate: FxRate;
      /** `FX_RATE_FROM_PREVIOUS_DAY`, ha a kért napnál korábbi az árfolyam (hétvége, ünnep). */
      readonly warnings: readonly 'FX_RATE_FROM_PREVIOUS_DAY'[];
      readonly source: 'stored' | 'provider';
    }
  | {
      readonly ok: false;
      readonly reason: 'NOT_FOUND' | 'PROVIDER_FAILED';
      readonly messageHu: string;
    };

const toDomain = (rate: PortFxRate): FxRate => ({
  from: rate.base,
  to: rate.quote,
  date: rate.rateDate,
  rate: rate.rate,
});
const identity = (date: IsoDate): FxRate => ({ from: PIVOT, to: PIVOT, date, rate: new D(1) });

/**
 * Devizaárfolyam egy napra (T-06-12): előbb a tárolt ECB-árfolyamok (legfeljebb 5 nappal korábbi napig),
 * hiányukban a szolgáltatói lánc (Frankfurter ECB → MNB), mentéssel. A keresztárfolyamot a domain számolja
 * (`crossRate`, P-14). Alegységet (GBX) nem fogad: azt a domain `convert` váltja a fő pénznem (GBP) árfolyamával.
 */
export function makeGetFxRate(deps: {
  readonly fxRates: FxRateRepository;
  readonly dataSources: DataSources;
  readonly clock: Clock;
}) {
  async function stored(quote: CurrencyCode, date: IsoDate): Promise<FxRate | null> {
    if (quote === PIVOT) return identity(date);
    const rate = await deps.fxRates.findOnOrBefore(PIVOT, quote, date, MAX_FX_FALLBACK_DAYS);
    return rate ? toDomain(rate) : null;
  }

  return {
    async execute(from: CurrencyCode, to: CurrencyCode, date: IsoDate): Promise<GetFxRateResult> {
      if (!isIsoDate(date) || date > deps.clock.now().toISOString().slice(0, 10)) {
        throw new ValidationError('Az árfolyam dátuma érvénytelen vagy jövőbeli.');
      }
      if (CURRENCY_SUBUNITS.has(from) || CURRENCY_SUBUNITS.has(to)) {
        throw new ValidationError('Alegységhez (pl. GBX) a fő pénznem árfolyamát kell kérni.');
      }

      let source: 'stored' | 'provider' = 'stored';
      let fromRate = await stored(from, date);
      let toRate = await stored(to, date);
      // Az EUR-oldal (1,0) a másik árfolyam napját veszi fel, hogy hétvégén ne legyen „eltérő nap”.
      if (from === PIVOT && toRate) fromRate = identity(toRate.date);
      if (to === PIVOT && fromRate) toRate = identity(fromRate.date);

      // Hiányzó vagy eltérő napi árfolyam → egy lekérés mindkét pénznemre ugyanarra a napra.
      if (!fromRate || !toRate || fromRate.date !== toRate.date) {
        const quotes = [from, to].filter((currency) => currency !== PIVOT);
        const fetched = await deps.dataSources.fxRates(PIVOT, quotes, date);
        if (!fetched.ok) {
          return fetched.error.code === 'NOT_FOUND'
            ? { ok: false, reason: 'NOT_FOUND', messageHu: 'Erre a napra nincs elérhető árfolyam.' }
            : {
                ok: false,
                reason: 'PROVIDER_FAILED',
                messageHu: 'Az árfolyam-szolgáltató most nem érhető el.',
              };
        }
        await deps.fxRates.upsert(fetched.data, fetched.provenance);
        source = 'provider';
        const byQuote = new Map(fetched.data.map((rate) => [rate.quote, toDomain(rate)]));
        const rateDate = fetched.data[0]?.rateDate ?? date;
        fromRate = from === PIVOT ? identity(rateDate) : (byQuote.get(from) ?? null);
        toRate = to === PIVOT ? identity(rateDate) : (byQuote.get(to) ?? null);
      }

      const result = crossRate(toRate, fromRate);
      if (!result.ok)
        return {
          ok: false,
          reason: 'NOT_FOUND',
          messageHu: 'Erre a napra nincs elérhető árfolyam.',
        };
      const rate = result.value;
      return {
        ok: true,
        rate,
        warnings: rate.date < date ? ['FX_RATE_FROM_PREVIOUS_DAY'] : [],
        source,
      };
    },
  };
}

export type GetFxRate = ReturnType<typeof makeGetFxRate>;
