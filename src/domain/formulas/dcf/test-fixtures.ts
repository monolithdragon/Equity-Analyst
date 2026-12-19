import { D, type Dec } from '@/domain/shared/decimal';
import { d, USD } from '../test-helpers';
import type { FcffDcfAssumptions } from './types';

/** A DCF-tesztek közös adatai (a lefedettségmérés kihagyja). */

/** A docs/06 5.3 ellenőrzött példája (FCFF). */
export const VERIFIED_FCFF: FcffDcfAssumptions = {
  method: 'fcff',
  currency: USD,
  baseCashFlow: d('100'),
  growthRates: [d('0.10'), d('0.10'), d('0.10')],
  discountRate: d('0.10'),
  terminalGrowth: d('0.03'),
  netDebt: d('350'),
  minorityInterest: d('0'),
  preferredEquity: d('0'),
  dilutedShares: d('50'),
  currentPrice: d('22'),
};

/** Pontos tört a tesztek elvárt értékeihez (pl. `199/7`). */
export const fraction = (numerator: string, denominator: string): Dec =>
  new D(numerator).div(denominator);
