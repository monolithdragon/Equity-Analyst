import type { Metadata } from 'next';
import { Suspense } from 'react';
import { DemoBadge } from '@/components/feedback/demo-badge';
import { LoadingSkeleton } from '@/components/feedback/loading-skeleton';
import { PageHeader } from '@/components/layout/page-header';
import { ThemeToggle } from '@/components/layout/theme-toggle';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ProviderStatusCard } from '@/features/settings/provider-status-card';

export const metadata: Metadata = { title: 'Beállítások' };

export default function SettingsPage() {
  return (
    <>
      <PageHeader title="Beállítások" description="Alapdeviza, téma, adatforrások." />
      <Card className="max-w-xl bg-surface">
        <CardHeader>
          <CardTitle className="text-base">Megjelenés</CardTitle>
        </CardHeader>
        <CardContent className="flex items-center justify-between gap-4">
          <p className="text-sm text-ink-muted">
            Téma: világos, sötét vagy a rendszer beállítása szerint.
          </p>
          <ThemeToggle />
        </CardContent>
      </Card>
      <Card className="mt-6 bg-surface">
        <CardHeader>
          <CardTitle className="text-base">Adatforrások</CardTitle>
        </CardHeader>
        <CardContent>
          {/* Kérésidejű adat (munkamenet, adatbázis) → Suspense (Cache Components). */}
          <Suspense fallback={<LoadingSkeleton rows={4} />}>
            <ProviderStatusCard />
          </Suspense>
        </CardContent>
      </Card>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <DemoBadge />
        <p className="text-sm text-ink-muted">Az alapdeviza (Phase 11) később kerül ide.</p>
      </div>
    </>
  );
}
