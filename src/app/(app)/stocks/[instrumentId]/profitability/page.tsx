import type { Metadata } from 'next';
import { TabPlaceholder } from '@/features/stock-analysis/components/tab-placeholder';

export const metadata: Metadata = { title: 'Profitabilitás' };

export default function StockProfitabilityPage() {
  return <TabPlaceholder title="Profitabilitás" plannedIn="Phase 07, T-07-06" />;
}
