import type { IsoDate } from '@/domain/shared/period';

const DAY_MS = 86_400_000;
/** Ha a zárónap a hónap első hetébe esik (52/53 hetes év), az előző hónap zárásának számít. */
const EARLY_MONTH_LAST_DAY = 7;

/** Időtartam (nap) → időszaktípus. Az 52/53 hetes évek (364/371 nap) és 13/14 hetes negyedévek (91/98) is beleférnek. */
export const ANNUAL_DAYS = { min: 350, max: 380 } as const;
export const QUARTER_DAYS = { min: 84, max: 98 } as const;

/** Napok száma két ISO-dátum között (`end − start`). */
export function daysBetween(start: IsoDate, end: IsoDate): number {
  return Math.round((Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / DAY_MS);
}

/** A zárónap „pénzügyi hónapja”: a hónap első hetébe eső zárónap az előző hónaphoz tartozik. */
export function fiscalMonthEnd(end: IsoDate): { year: number; month: number } {
  const [year, month, day] = end.split('-').map(Number);
  if (day > EARLY_MONTH_LAST_DAY) return { year, month };
  return month === 1 ? { year: year - 1, month: 12 } : { year, month: month - 1 };
}

/** Időtartam → `FY` / `Q` / `null` (egyéb, pl. 6 vagy 9 hónapos halmozott időszak). */
export function classifyDuration(start: IsoDate, end: IsoDate): 'FY' | 'Q' | null {
  const days = daysBetween(start, end);
  if (days >= ANNUAL_DAYS.min && days <= ANNUAL_DAYS.max) return 'FY';
  if (days >= QUARTER_DAYS.min && days <= QUARTER_DAYS.max) return 'Q';
  return null;
}
