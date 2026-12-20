import type { Metadata } from 'next';
import { TabPlaceholder } from '@/features/stock-analysis/components/tab-placeholder';

export const metadata: Metadata = { title: 'Növekedés' };

export default function StockGrowthPage() {
  return <TabPlaceholder title="Növekedés" plannedIn="Phase 07, T-07-05" />;
}
