import type { Metadata } from 'next';
import { TabPlaceholder } from '@/features/stock-analysis/components/tab-placeholder';

export const metadata: Metadata = { title: 'Minőségi elemzés' };

export default function StockQualityPage() {
  return (
    <TabPlaceholder
      title="Minőségi elemzés"
      plannedIn="Phase 10 (12 minőségi szempont indoklással)"
    />
  );
}
