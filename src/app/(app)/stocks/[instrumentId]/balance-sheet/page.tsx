import type { Metadata } from 'next';
import { Suspense } from 'react';
import { LoadingSkeleton } from '@/components/feedback/loading-skeleton';
import {
  BALANCE_SHEET_PERIODS,
  StockBalanceSheet,
} from '@/features/stock-analysis/components/stock-balance-sheet';
import { parsePeriodParam } from '@/features/stock-analysis/period-param';
import { loadStockSection } from '@/features/stock-analysis/stock-instrument';

export const metadata: Metadata = { title: 'Részvény – Mérleg' };

async function BalanceSheetContent({
  params,
  searchParams,
}: PageProps<'/stocks/[instrumentId]/balance-sheet'>) {
  const { instrumentId } = await params;
  const period = parsePeriodParam((await searchParams).period, BALANCE_SHEET_PERIODS);
  const table = await loadStockSection(instrumentId, (analysis, id) =>
    analysis.balanceSheet(id, period),
  );
  return <StockBalanceSheet table={table} basePath={`/stocks/${instrumentId}/balance-sheet`} />;
}

/** Mérleg fül (T-07-07): éves / negyedéves. */
export default function StockBalanceSheetPage(
  props: PageProps<'/stocks/[instrumentId]/balance-sheet'>,
) {
  return (
    <Suspense fallback={<LoadingSkeleton rows={6} />}>
      <BalanceSheetContent {...props} />
    </Suspense>
  );
}
