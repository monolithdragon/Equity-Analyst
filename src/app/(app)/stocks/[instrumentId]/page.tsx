import type { Metadata } from 'next';
import { InstrumentPage } from '@/features/instruments/instrument-page';

export const metadata: Metadata = { title: 'Részvény' };

export default function StockPage({ params }: PageProps<'/stocks/[instrumentId]'>) {
  return (
    <InstrumentPage instrumentIdPromise={params.then((p) => p.instrumentId)} expectedType="stock" />
  );
}
