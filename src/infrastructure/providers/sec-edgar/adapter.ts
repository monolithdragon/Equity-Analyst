import 'server-only';
import type { Clock } from '@/application/ports/clock';
import type {
  CompanyIdentifierProvider,
  CompanyIdentity,
} from '@/application/ports/company-identifier-provider';
import type {
  FinancialStatementsProvider,
  NormalizedStatements,
} from '@/application/ports/financial-statements-provider';
import type { ProviderResult } from '@/application/ports/provider-result';
import { fetchJson as defaultFetchJson } from '@/infrastructure/http/fetch-json';
import { normalizeCompanyName } from '@/infrastructure/providers/shared/legal-name';
import {
  providerError,
  providerErrorFromFetch,
} from '@/infrastructure/providers/shared/provider-errors';
import { companyFactsUrl, padCik, SEC_DATA_BASE_URL, SEC_TICKERS_URL, secHeaders } from './client';
import { normalizeCompanyFacts } from './normalize';
import { CompanyFactsSchema, TickersExchangeSchema } from './schemas';

const PROVIDER_ID = 'sec_edgar';
const HTTP_FORBIDDEN = 403;
const MAX_STATEMENT_LIMIT = 40;
/** A tickerlista (≈ 0,5 MB) legfeljebb ennyi ideig van a memóriában. */
const TICKER_DIRECTORY_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_LEGAL_NAME_LENGTH = 200;

/**
 * A SEC-lista cégneve összehasonlítható formában. A SEC a név végére néha `/` jelet és az állam kódját írja
 * (`TOYOTA MOTOR CORP/`, `… INC/DE`) – ez leválik; az `A/S` (egybetűs) marad.
 */
export function secComparableName(name: string): string {
  return normalizeCompanyName(name.trim().replace(/\/(?:[A-Za-z]{2})?$/, ''));
}

/** Directory-tartalom: ticker szerint, és név szerint (`null` = a név több CIK-hez tartozik → nem egyértelmű). */
interface TickerDirectoryData {
  readonly byTicker: Map<string, CompanyIdentity>;
  readonly byName: Map<string, CompanyIdentity | null>;
}

interface SecDependencies {
  /** SEC_USER_AGENT – kötelező (különben a SEC 403-at ad). */
  readonly userAgent: string;
  readonly clock: Clock;
  readonly fetchJson?: typeof defaultFetchJson;
}

function forbiddenOrMapped(
  error: Parameters<typeof providerErrorFromFetch>[1],
  status: number | undefined,
) {
  if (status === HTTP_FORBIDDEN) {
    return providerError(
      PROVIDER_ID,
      'UPSTREAM_ERROR',
      'SEC returned 403 – check SEC_USER_AGENT',
      HTTP_FORBIDDEN,
    );
  }
  return providerErrorFromFetch(PROVIDER_ID, error, status);
}

function missingUserAgent(userAgent: string): boolean {
  return userAgent.trim().length === 0;
}

/**
 * Pénzügyi kimutatások a SEC EDGAR XBRL `companyfacts` végpontjáról (US GAAP vagy IFRS / 20-F; A minőség).
 * Csak CIK alapján kérdez; a ticker → CIK átváltást a `createSecTickerDirectory` végzi.
 */
export function createSecEdgarStatementsProvider(
  deps: SecDependencies & { readonly baseUrl?: string },
): FinancialStatementsProvider {
  const fetchJson = deps.fetchJson ?? defaultFetchJson;
  const baseUrl = deps.baseUrl ?? SEC_DATA_BASE_URL;

  return {
    id: PROVIDER_ID,
    async getStatements(instrument, request): Promise<ProviderResult<NormalizedStatements>> {
      if (missingUserAgent(deps.userAgent)) {
        return {
          ok: false,
          error: providerError(PROVIDER_ID, 'UNSUPPORTED', 'SEC_USER_AGENT is not set'),
        };
      }
      const cik = instrument.identifierType === 'CIK' ? padCik(instrument.identifier) : null;
      if (!cik) {
        return {
          ok: false,
          error: providerError(PROVIDER_ID, 'UNSUPPORTED', 'a valid CIK is required'),
        };
      }
      const periodTypes = request.periodTypes.filter((type) => type === 'FY' || type === 'Q');
      if (
        periodTypes.length === 0 ||
        !Number.isInteger(request.limit) ||
        request.limit < 1 ||
        request.limit > MAX_STATEMENT_LIMIT
      ) {
        return {
          ok: false,
          error: providerError(PROVIDER_ID, 'UNSUPPORTED', 'only FY/Q periods with limit 1-40'),
        };
      }

      const url = companyFactsUrl(cik, baseUrl);
      const response = await fetchJson(url, { init: { headers: secHeaders(deps.userAgent) } });
      if (!response.ok)
        return { ok: false, error: forbiddenOrMapped(response.error, response.status) };

      const parsed = CompanyFactsSchema.safeParse(response.json);
      if (!parsed.success) {
        return {
          ok: false,
          error: providerError(
            PROVIDER_ID,
            'INVALID_RESPONSE',
            'companyfacts does not match schema',
            response.status,
          ),
        };
      }

      const normalized = normalizeCompanyFacts(parsed.data, { periodTypes, limit: request.limit });
      if (!normalized.ok)
        return {
          ok: false,
          error: providerError(PROVIDER_ID, normalized.code, normalized.message),
        };

      return {
        ok: true,
        data: normalized.statements,
        provenance: {
          providerId: PROVIDER_ID,
          sourceRef: `${url.origin}${url.pathname}`,
          fetchedAt: deps.clock.now().toISOString(),
          asOf: normalized.statements.periods[0]?.filedAt ?? undefined,
          delay: 'periodic',
          quality: 'A',
        },
      };
    },
  };
}

/** SEC-tickerformátum: a részvényosztály kötőjellel (BRK.B → BRK-B), nagybetűvel. */
export function toSecTicker(ticker: string): string {
  return ticker.trim().toUpperCase().replace(/[./]/g, '-');
}

/**
 * Ticker → CIK (és tőzsde) a SEC `company_tickers_exchange.json` alapján. A listát példányonként legfeljebb
 * 24 óránként tölti le (kérésenként nem – a fájl ≈ 0,5 MB). A SEC tőzsdenevét a `provider_exchange_codes`
 * `sec_edgar` sorai képezik MIC-re (Nasdaq → XNAS, NYSE → XNYS; az OTC-nek nincs MIC-je).
 */
export function createSecTickerDirectory(
  deps: SecDependencies & {
    readonly exchangeCodes: ReadonlyMap<string, string>;
    readonly tickersUrl?: string;
  },
): CompanyIdentifierProvider {
  const fetchJson = deps.fetchJson ?? defaultFetchJson;
  const tickersUrl = deps.tickersUrl ?? SEC_TICKERS_URL;
  let cache: { loadedAt: number; data: TickerDirectoryData } | null = null;

  async function load(): Promise<ProviderResult<TickerDirectoryData>> {
    const now = deps.clock.now().getTime();
    if (cache && now - cache.loadedAt < TICKER_DIRECTORY_TTL_MS) {
      return { ok: true, data: cache.data, provenance: provenance() };
    }
    const response = await fetchJson(tickersUrl, { init: { headers: secHeaders(deps.userAgent) } });
    if (!response.ok)
      return { ok: false, error: forbiddenOrMapped(response.error, response.status) };
    const parsed = TickersExchangeSchema.safeParse(response.json);
    if (!parsed.success) {
      return {
        ok: false,
        error: providerError(
          PROVIDER_ID,
          'INVALID_RESPONSE',
          'tickers file does not match schema',
          response.status,
        ),
      };
    }

    const byTicker = new Map<string, CompanyIdentity>();
    const byName = new Map<string, CompanyIdentity | null>();
    for (const [cikNumber, name, ticker, exchange] of parsed.data.data) {
      const cik = padCik(cikNumber);
      const key = toSecTicker(ticker);
      // Ugyanaz a ticker csak egyszer: a lista sorrendje szerinti első (a SEC piaci érték szerint rendez).
      if (!cik || key.length === 0 || byTicker.has(key)) continue;
      const company: CompanyIdentity = {
        name,
        ticker: key,
        cik,
        exchangeMic: exchange ? (deps.exchangeCodes.get(exchange) ?? null) : null,
      };
      byTicker.set(key, company);
      const nameKey = secComparableName(name);
      if (nameKey.length === 0) continue;
      const previous = byName.get(nameKey);
      // Ugyanaz a cég több tickerrel: az első marad; más CIK ugyanazzal a névvel: nem egyértelmű.
      if (previous === undefined) byName.set(nameKey, company);
      else if (previous !== null && previous.cik !== cik) byName.set(nameKey, null);
    }
    const data = { byTicker, byName };
    cache = { loadedAt: now, data };
    return { ok: true, data, provenance: provenance() };
  }

  function provenance() {
    return {
      providerId: PROVIDER_ID,
      sourceRef: tickersUrl,
      fetchedAt: deps.clock.now().toISOString(),
      delay: 'periodic' as const,
      quality: 'A' as const,
    };
  }

  return {
    id: PROVIDER_ID,
    async findByTicker(ticker) {
      if (missingUserAgent(deps.userAgent)) {
        return {
          ok: false,
          error: providerError(PROVIDER_ID, 'UNSUPPORTED', 'SEC_USER_AGENT is not set'),
        };
      }
      const key = toSecTicker(ticker);
      if (key.length === 0 || key.length > 16) {
        return {
          ok: false,
          error: providerError(PROVIDER_ID, 'UNSUPPORTED', 'ticker must be 1-16 characters'),
        };
      }
      const loaded = await load();
      if (!loaded.ok) return loaded;
      const company = loaded.data.byTicker.get(key);
      if (!company)
        return {
          ok: false,
          error: providerError(PROVIDER_ID, 'NOT_FOUND', 'ticker not in SEC list'),
        };
      return { ok: true, data: company, provenance: loaded.provenance };
    },

    async findByLegalName(legalName) {
      if (missingUserAgent(deps.userAgent)) {
        return {
          ok: false,
          error: providerError(PROVIDER_ID, 'UNSUPPORTED', 'SEC_USER_AGENT is not set'),
        };
      }
      const key = secComparableName(legalName);
      if (key.length === 0 || legalName.length > MAX_LEGAL_NAME_LENGTH) {
        return {
          ok: false,
          error: providerError(PROVIDER_ID, 'UNSUPPORTED', 'legal name must be 1-200 characters'),
        };
      }
      const loaded = await load();
      if (!loaded.ok) return loaded;
      const company = loaded.data.byName.get(key);
      if (!company) {
        return {
          ok: false,
          error: providerError(
            PROVIDER_ID,
            'NOT_FOUND',
            company === null ? 'legal name is ambiguous in SEC list' : 'legal name not in SEC list',
          ),
        };
      }
      return { ok: true, data: company, provenance: loaded.provenance };
    },
  };
}
