/**
 * Domain-szintű érvénytelen bemenet (programozási vagy határ-hiba).
 *
 * Csak a rétegek határán (adapter, űrlap, DB-leképezés) várható – Zod-validálás után már nem fordulhat elő.
 * A várható üzleti helyzeteket (pl. nulla nevező) NEM kivétellel, hanem `CalcResult` hibával jelezzük.
 * A `RangeError`-ból származik, így a beépített hibakezelés is felismeri.
 */
export class DomainValidationError extends RangeError {
  readonly code = 'DOMAIN_VALIDATION_ERROR';

  constructor(message: string) {
    super(message);
    this.name = 'DomainValidationError';
  }
}
