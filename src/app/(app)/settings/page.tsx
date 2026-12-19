import type { Metadata } from 'next';
import { PagePlaceholder } from '@/components/feedback/page-placeholder';

export const metadata: Metadata = { title: 'Beállítások' };

export default function SettingsPage() {
  return (
    <PagePlaceholder
      title="Beállítások"
      description="Alapdeviza, téma, adatforrások."
      plannedPhase="03"
    />
  );
}
