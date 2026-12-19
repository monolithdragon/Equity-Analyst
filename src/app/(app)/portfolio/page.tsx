import type { Metadata } from 'next';
import { PagePlaceholder } from '@/components/feedback/page-placeholder';

export const metadata: Metadata = { title: 'Portfólió' };

export default function PortfolioPage() {
  return (
    <PagePlaceholder
      title="Portfólió"
      description="Saját befektetések, tranzakciók és hozamok."
      plannedPhase="11"
    />
  );
}
