import { DomainValidationError } from './errors';

declare const currencyCodeBrand: unique symbol;

/**
 * Pénznemkód: ISO 4217 (pl. `HUF`, `EUR`) vagy piaci alegység (pl. `GBX` = penny).
 * „Márkázott” típus: csak a `currencyCode()` / `isCurrencyCode()` ellenőrzésén át lehet előállítani,
 * így egy tetszőleges szöveg nem kerülhet véletlenül pénznem helyére.
 */
export type CurrencyCode = string & { readonly [currencyCodeBrand]: true };

const CURRENCY_CODE = /^[A-Z]{3}$/;

export function isCurrencyCode(value: string): value is CurrencyCode {
  return CURRENCY_CODE.test(value);
}

/** Szöveg → `CurrencyCode`. Érvénytelen kódnál `DomainValidationError`-t dob (határon, validálás után hívandó). */
export function currencyCode(value: string): CurrencyCode {
  if (!isCurrencyCode(value)) {
    throw new DomainValidationError(`Érvénytelen pénznemkód: "${value}"`);
  }
  return value;
}
