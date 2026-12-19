import type { Dec } from '@/domain/shared/decimal';
import type { Money } from '@/domain/shared/money';
import type { IsoDate } from '@/domain/shared/period';

/** Egy instrumentum vétele vagy eladása (egy pozíción belül minden összeg azonos pénznemű). */
export interface Trade {
  readonly side: 'buy' | 'sell';
  readonly date: IsoDate;
  /** Darabszám (> 0). */
  readonly quantity: Dec;
  /** Egységár (≥ 0). */
  readonly price: Money;
  /** Tranzakciós díj (≥ 0); ha nem volt, kifejezetten 0. */
  readonly fee: Money;
}

/**
 * Bekerülési érték módszere: `average` (súlyozott átlagár, alapértelmezés) vagy `fifo` (először vett, először eladott).
 * Az alkalmazás nem adószámítási eszköz.
 */
export type CostBasisMethod = 'average' | 'fifo';
