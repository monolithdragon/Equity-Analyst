import 'server-only';
import { notFound, redirect } from 'next/navigation';
import { cache } from 'react';
import { z } from 'zod';
import { requireUser } from '@/server/auth';
import { getContainer } from '@/server/container';

const InstrumentIdSchema = z.uuid();

/** Az URL `instrumentId`-je: érvénytelen UUID → `notFound()` (adatbázis-lekérdezés nélkül). */
export function parseInstrumentId(raw: string): string {
  const parsed = InstrumentIdSchema.safeParse(raw);
  if (!parsed.success) notFound();
  return parsed.data;
}

/**
 * A részvény fejléce kérésenként egyszer (`React.cache`: a layout és a fülek ugyanazt kapják).
 * Bejelentkezés kötelező; ismeretlen azonosító → `notFound()`; ETF → átirányítás az ETF-oldalra.
 */
export const loadStockHeader = cache(async (rawInstrumentId: string) => {
  await requireUser();
  const instrumentId = parseInstrumentId(rawInstrumentId);
  const container = await getContainer();
  const result = await container.getStockAnalysis.header(instrumentId);
  if (result.status === 'not_found') notFound();
  if (result.status === 'wrong_type') redirect(`/etfs/${instrumentId}`);
  return result.header;
});
