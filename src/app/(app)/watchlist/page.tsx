import type { Metadata } from 'next';
import { PagePlaceholder } from '@/components/feedback/page-placeholder';

export const metadata: Metadata = { title: 'Figyelőlista' };

export default function WatchlistPage() {
  return (
    <PagePlaceholder
      title="Figyelőlista"
      description="Követett részvények és ETF-ek."
      plannedPhase="11"
    />
  );
}
