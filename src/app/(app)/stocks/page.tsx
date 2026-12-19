import type { Metadata } from 'next';
import { PagePlaceholder } from '@/components/feedback/page-placeholder';

export const metadata: Metadata = { title: 'Részvények' };

export default function StocksPage() {
  return (
    <PagePlaceholder
      title="Részvények"
      description="Részvények keresése és részletes elemzése."
      plannedPhase="07"
    />
  );
}
