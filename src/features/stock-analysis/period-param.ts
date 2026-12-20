import type { TablePeriodType } from '@/application/dto/stock-analysis-view-model';

export const PERIOD_LABELS_HU: Readonly<Record<TablePeriodType, string>> = {
  FY: 'Éves',
  Q: 'Negyedéves',
  TTM: 'TTM',
};

/** A `?period=` keresőparaméter: csak az engedélyezett érték fogadható el, egyébként az első (alapértelmezés). */
export function parsePeriodParam<T extends TablePeriodType>(
  raw: string | string[] | undefined,
  allowed: readonly T[],
): T {
  const value = Array.isArray(raw) ? raw[0] : raw;
  return (allowed as readonly string[]).includes(value ?? '') ? (value as T) : allowed[0];
}
