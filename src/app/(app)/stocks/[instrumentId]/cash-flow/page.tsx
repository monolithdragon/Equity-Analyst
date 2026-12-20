import type { Metadata } from 'next';
import { TabPlaceholder } from '@/features/stock-analysis/components/tab-placeholder';

export const metadata: Metadata = { title: 'Cash flow' };

export default function StockCashFlowPage() {
  return <TabPlaceholder title="Cash flow" plannedIn="Phase 07, T-07-08" />;
}
