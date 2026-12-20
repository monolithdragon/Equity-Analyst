import 'server-only';
import type { Clock } from '@/application/ports/clock';
import type {
  InstrumentCandidate,
  InstrumentSearchProvider,
} from '@/application/ports/instrument-search-provider';
import type { ProviderResult } from '@/application/ports/provider-result';
import { isValidIsin } from '@/domain/shared/isin';
import { fetchJson as defaultFetchJson } from '@/infrastructure/http/fetch-json';
import {
  providerError,
  providerErrorFromFetch,
} from '@/infrastructure/providers/shared/provider-errors';
import {
  buildIsinMappingRequest,
  buildSearchRequest,
  OPENFIGI_BASE_URL,
  type OpenFigiRequest,
} from './client';
import { normalizeFigiRecords } from './normalize';
import { MappingResponseSchema, SearchResponseSchema } from './schemas';

const PROVIDER_ID = 'openfigi';
const MAX_QUERY_LENGTH = 64;

export interface OpenFigiDependencies {
  readonly clock: Clock;
  /** OpenFIGI `exchCode` → MIC (`provider_exchange_codes`, `openfigi` sorai). */
  readonly exchangeCodes: ReadonlyMap<string, string>;
  /** Opcionális: kulccsal magasabb a limit (mapping 250/perc, search 20/perc). */
  readonly apiKey?: string;
  readonly fetchJson?: typeof defaultFetchJson;
  readonly baseUrl?: string;
}

type Fetched =
  { ok: true; json: unknown; status: number } | { ok: false; result: ProviderResult<never> };

/**
 * Azonosítás és keresés (OpenFIGI v3; ADR-0006). ISIN-re (ellenőrző számjeggyel) a `mapping`, egyébként a
 * kulcsszavas `search` végpontot hívja. A találatok jegyzésszintűek, MIC-re leképezve; pénznemet az OpenFIGI
 * nem ad (a registry pótolja). Üres eredmény → `NOT_FOUND`, hogy a keresési lánc a következő forrással folytatódjon.
 */
export function createOpenFigiProvider(deps: OpenFigiDependencies): InstrumentSearchProvider {
  const fetchJson = deps.fetchJson ?? defaultFetchJson;
  const baseUrl = deps.baseUrl ?? OPENFIGI_BASE_URL;

  async function send(request: OpenFigiRequest, signal?: AbortSignal): Promise<Fetched> {
    const response = await fetchJson(request.url, { init: request.init, signal });
    if (!response.ok) {
      return {
        ok: false,
        result: {
          ok: false,
          error: providerErrorFromFetch(PROVIDER_ID, response.error, response.status),
        },
      };
    }
    return { ok: true, json: response.json, status: response.status };
  }

  function success(
    data: InstrumentCandidate[],
    sourceRef: string,
  ): ProviderResult<InstrumentCandidate[]> {
    if (data.length === 0) {
      return {
        ok: false,
        error: providerError(PROVIDER_ID, 'NOT_FOUND', 'no supported listing found'),
      };
    }
    return {
      ok: true,
      data,
      provenance: {
        providerId: PROVIDER_ID,
        sourceRef,
        fetchedAt: deps.clock.now().toISOString(),
        delay: 'periodic',
        quality: 'B',
      },
    };
  }

  async function mapIsin(
    isin: string,
    signal?: AbortSignal,
  ): Promise<ProviderResult<InstrumentCandidate[]>> {
    const fetched = await send(buildIsinMappingRequest(isin, deps.apiKey, baseUrl), signal);
    if (!fetched.ok) return fetched.result;

    const parsed = MappingResponseSchema.safeParse(fetched.json);
    const job = parsed.success ? parsed.data[0] : undefined;
    if (!job) {
      return {
        ok: false,
        error: providerError(
          PROVIDER_ID,
          'INVALID_RESPONSE',
          'mapping response does not match schema',
          fetched.status,
        ),
      };
    }
    if ('warning' in job) {
      return { ok: false, error: providerError(PROVIDER_ID, 'NOT_FOUND', 'isin not found') };
    }
    if ('error' in job) {
      return {
        ok: false,
        error: providerError(
          PROVIDER_ID,
          'UPSTREAM_ERROR',
          `mapping job error: ${job.error}`,
          fetched.status,
        ),
      };
    }
    return success(
      normalizeFigiRecords(job.data, { exchangeCodes: deps.exchangeCodes, isin }),
      'openfigi:/v3/mapping',
    );
  }

  async function searchByKeyword(
    query: string,
    signal?: AbortSignal,
  ): Promise<ProviderResult<InstrumentCandidate[]>> {
    const fetched = await send(buildSearchRequest(query, deps.apiKey, baseUrl), signal);
    if (!fetched.ok) return fetched.result;

    const parsed = SearchResponseSchema.safeParse(fetched.json);
    if (!parsed.success) {
      return {
        ok: false,
        error: providerError(
          PROVIDER_ID,
          'INVALID_RESPONSE',
          'search response does not match schema',
          fetched.status,
        ),
      };
    }
    return success(
      normalizeFigiRecords(parsed.data.data, { exchangeCodes: deps.exchangeCodes, isin: null }),
      'openfigi:/v3/search',
    );
  }

  return {
    id: PROVIDER_ID,
    async search(query, signal) {
      const trimmed = query.trim();
      if (trimmed.length === 0 || trimmed.length > MAX_QUERY_LENGTH) {
        return {
          ok: false,
          error: providerError(PROVIDER_ID, 'UNSUPPORTED', 'query must be 1-64 characters'),
        };
      }
      const upper = trimmed.toUpperCase();
      return isValidIsin(upper) ? mapIsin(upper, signal) : searchByKeyword(trimmed, signal);
    },
  };
}
