'use client';

import { type ReactNode, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface ChartContainerProps {
  title: string;
  /** A grafikon szöveges összefoglalója képernyőolvasóknak. */
  summary: string;
  chart: ReactNode;
  table: ReactNode;
  filters?: ReactNode;
  badges?: ReactNode;
}

/** Egységes grafikonkeret: cím, szűrősor, és grafikon ↔ táblázat váltó (akadálymentességi alternatíva). */
export function ChartContainer({
  title,
  summary,
  chart,
  table,
  filters,
  badges,
}: ChartContainerProps) {
  const [view, setView] = useState<'chart' | 'table'>('chart');
  return (
    <Card className="bg-surface">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CardTitle className="text-sm font-medium text-ink-muted">{title}</CardTitle>
          {badges}
        </div>
        <div className="flex items-center gap-2">
          {filters}
          <Button
            variant="outline"
            size="sm"
            onClick={() => setView(view === 'chart' ? 'table' : 'chart')}
            aria-pressed={view === 'table'}
          >
            {view === 'chart' ? 'Táblázat' : 'Grafikon'}
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <p className="sr-only">{summary}</p>
        {view === 'chart' ? chart : table}
      </CardContent>
    </Card>
  );
}
