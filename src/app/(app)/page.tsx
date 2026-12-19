import type { Metadata } from 'next';
import { PagePlaceholder } from '@/components/feedback/page-placeholder';

export const metadata: Metadata = { title: 'Áttekintés' };

export default function DashboardPage() {
  return (
    <PagePlaceholder
      title="Áttekintés"
      description="Portfólió, figyelmeztetések és piaci összefoglaló."
      plannedPhase="11"
    />
  );
}
