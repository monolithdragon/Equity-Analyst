import type { Metadata } from 'next';
import { TabPlaceholder } from '@/features/stock-analysis/components/tab-placeholder';

export const metadata: Metadata = { title: 'Pénzügyi kimutatások' };

export default function StockFinancialsPage() {
  return <TabPlaceholder title="Pénzügyi kimutatások" plannedIn="Phase 07, T-07-04" />;
}
