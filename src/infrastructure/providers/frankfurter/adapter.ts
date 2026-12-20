import 'server-only';
import type {
  CurrencyExchangeProvider,
  FxRate,
} from '@/application/ports/currency-exchange-provider';
import type { Clock } from '@/application/ports/clock';
import type { ProviderResult } from '@/application/ports/provider-result';
import { CURRENCY_SUBUNITS } from '@/domain/fx/fx-conversion';
import type { CurrencyCode } from '@/domain/shared/currency';
import { type IsoDate, isIsoDate } from '@/domain/shared/period';
import { fetchJson as defaultFetchJson } from '@/infrastructure/http/fetch-json';
import {
  providerError,
  providerErrorFromFetch,
} from '@/infrastructure/providers/shared/provider-errors';
import { buildRatesUrl, FRANKFURTER_BASE_URL, type FrankfurterSource } from './client';
import { normalizeRates } from './normalize';
import { FrankfurterRatesResponseSchema } from './schemas';

const PROVIDER_ID = 'frankfurter';
/** A Frankfurter ismeretlen pénznemkódra 422-t ad („invalid currency”). */
const HTTP_UNPROCESSABLE = 422;

export interface FrankfurterDependencies {
  readonly source: FrankfurterSource;
  readonly clock: Clock;
  readonly fetchJson?: typeof defaultFetchJson;
  readonly baseUrl?: string;
}

function todayUtc(clock: Clock): IsoDate {
  return clock.now().toISOString().slice(0, 10);
}

/**
 * Devizaárfolyam-adapter (Frankfurter v2, ECB vagy MNB forrással; ADR-0006).
 * Lekér → Zod-validál → normalizál (az árfolyam pontos decimális szövegen át `Dec`) → provenance.
 * Alegységet (pl. GBX) nem kérdez le: azt a domain váltja fő pénznemre (P-14). Nem dob kivételt.
 */
export function createFrankfurterProvider(deps: FrankfurterDependencies): CurrencyExchangeProvider {
  const fetchJson = deps.fetchJson ?? defaultFetchJson;
  const baseUrl = deps.baseUrl ?? FRANKFURTER_BASE_URL;

  return {
    id: PROVIDER_ID,

    async getRates(
      base: CurrencyCode,
      quotes: readonly CurrencyCode[],
      date?: IsoDate,
    ): Promise<ProviderResult<FxRate[]>> {
      const uniqueQuotes = [...new Set(quotes)].filter((quote) => quote !== base);
      if (uniqueQuotes.length === 0) {
        return {
          ok: false,
          error: providerError(PROVIDER_ID, 'UNSUPPORTED', 'no quote currency requested'),
        };
      }
      const subunit = [base, ...uniqueQuotes].find((currency) => CURRENCY_SUBUNITS.has(currency));
      if (subunit) {
        return {
          ok: false,
          error: providerError(
            PROVIDER_ID,
            'UNSUPPORTED',
            `subunit ${subunit} must be converted to its main currency first`,
          ),
        };
      }

      const today = todayUtc(deps.clock);
      if (date !== undefined && (!isIsoDate(date) || date > today)) {
        return {
          ok: false,
          error: providerError(PROVIDER_ID, 'UNSUPPORTED', `invalid or future date ${date}`),
        };
      }

      const url = buildRatesUrl({ base, quotes: uniqueQuotes, source: deps.source, date }, baseUrl);
      const response = await fetchJson(url);
      if (!response.ok) {
        if (response.status === HTTP_UNPROCESSABLE) {
          return {
            ok: false,
            error: providerError(
              PROVIDER_ID,
              'UNSUPPORTED',
              'currency not supported by Frankfurter',
              HTTP_UNPROCESSABLE,
            ),
          };
        }
        return {
          ok: false,
          error: providerErrorFromFetch(PROVIDER_ID, response.error, response.status),
        };
      }

      const parsed = FrankfurterRatesResponseSchema.safeParse(response.json);
      if (!parsed.success) {
        return {
          ok: false,
          error: providerError(
            PROVIDER_ID,
            'INVALID_RESPONSE',
            'response does not match schema',
            response.status,
          ),
        };
      }

      const normalized = normalizeRates(parsed.data, {
        base,
        quotes: uniqueQuotes,
        latestAllowedDate: date ?? today,
      });
      if (!normalized.ok) {
        return {
          ok: false,
          error: providerError(PROVIDER_ID, normalized.code, normalized.message, response.status),
        };
      }

      const asOf = normalized.rates.reduce<IsoDate>(
        (latest, rate) => (rate.rateDate > latest ? rate.rateDate : latest),
        normalized.rates[0].rateDate,
      );
      return {
        ok: true,
        data: normalized.rates,
        provenance: {
          providerId: PROVIDER_ID,
          sourceRef: deps.source,
          fetchedAt: deps.clock.now().toISOString(),
          asOf,
          delay: 'periodic',
          quality: 'A',
        },
      };
    },
  };
}
