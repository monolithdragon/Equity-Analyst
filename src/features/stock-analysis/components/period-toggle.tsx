import Link from 'next/link';
import type { TablePeriodType } from '@/application/dto/stock-analysis-view-model';
import { cn } from '@/lib/utils';
import { PERIOD_LABELS_HU } from '../period-param';

/**
 * Éves / negyedéves / TTM váltó linkekként (`?period=`): a választás az URL-ben van, így könyvjelzőzhető,
 * és a szerver csak a kért időszakot kéri le. Az aktív elem `aria-current="true"`.
 */
export function PeriodToggle({
  basePath,
  active,
  allowed,
}: {
  basePath: string;
  active: TablePeriodType;
  allowed: readonly TablePeriodType[];
}) {
  return (
    <nav aria-label="Időszak" className="inline-flex rounded-lg border border-hairline p-0.5">
      {allowed.map((period) => {
        const isActive = period === active;
        return (
          <Link
            key={period}
            href={period === allowed[0] ? basePath : `${basePath}?period=${period}`}
            aria-current={isActive ? 'true' : undefined}
            scroll={false}
            className={cn(
              'rounded-md px-3 py-1 text-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
              isActive ? 'bg-muted font-medium text-ink' : 'text-ink-muted hover:text-ink',
            )}
          >
            {PERIOD_LABELS_HU[period]}
          </Link>
        );
      })}
    </nav>
  );
}
