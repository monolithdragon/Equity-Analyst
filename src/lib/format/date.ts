import { LOCALE } from './constants';

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/** "2026-12-19" → "2026. 12. 19." (időzóna-eltolás nélkül) */
export function formatDate(isoDate: string): string {
  if (!DATE_ONLY.test(isoDate)) {
    throw new RangeError(`Érvénytelen dátum (ÉÉÉÉ-HH-NN kell): "${isoDate}"`);
  }
  const date = new Date(`${isoDate}T00:00:00Z`);
  // A JavaScript a nem létező napot (pl. 2026-02-30) csendben továbbgörgeti (→ 03-02), ezért
  // a visszaalakított dátumnak pontosan egyeznie kell a bemenettel.
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== isoDate) {
    throw new RangeError(`Nem létező dátum: "${isoDate}"`);
  }
  return new Intl.DateTimeFormat(LOCALE, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone: 'UTC',
  }).format(date);
}

/** ISO időbélyeg → helyi (alapértelmezés: budapesti) dátum és idő. */
export function formatDateTime(isoTimestamp: string, timeZone = 'Europe/Budapest'): string {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) {
    throw new RangeError(`Érvénytelen időbélyeg: "${isoTimestamp}"`);
  }
  return new Intl.DateTimeFormat(LOCALE, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    timeZone,
  }).format(date);
}
