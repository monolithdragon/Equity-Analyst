import type { Metadata } from 'next';
import { TabPlaceholder } from '@/features/stock-analysis/components/tab-placeholder';

export const metadata: Metadata = { title: 'Mérleg' };

export default function StockBalanceSheetPage() {
  return <TabPlaceholder title="Mérleg" plannedIn="Phase 07, T-07-07" />;
}
