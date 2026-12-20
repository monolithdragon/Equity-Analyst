import type { Metadata } from 'next';
import { TabPlaceholder } from '@/features/stock-analysis/components/tab-placeholder';

export const metadata: Metadata = { title: 'AI-elemzés' };

export default function StockAiPage() {
  return (
    <TabPlaceholder
      title="AI-elemzés"
      plannedIn="Phase 10 (AI-elemzés, szabályalapú tartalékkal)"
    />
  );
}
