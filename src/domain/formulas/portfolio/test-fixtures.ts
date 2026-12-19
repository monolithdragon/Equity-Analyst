import { d, usd } from '../test-helpers';
import type { Trade } from './types';

/** A docs/06 3. fejezetének közös portfóliópéldája (a lefedettségmérés kihagyja). */
export const EXAMPLE_TRADES: readonly Trade[] = [
  { side: 'buy', date: '2025-01-10', quantity: d('10'), price: usd('100'), fee: usd('5') },
  { side: 'buy', date: '2025-03-10', quantity: d('10'), price: usd('120'), fee: usd('5') },
  { side: 'sell', date: '2025-06-10', quantity: d('5'), price: usd('130'), fee: usd('5') },
];
