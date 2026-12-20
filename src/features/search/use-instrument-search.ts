'use client';

import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';

/** A saját API válaszát is validáljuk: a kliens csak ismert alakú adatot jelenít meg. */
const HitSchema = z.object({
  source: z.enum(['stored', 'provider']),
  listingId: z.string().nullable(),
  instrumentId: z.string().nullable(),
  name: z.string(),
  symbol: z.string(),
  exchangeMic: z.string().nullable(),
  exchangeName: z.string().nullable(),
  tradingCurrency: z.string().nullable(),
  instrumentType: z.enum(['stock', 'etf']).nullable(),
  isin: z.string().nullable(),
  figi: z.string().nullable(),
  shareClassFigi: z.string().nullable(),
  addable: z.boolean(),
});

const ResultSchema = z.object({
  hits: z.array(HitSchema),
  remote: z.enum(['used', 'skipped', 'not_found', 'quota_exhausted', 'failed']),
  remoteProviderId: z.string().nullable(),
});

export type SearchHit = z.infer<typeof HitSchema>;
export type SearchResult = z.infer<typeof ResultSchema>;

const GENERIC_ERROR = 'A keresés most nem érhető el. Próbáld újra később.';

export async function fetchInstrumentSearch(
  query: string,
  signal?: AbortSignal,
): Promise<SearchResult> {
  const response = await fetch(`/api/instruments/search?q=${encodeURIComponent(query)}`, {
    signal,
    headers: { Accept: 'application/json' },
  });
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message = z.object({ error: z.string() }).safeParse(body);
    throw new Error(message.success ? message.data.error : GENERIC_ERROR);
  }
  const parsed = ResultSchema.safeParse(body);
  if (!parsed.success) throw new Error(GENERIC_ERROR);
  return parsed.data;
}

/** Keresés a (debounce-olt) kifejezéssel; üres kifejezésnél nem indul kérés. */
export function useInstrumentSearch(query: string) {
  const trimmed = query.trim();
  return useQuery({
    queryKey: ['instrument-search', trimmed],
    queryFn: ({ signal }) => fetchInstrumentSearch(trimmed, signal),
    enabled: trimmed.length > 0 && trimmed.length <= 64,
  });
}
