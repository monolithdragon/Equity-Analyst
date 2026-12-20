import { type ReactNode, Suspense } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { isFixtureMode } from '@/server/data-mode';
import { loadStockHeader } from '../stock-instrument';
import { RecordView } from './record-view';
import { StockHeader } from './stock-header';
import { StockTabs, StockTabsFallback } from './stock-tabs';

async function HeaderSection({ instrumentIdPromise }: { instrumentIdPromise: Promise<string> }) {
  const header = await loadStockHeader(await instrumentIdPromise);
  return (
    <>
      <StockHeader header={header} mock={isFixtureMode()} />
      <RecordView instrumentId={header.instrumentId} />
    </>
  );
}

async function TabsSection({ instrumentIdPromise }: { instrumentIdPromise: Promise<string> }) {
  // A fülek csak érvényes, létező részvénynél jelennek meg (a fejléc betöltője dönt).
  const header = await loadStockHeader(await instrumentIdPromise);
  return (
    <Suspense fallback={<StockTabsFallback instrumentId={header.instrumentId} />}>
      <StockTabs instrumentId={header.instrumentId} />
    </Suspense>
  );
}

/** A fejléc betöltés közben: a végleges elrendezés formája (nincs elugrás). */
function HeaderSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="A részvény adatai betöltődnek">
      <Skeleton className="h-8 w-72" />
      <Skeleton className="h-4 w-96" />
      <Skeleton className="h-9 w-48" />
    </div>
  );
}

/**
 * A `/stocks/[instrumentId]/*` közös váza (T-07-02): fejléc + fülek, alatta a fül tartalma.
 * Kérésidőben olvas (munkamenet, adatbázis), ezért `Suspense`-be kerül (Cache Components, ADR-0012).
 */
export function StockLayout({
  instrumentIdPromise,
  children,
}: {
  instrumentIdPromise: Promise<string>;
  children: ReactNode;
}) {
  return (
    <div className="space-y-6">
      <Suspense fallback={<HeaderSkeleton />}>
        <HeaderSection instrumentIdPromise={instrumentIdPromise} />
      </Suspense>
      <Suspense fallback={<Skeleton className="h-10 w-full" />}>
        <TabsSection instrumentIdPromise={instrumentIdPromise} />
      </Suspense>
      <div>{children}</div>
    </div>
  );
}
