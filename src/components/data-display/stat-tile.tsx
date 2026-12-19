import type { ReactNode } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';

interface StatTileProps {
  label: string;
  value: ReactNode;
  delta?: ReactNode;
  footnote?: ReactNode;
  size?: 'default' | 'hero';
}

export function StatTile({ label, value, delta, footnote, size = 'default' }: StatTileProps) {
  return (
    <Card className="h-full bg-surface">
      <CardContent className="space-y-1 p-4">
        <p className="text-sm font-medium text-ink-muted">{label}</p>
        <p
          className={cn(
            'font-semibold text-ink tabular-nums',
            size === 'hero' ? 'text-5xl' : 'text-2xl',
          )}
        >
          {value}
        </p>
        {delta ? <div className="text-sm">{delta}</div> : null}
        {footnote ? <div className="pt-1">{footnote}</div> : null}
      </CardContent>
    </Card>
  );
}
