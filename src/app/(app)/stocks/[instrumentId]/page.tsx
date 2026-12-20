import type { Metadata } from 'next';
import { InstrumentPage } from '@/features/instruments/instrument-page';

export const metadata: Metadata = { title: 'Részvény' };

/** Áttekintés fül – a T-07-03-ig a Phase 06 összefoglalója (a fejlécet a layout adja). */
export default function StockPage({ params }: PageProps<'/stocks/[instrumentId]'>) {
  return (
    <InstrumentPage
      instrumentIdPromise={params.then((p) => p.instrumentId)}
      expectedType="stock"
      showHeader={false}
    />
  );
}
