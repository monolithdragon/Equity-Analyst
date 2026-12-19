import { NBSP } from './constants';
import { formatNumber } from './number';
import type { NumericInput } from './numeric-input';

const SCALES = [
  { divisor: 1e12, suffix: 'e Mrd' },
  { divisor: 1e9, suffix: 'Mrd' },
  { divisor: 1e6, suffix: 'M' },
  { divisor: 1e3, suffix: 'e' },
] as const;

/** Rövidített nagy szám (pl. 1,23 Mrd). Csak megjelenítésre: a skála kiválasztása számmal történik. */
export function formatCompact(value: NumericInput, decimals = 2): string {
  const numeric = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(numeric)) {
    throw new RangeError('A formázandó szám nem véges.');
  }
  const scale = SCALES.find((s) => Math.abs(numeric) >= s.divisor);
  if (!scale) {
    return formatNumber(value, { decimals: 0 });
  }
  return `${formatNumber(numeric / scale.divisor, { decimals })}${NBSP}${scale.suffix}`;
}
