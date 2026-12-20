import { notFound, redirect } from 'next/navigation';
import { Suspense } from 'react';
import { z } from 'zod';
import { LoadingSkeleton } from '@/components/feedback/loading-skeleton';
import { requireUser } from '@/server/auth';
import { getContainer } from '@/server/container';
import { isFixtureMode } from '@/server/data-mode';
import { InstrumentOverviewView } from './instrument-overview';

const InstrumentIdSchema = z.uuid();

async function InstrumentContent({
  instrumentIdPromise,
  expectedType,
  showHeader,
}: {
  instrumentIdPromise: Promise<string>;
  expectedType: 'stock' | 'etf';
  showHeader: boolean;
}) {
  await requireUser();
  const parsed = InstrumentIdSchema.safeParse(await instrumentIdPromise);
  if (!parsed.success) notFound();
  const container = await getContainer();
  const overview = await container.getInstrumentOverview.execute(parsed.data);
  if (!overview) notFound();
  if (overview.instrument.instrumentType !== expectedType) {
    redirect(
      `/${overview.instrument.instrumentType === 'etf' ? 'etfs' : 'stocks'}/${overview.instrument.id}`,
    );
  }
  return (
    <InstrumentOverviewView overview={overview} mock={isFixtureMode()} showHeader={showHeader} />
  );
}

/**
 * A `/stocks/[instrumentId]` és `/etfs/[instrumentId]` közös váza. A tartalom kérésidőben olvas (munkamenet,
 * adatbázis), ezért `Suspense`-be kerül (Cache Components, ADR-0012).
 */
export function InstrumentPage({
  instrumentIdPromise,
  expectedType,
  showHeader = true,
}: {
  instrumentIdPromise: Promise<string>;
  expectedType: 'stock' | 'etf';
  showHeader?: boolean;
}) {
  return (
    <Suspense fallback={<LoadingSkeleton />}>
      <InstrumentContent
        instrumentIdPromise={instrumentIdPromise}
        expectedType={expectedType}
        showHeader={showHeader}
      />
    </Suspense>
  );
}
