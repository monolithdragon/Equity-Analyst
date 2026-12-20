import type { Metadata } from 'next';
import { TabPlaceholder } from '@/features/stock-analysis/components/tab-placeholder';

export const metadata: Metadata = { title: 'DCF-értékelés' };

export default function StockDcfPage() {
  return (
    <TabPlaceholder
      title="DCF-értékelés"
      plannedIn="Phase 08 (DCF-értékelés, szenzitivitás, szcenáriók)"
    />
  );
}
