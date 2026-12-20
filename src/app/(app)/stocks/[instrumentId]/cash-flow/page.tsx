import type { Metadata } from 'next';
import { Suspense } from 'react';
import { LoadingSkeleton } from '@/components/feedback/loading-skeleton';
import {
  CASH_FLOW_PERIODS,
  StockCashFlow,
} from '@/features/stock-analysis/components/stock-cash-flow';
import { parsePeriodParam } from '@/features/stock-analysis/period-param';
import { loadStockSection } from '@/features/stock-analysis/stock-instrument';

export const metadata: Metadata = { title: 'Részvény – Cash flow' };

async function CashFlowContent({
  params,
  searchParams,
}: PageProps<'/stocks/[instrumentId]/cash-flow'>) {
  const { instrumentId } = await params;
  const period = parsePeriodParam((await searchParams).period, CASH_FLOW_PERIODS);
  const view = await loadStockSection(instrumentId, (analysis, id) =>
    analysis.cashFlow(id, period),
  );
  return (
    <StockCashFlow
      table={view.table}
      fcfYield={view.fcfYield}
      basePath={`/stocks/${instrumentId}/cash-flow`}
    />
  );
}

/** Cash flow fül (T-07-08): éves / negyedéves / TTM. */
export default function StockCashFlowPage(props: PageProps<'/stocks/[instrumentId]/cash-flow'>) {
  return (
    <Suspense fallback={<LoadingSkeleton rows={6} />}>
      <CashFlowContent {...props} />
    </Suspense>
  );
}
