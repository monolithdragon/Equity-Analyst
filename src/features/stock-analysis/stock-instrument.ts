import 'server-only';
import { notFound, redirect } from 'next/navigation';
import { cache } from 'react';
import { z } from 'zod';
import { requireUser } from '@/server/auth';
import { getContainer } from '@/server/container';
import { getInstrumentViewRepository } from '@/server/user-data';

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

type StockAnalysis = Awaited<ReturnType<typeof getContainer>>['getStockAnalysis'];

/**
 * Egy fül szakaszának betöltése (T-07-03…09): a fejlécével közös ellenőrzés (bejelentkezés, UUID, létezés, típus),
 * majd csak a fül saját szakasza kerül lekérésre. `null` eredmény → `notFound()`.
 */
export async function loadStockSection<T>(
  rawInstrumentId: string,
  load: (analysis: StockAnalysis, instrumentId: string) => Promise<T | null>,
): Promise<T> {
  const header = await loadStockHeader(rawInstrumentId);
  const container = await getContainer();
  const section = await load(container.getStockAnalysis, header.instrumentId);
  if (section === null) notFound();
  return section;
}

/** A részvénylista (T-07-12) a bejelentkezett felhasználó megnyitási előzményével (kérésenkénti, RLS-es repository). */
export async function loadStockList() {
  const user = await requireUser();
  const container = await getContainer();
  return container.listStocks.execute({
    userId: user.id,
    views: await getInstrumentViewRepository(),
  });
}
