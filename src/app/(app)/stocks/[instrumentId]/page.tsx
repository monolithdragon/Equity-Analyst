import type { Metadata } from 'next';
import { Suspense } from 'react';
import { LoadingSkeleton } from '@/components/feedback/loading-skeleton';
import { StockOverview } from '@/features/stock-analysis/components/stock-overview';
import { loadStockSection } from '@/features/stock-analysis/stock-instrument';

export const metadata: Metadata = { title: 'Részvény – Áttekintés' };

async function OverviewContent({ instrumentIdPromise }: { instrumentIdPromise: Promise<string> }) {
  const overview = await loadStockSection(await instrumentIdPromise, (analysis, id) =>
    analysis.overview(id),
  );
  return <StockOverview overview={overview} />;
}

/** Áttekintés fül (T-07-03). A tartalom kérésidőben olvas → `Suspense` (Cache Components). */
export default function StockOverviewPage({ params }: PageProps<'/stocks/[instrumentId]'>) {
  return (
    <Suspense fallback={<LoadingSkeleton rows={4} />}>
      <OverviewContent instrumentIdPromise={params.then((p) => p.instrumentId)} />
    </Suspense>
  );
}
