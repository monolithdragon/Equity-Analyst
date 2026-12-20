import { type CurrencyCode, currencyCode } from '@/domain/shared/currency';

/**
 * Piaci alegységek a szolgáltatói írásmódban → belső kód. A londoni penny többféleképpen jön
 * (FMP: `GBp`); a belső kód `GBX` (a `currencies` táblában van, 0,01 GBP).
 */
const SUBUNIT_ALIASES: Readonly<Record<string, string>> = { GBp: 'GBX', GBX: 'GBX', GBx: 'GBX' };

/**
 * Olyan alegységek, amelyeket NEM támogatunk, és amelyek nagybetűsítve ISO-kódnak látszanának – pl. a dél-afrikai
 * cent (`ZAc` → „ZAC”) vagy az izraeli agora (`ILA`). Ezek fő pénznemként kezelve 100-szoros árhibát okoznának.
 */
const UNSUPPORTED_SUBUNITS = new Set(['ZAc', 'ZAC', 'ILA', 'ILa', 'ILs']);

/**
 * Külső pénznemmező → `CurrencyCode`, vagy `null`, ha nem értelmezhető vagy nem támogatott alegység.
 * Szándékosan NEM nagybetűsít: a kis- és nagybetű a szolgáltatóknál alegységet jelölhet (`GBp` ≠ `GBP`).
 */
export function toCurrencyCode(value: unknown): CurrencyCode | null {
  if (typeof value !== 'string') return null;
  const text = value.trim();
  const alias = SUBUNIT_ALIASES[text];
  if (alias) return currencyCode(alias);
  if (UNSUPPORTED_SUBUNITS.has(text) || !/^[A-Z]{3}$/.test(text)) return null;
  return currencyCode(text);
}
