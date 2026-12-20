import type { Metadata } from 'next';
import { Suspense } from 'react';
import { LoadingSkeleton } from '@/components/feedback/loading-skeleton';
import { GROWTH_PERIODS, StockGrowth } from '@/features/stock-analysis/components/stock-growth';
import { parsePeriodParam } from '@/features/stock-analysis/period-param';
import { loadStockSection } from '@/features/stock-analysis/stock-instrument';

export const metadata: Metadata = { title: 'Részvény – Növekedés' };

async function GrowthContent({ params, searchParams }: PageProps<'/stocks/[instrumentId]/growth'>) {
  const { instrumentId } = await params;
  const period = parsePeriodParam((await searchParams).period, GROWTH_PERIODS);
  const growth = await loadStockSection(instrumentId, (analysis, id) =>
    analysis.growth(id, period),
  );
  return <StockGrowth growth={growth} basePath={`/stocks/${instrumentId}/growth`} />;
}

/** Növekedés fül (T-07-05): éves / negyedéves. */
export default function StockGrowthPage(props: PageProps<'/stocks/[instrumentId]/growth'>) {
  return (
    <Suspense fallback={<LoadingSkeleton rows={6} />}>
      <GrowthContent {...props} />
    </Suspense>
  );
}
