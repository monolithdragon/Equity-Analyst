import type { Metadata } from 'next';
import { InstrumentPage } from '@/features/instruments/instrument-page';

export const metadata: Metadata = { title: 'ETF' };

export default function EtfPage({ params }: PageProps<'/etfs/[instrumentId]'>) {
  return (
    <InstrumentPage instrumentIdPromise={params.then((p) => p.instrumentId)} expectedType="etf" />
  );
}
