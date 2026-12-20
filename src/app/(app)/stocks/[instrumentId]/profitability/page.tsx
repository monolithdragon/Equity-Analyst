import type { Metadata } from 'next';
import { Suspense } from 'react';
import { LoadingSkeleton } from '@/components/feedback/loading-skeleton';
import {
  PROFITABILITY_PERIODS,
  StockProfitability,
} from '@/features/stock-analysis/components/stock-profitability';
import { parsePeriodParam } from '@/features/stock-analysis/period-param';
import { loadStockSection } from '@/features/stock-analysis/stock-instrument';

export const metadata: Metadata = { title: 'Részvény – Profitabilitás' };

async function ProfitabilityContent({
  params,
  searchParams,
}: PageProps<'/stocks/[instrumentId]/profitability'>) {
  const { instrumentId } = await params;
  const period = parsePeriodParam((await searchParams).period, PROFITABILITY_PERIODS);
  const table = await loadStockSection(instrumentId, (analysis, id) =>
    analysis.profitability(id, period),
  );
  return <StockProfitability table={table} basePath={`/stocks/${instrumentId}/profitability`} />;
}

/** Profitabilitás fül (T-07-06): éves / negyedéves. */
export default function StockProfitabilityPage(
  props: PageProps<'/stocks/[instrumentId]/profitability'>,
) {
  return (
    <Suspense fallback={<LoadingSkeleton rows={6} />}>
      <ProfitabilityContent {...props} />
    </Suspense>
  );
}
