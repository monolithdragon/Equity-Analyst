import 'server-only';
import { z } from 'zod';
import type { ProviderResult } from '@/application/ports/provider-result';
import { isValidIsin } from '@/domain/shared/isin';
import { fetchJson as defaultFetchJson } from '@/infrastructure/http/fetch-json';
import {
  providerError,
  providerErrorFromFetch,
} from '@/infrastructure/providers/shared/provider-errors';
import {
  isLei,
  XBRL_API_REQUEST_OPTIONS,
  XBRL_FILINGS_BASE_URL,
} from '@/infrastructure/providers/xbrl-filings/client';
import type { Clock } from '@/application/ports/clock';

export const GLEIF_BASE_URL = 'https://api.gleif.org/api/v1';

const GleifRecordsSchema = z.object({ data: z.array(z.object({ id: z.string() })) });
const XbrlEntitiesSchema = z.object({
  data: z.array(z.object({ attributes: z.object({ identifier: z.string(), name: z.string() }) })),
});

export interface LeiLookup {
  readonly isin: string | null;
  /** A kibocsátó neve, ahogy a keresés adta (pl. Twelve Data: „OTP Bank Nyrt.”). */
  readonly name: string | null;
}

export interface LeiResolverDependencies {
  readonly clock: Clock;
  readonly fetchJson?: typeof defaultFetchJson;
  readonly gleifBaseUrl?: string;
  readonly xbrlBaseUrl?: string;
}

/**
 * LEI-feloldás az ESEF-kimutatásokhoz (T-06-12). Sorrend, csak EGYÉRTELMŰ találattal:
 * 1. GLEIF ISIN → LEI (`filter[isin]`; SAP: 1 találat; OTP: 0 – T-06-01);
 * 2. filings.xbrl.org `entities` pontos névegyezéssel (`filter[name]`; „OTP Bank Nyrt.” → 1 találat).
 * A GLEIF névkeresése szándékosan nincs használva: „OTP Bank” 6 találat (romániai bank, szakszervezet …).
 * Kétes esetben inkább nincs LEI, mint rossz LEI → `NOT_FOUND`.
 */
export function createLeiResolver(deps: LeiResolverDependencies) {
  const fetchJson = deps.fetchJson ?? defaultFetchJson;
  const gleifBaseUrl = deps.gleifBaseUrl ?? GLEIF_BASE_URL;
  const xbrlBaseUrl = deps.xbrlBaseUrl ?? XBRL_FILINGS_BASE_URL;

  function found(
    lei: string,
    providerId: 'gleif' | 'xbrl_filings',
    sourceRef: string,
  ): ProviderResult<string> {
    return {
      ok: true,
      data: lei,
      provenance: {
        providerId,
        sourceRef,
        fetchedAt: deps.clock.now().toISOString(),
        delay: 'periodic',
        quality: 'A',
      },
    };
  }

  async function byIsin(isin: string): Promise<ProviderResult<string> | null> {
    const url = new URL(`${gleifBaseUrl}/lei-records`);
    url.searchParams.set('filter[isin]', isin);
    const response = await fetchJson(url, {
      init: { headers: { Accept: 'application/vnd.api+json' } },
    });
    if (!response.ok)
      return { ok: false, error: providerErrorFromFetch('gleif', response.error, response.status) };
    const parsed = GleifRecordsSchema.safeParse(response.json);
    if (!parsed.success)
      return {
        ok: false,
        error: providerError('gleif', 'INVALID_RESPONSE', 'lei-records does not match schema'),
      };
    const leis = parsed.data.data.map((record) => record.id).filter(isLei);
    return leis.length === 1 && leis[0]
      ? found(leis[0], 'gleif', 'gleif:lei-records?filter[isin]')
      : null;
  }

  async function byExactName(name: string): Promise<ProviderResult<string> | null> {
    const url = new URL(`${xbrlBaseUrl}/api/entities`);
    url.searchParams.set('filter[name]', name);
    const response = await fetchJson(url, XBRL_API_REQUEST_OPTIONS);
    if (!response.ok)
      return {
        ok: false,
        error: providerErrorFromFetch('xbrl_filings', response.error, response.status),
      };
    const parsed = XbrlEntitiesSchema.safeParse(response.json);
    if (!parsed.success) {
      return {
        ok: false,
        error: providerError('xbrl_filings', 'INVALID_RESPONSE', 'entities does not match schema'),
      };
    }
    const leis = parsed.data.data.map((entity) => entity.attributes.identifier).filter(isLei);
    return leis.length === 1 && leis[0]
      ? found(leis[0], 'xbrl_filings', 'xbrl_filings:entities?filter[name]')
      : null;
  }

  return {
    async findLei(lookup: LeiLookup): Promise<ProviderResult<string>> {
      const isin = lookup.isin?.trim().toUpperCase() ?? '';
      const name = lookup.name?.trim() ?? '';
      let lastError: ProviderResult<string> | null = null;

      if (isValidIsin(isin)) {
        const result = await byIsin(isin);
        if (result?.ok) return result;
        if (result) lastError = result;
      }
      if (name.length > 0 && name.length <= 200) {
        const result = await byExactName(name);
        if (result?.ok) return result;
        if (result) lastError = result;
      }
      return (
        lastError ?? { ok: false, error: providerError('gleif', 'NOT_FOUND', 'no unambiguous LEI') }
      );
    },
  };
}

export type LeiResolver = ReturnType<typeof createLeiResolver>;
