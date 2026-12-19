import type { Metadata } from 'next';
import { DemoBadge } from '@/components/feedback/demo-badge';
import { PageHeader } from '@/components/layout/page-header';
import { ThemeToggle } from '@/components/layout/theme-toggle';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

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
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <DemoBadge />
        <p className="text-sm text-ink-muted">
          Az alapdeviza (Phase 11) és az adatforrások állapota (Phase 06) később kerül ide.
        </p>
      </div>
    </>
  );
}
