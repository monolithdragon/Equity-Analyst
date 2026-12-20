import type { Metadata } from 'next';
import { Suspense } from 'react';
import { LoadingSkeleton } from '@/components/feedback/loading-skeleton';
import { StockValuation } from '@/features/stock-analysis/components/stock-valuation';
import { loadStockSection } from '@/features/stock-analysis/stock-instrument';

export const metadata: Metadata = { title: 'Részvény – Értékeltség' };

async function ValuationContent({ params }: PageProps<'/stocks/[instrumentId]/valuation'>) {
  const { instrumentId } = await params;
  const valuation = await loadStockSection(instrumentId, (analysis, id) => analysis.valuation(id));
  return <StockValuation valuation={valuation} />;
}

/** Értékeltség fül (T-07-09). */
export default function StockValuationPage(props: PageProps<'/stocks/[instrumentId]/valuation'>) {
  return (
    <Suspense fallback={<LoadingSkeleton rows={8} />}>
      <ValuationContent {...props} />
    </Suspense>
  );
}
