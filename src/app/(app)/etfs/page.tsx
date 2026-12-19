import type { Metadata } from 'next';
import { PagePlaceholder } from '@/components/feedback/page-placeholder';

export const metadata: Metadata = { title: 'ETF-ek' };

export default function EtfsPage() {
  return (
    <PagePlaceholder
      title="ETF-ek"
      description="ETF-ek összetétele, költségei és teljesítménye."
      plannedPhase="09"
    />
  );
}
