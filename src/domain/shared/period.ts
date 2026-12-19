import { DomainValidationError } from './errors';

/** Időszaktípus: pénzügyi év, félév, negyedév, utolsó 12 hónap (a DB `period_type` enumjával egyezik). */
export type PeriodType = 'FY' | 'H' | 'Q' | 'TTM';
export type FiscalPeriod = 'FY' | 'H1' | 'H2' | 'Q1' | 'Q2' | 'Q3' | 'Q4' | 'TTM';

/** ISO 8601 naptári dátum szövegként (`YYYY-MM-DD`), időzóna nélkül. */
export type IsoDate = string;

export interface Period {
  readonly type: PeriodType;
  readonly fiscalPeriod: FiscalPeriod;
  /** A pénzügyi év (nem feltétlenül a naptári év); TTM-nél lehet `null`. */
  readonly fiscalYear: number | null;
  readonly startDate: IsoDate | null;
  readonly endDate: IsoDate;
}

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

const ALLOWED_FISCAL_PERIODS: Readonly<Record<PeriodType, readonly FiscalPeriod[]>> = {
  FY: ['FY'],
  H: ['H1', 'H2'],
  Q: ['Q1', 'Q2', 'Q3', 'Q4'],
  TTM: ['TTM'],
};

/**
 * Valós naptári nap-e (`YYYY-MM-DD`). Visszaellenőrzi az összetevőket, mert a `Date`
 * a nem létező napot (pl. 2026-02-30) csendben továbbgörgetné.
 */
export function isIsoDate(value: string): value is IsoDate {
  const match = ISO_DATE.exec(value);
  if (!match) return false;
  const [, year, month, day] = match.map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
}

/** Időszak létrehozása ellenőrzéssel. Érvénytelen bemenetnél `DomainValidationError`-t dob (határon hívandó). */
export function createPeriod(input: Period): Period {
  const { type, fiscalPeriod, fiscalYear, startDate, endDate } = input;
  if (!ALLOWED_FISCAL_PERIODS[type].includes(fiscalPeriod)) {
    throw new DomainValidationError(
      `A(z) ${type} időszaktípushoz nem tartozhat ${fiscalPeriod} pénzügyi időszak`,
    );
  }
  if (!isIsoDate(endDate)) {
    throw new DomainValidationError(`Érvénytelen zárónap: "${endDate}"`);
  }
  if (startDate !== null) {
    if (!isIsoDate(startDate)) {
      throw new DomainValidationError(`Érvénytelen kezdőnap: "${startDate}"`);
    }
    // Az ISO dátumszövegek betűrendje megegyezik az időrenddel.
    if (startDate > endDate) {
      throw new DomainValidationError(`A kezdőnap (${startDate}) a zárónap (${endDate}) után van`);
    }
  }
  if (
    fiscalYear !== null &&
    (!Number.isInteger(fiscalYear) || fiscalYear < 1900 || fiscalYear > 2200)
  ) {
    throw new DomainValidationError(`Érvénytelen pénzügyi év: ${fiscalYear}`);
  }
  return { type, fiscalPeriod, fiscalYear, startDate, endDate };
}

/** Két időszak ugyanarra vonatkozik-e (típus, pénzügyi időszak és zárónap szerint) – a `PERIOD_MISMATCH` ellenőrzéséhez. */
export function isSamePeriod(a: Period, b: Period): boolean {
  return a.type === b.type && a.fiscalPeriod === b.fiscalPeriod && a.endDate === b.endDate;
}
