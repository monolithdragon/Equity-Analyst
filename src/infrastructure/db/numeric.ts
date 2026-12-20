import { type Dec, dec, isDecimalString, toDecimalString } from '@/domain/shared/decimal';

/**
 * Pénzügyi érték átadása a PostgREST-nek (docs/05_DATABASE_DESIGN.md 1.9, ADR-0004).
 *
 * Írás: a `Dec` pontos decimális SZÖVEGKÉNT megy (`"123.4567890123456789"`); a PostgreSQL a JSON-szöveget
 * kerekítés nélkül alakítja `numeric`-ké. A generált adatbázistípus a `numeric` oszlopra `number`-t vár, ezért
 * a típus itt – és csak itt – szűkül át. (Az integrációs teszt a 20 jegyű pontosságot ellenőrzi.)
 *
 * Olvasás: a repository a `numeric` oszlopot `oszlop::text` alakban kéri le (a JSON-szám pontosságot vesztene).
 */
export function toNumeric(value: Dec): number {
  return toDecimalString(value) as unknown as number;
}

export function toNumericOrNull(value: Dec | null | undefined): number | null {
  return value == null ? null : toNumeric(value);
}

/** `numeric::text` → `Dec`; `null` → `null`. Hibás szövegnél `RepositoryError` (az adatbázis ilyet nem adhat). */
export function fromNumeric(text: string | null | undefined): Dec | null {
  if (text == null) return null;
  if (!isDecimalString(text)) throw new RepositoryError('numeric value is not a decimal string');
  return dec(text);
}

export function fromNumericRequired(text: string | null | undefined): Dec {
  const value = fromNumeric(text);
  if (value === null) throw new RepositoryError('required numeric value is null');
  return value;
}

/** Adatbázis-művelet hibája. Az üzenet a művelet neve – a Supabase hibaszövege (amely adatot tartalmazhat) nem. */
export class RepositoryError extends Error {
  constructor(operation: string) {
    super(`repository operation failed: ${operation}`);
    this.name = 'RepositoryError';
  }
}

/** `char(n)` oszlop értéke (a PostgreSQL szóközzel tölthet ki) → levágva. */
export function charColumn(value: string): string {
  return value.trim();
}
