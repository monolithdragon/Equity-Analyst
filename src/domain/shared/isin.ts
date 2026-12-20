/** ISIN (ISO 6166): 2 betűs országkód + 9 alfanumerikus karakter + 1 ellenőrző számjegy. */
const ISIN_FORMAT = /^[A-Z]{2}[A-Z0-9]{9}[0-9]$/;

const CHAR_CODE_A = 'A'.charCodeAt(0);
const LETTER_OFFSET = 10;

/**
 * Érvényes ISIN-e (formátum ÉS ellenőrző számjegy). A betűk számmá alakulnak (A = 10 … Z = 35),
 * majd a teljes számjegysorozatra a Luhn-algoritmus fut (az ellenőrző számjeggyel együtt 0-ra kell kijönnie).
 * Kis- és nagybetű-érzékeny: a hívó előbb nagybetűsítsen.
 */
export function isValidIsin(value: string): boolean {
  if (!ISIN_FORMAT.test(value)) return false;

  let digits = '';
  for (const char of value) {
    digits +=
      char >= 'A' && char <= 'Z' ? String(char.charCodeAt(0) - CHAR_CODE_A + LETTER_OFFSET) : char;
  }

  let sum = 0;
  let double = false;
  for (let index = digits.length - 1; index >= 0; index--) {
    let digit = Number(digits[index]);
    if (double) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    double = !double;
  }
  return sum % 10 === 0;
}
