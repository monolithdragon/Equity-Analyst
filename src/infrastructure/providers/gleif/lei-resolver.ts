import 'server-only';
import { z } from 'zod';
import type { IssuerLei } from '@/application/ports/data-sources';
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
import { baseCompanyName } from '@/infrastructure/providers/shared/legal-name';
import type { Clock } from '@/application/ports/clock';

export const GLEIF_BASE_URL = 'https://api.gleif.org/api/v1';

const GleifRecordsSchema = z.object({
  data: z.array(
    z.object({
      id: z.string(),
      attributes: z
        .object({
          entity: z.object({
            legalName: z.object({ name: z.string() }),
            otherNames: z.array(z.object({ name: z.string() })).nullish(),
            status: z.string().nullish(),
          }),
        })
        .optional(),
    }),
  ),
  meta: z.object({ pagination: z.object({ total: z.number() }).optional() }).optional(),
});
/** A név + ország keresés egy oldala; ha ennél több a találat, nem tudjuk igazolni az egyértelműséget. */
const NAME_SEARCH_PAGE_SIZE = 50;
const MAX_NAME_LENGTH = 200;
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
 * LEI-feloldás (T-06-12, T-06-18). Sorrend, csak EGYÉRTELMŰ találattal:
 * 1. GLEIF ISIN → LEI (`filter[isin]`; SAP: 1 találat; OTP: 0 – T-06-01);
 * 2. filings.xbrl.org `entities` pontos névegyezéssel (`filter[name]`; „OTP Bank Nyrt.” → 1 találat);
 * 3. CSAK ISIN mellett: GLEIF név + az ISIN országkódja (`filter[entity.names]` + `legalAddress.country`), majd
 *    pontos alapnév-egyezés (a név végi jogi forma nélkül: „OTP Bank Plc” = „OTP Bank Nyrt.”), csak aktív
 *    szervezet, és csak ha pontosan egy LEI marad (a felhasználó döntése, 2026-12-20). Az ország nélküli
 *    GLEIF-névkeresés szándékosan nincs: „OTP Bank” 6 találat (romániai bank, szakszervezet …).
 * Az eredmény a hivatalos nevet is hordozza (a SEC CIK névegyezéséhez, T-06-17).
 * Kétes esetben inkább nincs LEI, mint rossz LEI → `NOT_FOUND`.
 */
export function createLeiResolver(deps: LeiResolverDependencies) {
  const fetchJson = deps.fetchJson ?? defaultFetchJson;
  const gleifBaseUrl = deps.gleifBaseUrl ?? GLEIF_BASE_URL;
  const xbrlBaseUrl = deps.xbrlBaseUrl ?? XBRL_FILINGS_BASE_URL;

  function found(
    lei: string,
    legalName: string | null,
    providerId: 'gleif' | 'xbrl_filings',
    sourceRef: string,
  ): ProviderResult<IssuerLei> {
    return {
      ok: true,
      data: { lei, legalName },
      provenance: {
        providerId,
        sourceRef,
        fetchedAt: deps.clock.now().toISOString(),
        delay: 'periodic',
        quality: 'A',
      },
    };
  }

  function invalidGleif(): ProviderResult<IssuerLei> {
    return {
      ok: false,
      error: providerError('gleif', 'INVALID_RESPONSE', 'lei-records does not match schema'),
    };
  }

  async function byIsin(isin: string): Promise<ProviderResult<IssuerLei> | null> {
    const url = new URL(`${gleifBaseUrl}/lei-records`);
    url.searchParams.set('filter[isin]', isin);
    const response = await fetchJson(url, {
      init: { headers: { Accept: 'application/vnd.api+json' } },
    });
    if (!response.ok)
      return { ok: false, error: providerErrorFromFetch('gleif', response.error, response.status) };
    const parsed = GleifRecordsSchema.safeParse(response.json);
    if (!parsed.success) return invalidGleif();
    const records = parsed.data.data.filter((record) => isLei(record.id));
    const record = records.length === 1 ? records[0] : undefined;
    return record
      ? found(
          record.id,
          record.attributes?.entity.legalName.name ?? null,
          'gleif',
          'gleif:lei-records?filter[isin]',
        )
      : null;
  }

  async function byCountryAndBaseName(
    isin: string,
    name: string,
  ): Promise<ProviderResult<IssuerLei> | null> {
    const base = baseCompanyName(name);
    if (base.length < 2) return null;
    const url = new URL(`${gleifBaseUrl}/lei-records`);
    url.searchParams.set('filter[entity.names]', base);
    url.searchParams.set('filter[entity.legalAddress.country]', isin.slice(0, 2));
    url.searchParams.set('page[size]', String(NAME_SEARCH_PAGE_SIZE));
    const response = await fetchJson(url, {
      init: { headers: { Accept: 'application/vnd.api+json' } },
    });
    if (!response.ok)
      return { ok: false, error: providerErrorFromFetch('gleif', response.error, response.status) };
    const parsed = GleifRecordsSchema.safeParse(response.json);
    if (!parsed.success) return invalidGleif();
    const total = parsed.data.meta?.pagination?.total ?? parsed.data.data.length;
    if (total > NAME_SEARCH_PAGE_SIZE) return null;
    const matches = parsed.data.data.filter((record) => {
      const entity = record.attributes?.entity;
      if (!entity || !isLei(record.id) || entity.status !== 'ACTIVE') return false;
      const names = [
        entity.legalName.name,
        ...(entity.otherNames ?? []).map((other) => other.name),
      ];
      return names.some((candidate) => baseCompanyName(candidate) === base);
    });
    const match = matches.length === 1 ? matches[0] : undefined;
    return match
      ? found(
          match.id,
          match.attributes?.entity.legalName.name ?? null,
          'gleif',
          'gleif:lei-records?filter[entity.names]+filter[entity.legalAddress.country]',
        )
      : null;
  }

  async function byExactName(name: string): Promise<ProviderResult<IssuerLei> | null> {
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
    const entities = parsed.data.data.filter((entity) => isLei(entity.attributes.identifier));
    const entity = entities.length === 1 ? entities[0] : undefined;
    return entity
      ? found(
          entity.attributes.identifier,
          entity.attributes.name,
          'xbrl_filings',
          'xbrl_filings:entities?filter[name]',
        )
      : null;
  }

  return {
    async findLei(lookup: LeiLookup): Promise<ProviderResult<IssuerLei>> {
      const isin = lookup.isin?.trim().toUpperCase() ?? '';
      const name = lookup.name?.trim() ?? '';
      const validIsin = isValidIsin(isin);
      const usableName = name.length > 0 && name.length <= MAX_NAME_LENGTH;
      let lastError: ProviderResult<IssuerLei> | null = null;

      if (validIsin) {
        const result = await byIsin(isin);
        if (result?.ok) return result;
        if (result) lastError = result;
      }
      if (usableName) {
        const result = await byExactName(name);
        if (result?.ok) return result;
        if (result) lastError = result;
      }
      if (validIsin && usableName) {
        const result = await byCountryAndBaseName(isin, name);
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
