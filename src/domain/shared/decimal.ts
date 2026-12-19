import Decimal from 'decimal.js';
import { DomainValidationError } from './errors';

/**
 * A projekt egyetlen Decimal-konfigurációja (ADR-0004): 34 értékes jegy, banki kerekítés (ROUND_HALF_EVEN).
 * Mindenhol ezt a `D` „gyárat” használjuk, soha a globális `Decimal`-t, hogy a pontosság egységes legyen.
 */
export const D = Decimal.clone({
  precision: 34,
  rounding: Decimal.ROUND_HALF_EVEN,
  toExpNeg: -40,
  toExpPos: 40,
});
export type Dec = InstanceType<typeof D>;

/** Pontos decimális szöveg: opcionális mínuszjel, számjegyek, opcionális tizedesrész. Exponens, `+`, vessző nem megengedett. */
const DECIMAL_STRING = /^-?\d+(\.\d+)?$/;

export function isDecimalString(value: string): boolean {
  return DECIMAL_STRING.test(value);
}

/**
 * Szöveg → Decimal. Hibás bemenetnél `DomainValidationError`-t dob.
 * A rétegek határán (adapter, űrlap) kell meghívni, Zod-validálás után. Szám (`number`) szándékosan nem
 * fogadható el: a lebegőpontos érték már pontatlan lehet, mire ide ér.
 */
export function dec(value: string | Dec): Dec {
  if (typeof value === 'string') {
    if (!isDecimalString(value)) {
      throw new DomainValidationError(`Érvénytelen decimális érték: "${value}"`);
    }
    return new D(value);
  }
  return value;
}

/** Decimal → szöveg a rétegek közötti átadáshoz (exponens nélkül, kerekítés nélkül). */
export function toDecimalString(value: Dec): string {
  return value.toFixed();
}
