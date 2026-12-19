import { ArrowDownRight, ArrowUpRight, type LucideIcon, Minus } from 'lucide-react';
import { cn } from '@/lib/utils';

export type DeltaDirection = 'up' | 'down' | 'flat';

const STYLES: Record<DeltaDirection, { className: string; srLabel: string; Icon: LucideIcon }> = {
  up: { className: 'text-gain', srLabel: 'emelkedés', Icon: ArrowUpRight },
  down: { className: 'text-loss', srLabel: 'csökkenés', Icon: ArrowDownRight },
  flat: { className: 'text-ink-muted', srLabel: 'változatlan', Icon: Minus },
};

interface DeltaValueProps {
  /** A már formázott, előjeles szöveg (pl. "+1,25%" vagy "−3 200 Ft"). */
  text: string;
  direction: DeltaDirection;
}

/** Változás: előjel + ikon + szín együtt – a szín sosem az egyetlen jel. */
export function DeltaValue({ text, direction }: DeltaValueProps) {
  const { className, srLabel, Icon } = STYLES[direction];
  return (
    <span className={cn('inline-flex items-center gap-1 font-medium tabular-nums', className)}>
      <Icon className="size-4" aria-hidden="true" />
      <span>{text}</span>
      <span className="sr-only">({srLabel})</span>
    </span>
  );
}
