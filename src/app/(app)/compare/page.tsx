import type { Metadata } from 'next';
import { PagePlaceholder } from '@/components/feedback/page-placeholder';

export const metadata: Metadata = { title: 'Összehasonlítás' };

export default function ComparePage() {
  return (
    <PagePlaceholder
      title="Összehasonlítás"
      description="Instrumentumok egymás mellett."
      plannedPhase="09"
    />
  );
}
