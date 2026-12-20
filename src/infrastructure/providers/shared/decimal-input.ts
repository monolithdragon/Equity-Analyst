import { D, isDecimalString } from '@/domain/shared/decimal';

/**
 * Külső API számértéke → pontos decimális szöveg (a `dec()` bemenete), vagy `null`, ha nem értelmezhető.
 *
 * - JSON-szám (pl. `0.0027324`): a `JSON.parse` már `number`-ré alakította. A legrövidebb pontos decimális
 *   alakját vesszük (a forrás saját pontosságán belül nincs veszteség), az exponenst (`1e-7`) kiírjuk.
 * - Szöveg (pl. Alpha Vantage `"187.2000"`): csak pontos decimális szöveget fogadunk el; a záró nullák maradnak.
 * - `NaN`, `Infinity`, üres szöveg, `"None"`, exponenses vagy vesszős szöveg → `null` (hiányzó adat, nem 0).
 */
export function toDecimalInput(value: unknown): string | null {
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return null;
    return new D(value).toFixed();
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return isDecimalString(trimmed) ? trimmed : null;
  }
  return null;
}
