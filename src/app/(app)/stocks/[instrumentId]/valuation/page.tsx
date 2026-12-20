import type { Metadata } from 'next';
import { TabPlaceholder } from '@/features/stock-analysis/components/tab-placeholder';

export const metadata: Metadata = { title: 'Értékeltség' };

export default function StockValuationPage() {
  return <TabPlaceholder title="Értékeltség" plannedIn="Phase 07, T-07-09" />;
}
