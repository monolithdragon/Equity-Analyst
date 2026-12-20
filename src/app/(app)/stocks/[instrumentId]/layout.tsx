import { StockLayout } from '@/features/stock-analysis/components/stock-layout';

/** Fejléc + fülek minden részvényfül körül (T-07-02). */
export default function StockInstrumentLayout({
  children,
  params,
}: LayoutProps<'/stocks/[instrumentId]'>) {
  return (
    <StockLayout instrumentIdPromise={params.then((p) => p.instrumentId)}>{children}</StockLayout>
  );
}
