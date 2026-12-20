import type { Metadata } from 'next';
import { Suspense } from 'react';
import { LoadingSkeleton } from '@/components/feedback/loading-skeleton';
import {
  FINANCIALS_PERIODS,
  StockFinancials,
} from '@/features/stock-analysis/components/stock-financials';
import { parsePeriodParam } from '@/features/stock-analysis/period-param';
import { loadStockSection } from '@/features/stock-analysis/stock-instrument';

export const metadata: Metadata = { title: 'Részvény – Pénzügyi kimutatások' };

async function FinancialsContent({
  params,
  searchParams,
}: PageProps<'/stocks/[instrumentId]/financials'>) {
  const { instrumentId } = await params;
  const period = parsePeriodParam((await searchParams).period, FINANCIALS_PERIODS);
  const table = await loadStockSection(instrumentId, (analysis, id) =>
    analysis.financials(id, period),
  );
  return <StockFinancials table={table} basePath={`/stocks/${instrumentId}/financials`} />;
}

/** Pénzügyi kimutatások fül (T-07-04): éves / negyedéves / TTM. */
export default function StockFinancialsPage(props: PageProps<'/stocks/[instrumentId]/financials'>) {
  return (
    <Suspense fallback={<LoadingSkeleton rows={6} />}>
      <FinancialsContent {...props} />
    </Suspense>
  );
}
