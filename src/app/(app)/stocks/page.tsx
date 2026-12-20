import type { Metadata } from 'next';
import { Suspense } from 'react';
import { LoadingSkeleton } from '@/components/feedback/loading-skeleton';
import { StockList } from '@/features/stock-analysis/components/stock-list';
import { loadStockList } from '@/features/stock-analysis/stock-instrument';

export const metadata: Metadata = { title: 'Részvények' };

async function StockListContent() {
  return <StockList list={await loadStockList()} />;
}

/** Részvénylista + legutóbb elemzettek (T-07-12). Kérésidőben olvas (munkamenet) → `Suspense`. */
export default function StocksPage() {
  return (
    <Suspense fallback={<LoadingSkeleton rows={5} />}>
      <StockListContent />
    </Suspense>
  );
}
