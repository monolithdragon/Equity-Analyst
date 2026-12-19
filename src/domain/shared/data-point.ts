import type { CurrencyCode } from './currency';
import type { Period } from './period';
import type { Unit } from './unit';

/** Adatszolgáltató azonosítója (pl. `sec_edgar`, `alpha_vantage`); a lista a Phase 06-ban véglegesül. */
export type ProviderId = string;

/** actual: tényleges · estimate: becsült · derived: más adatokból számolt · user_input: kézi bevitel · missing: nincs adat */
export type DataStatus = 'actual' | 'estimate' | 'derived' | 'user_input' | 'missing';
/** A: hivatalos bejelentés · B: aggregátor API · C: kibocsátói fájl · D: kézi bevitel */
export type DataQuality = 'A' | 'B' | 'C' | 'D';
export type DataDelay = 'realtime' | 'delayed' | 'end_of_day' | 'periodic';

/** Egy adat eredete: ki adta, mikor kértük le, mikor volt érvényes, mennyire megbízható. */
export interface Provenance {
  readonly providerId: ProviderId;
  /** Pl. SEC accession number, fájlnév, URL (lekérdezési paraméterek és kulcs nélkül). */
  readonly sourceRef?: string;
  /** ISO 8601 időbélyeg (UTC). */
  readonly fetchedAt: string;
  /** Az adat érvényességi / közzétételi dátuma. */
  readonly asOf?: string;
  readonly delay: DataDelay;
  readonly quality: DataQuality;
}

interface DataPointMeta {
  readonly unit: Unit;
  readonly currency?: CurrencyCode;
  readonly period?: Period;
  readonly provenance: Provenance;
}

/**
 * Egy adatpont forrással. A típus kikényszeríti, hogy a `null` érték mindig `missing` állapotú legyen,
 * és a `missing` állapotú adatnak ne lehessen értéke. Hiányzó adat helyére SOHA nem kerül 0.
 */
export type DataPoint<T> = DataPointMeta &
  (
    | { readonly value: T; readonly status: Exclude<DataStatus, 'missing'> }
    | { readonly value: null; readonly status: 'missing' }
  );

type MetaOptions = Partial<Pick<DataPointMeta, 'currency' | 'period'>>;

export function actualDataPoint<T>(
  value: T,
  unit: Unit,
  provenance: Provenance,
  options: MetaOptions = {},
): DataPoint<T> {
  return { value, status: 'actual', unit, provenance, ...options };
}

export function missingDataPoint<T>(
  unit: Unit,
  provenance: Provenance,
  options: MetaOptions = {},
): DataPoint<T> {
  return { value: null, status: 'missing', unit, provenance, ...options };
}

export function isMissing<T>(
  point: DataPoint<T>,
): point is DataPoint<T> & { value: null; status: 'missing' } {
  return point.status === 'missing';
}
