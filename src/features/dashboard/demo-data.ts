/**
 * DEMO ADAT – kizárólag a felület bemutatására (Phase 03–10).
 * A Phase 11 a valós portfólióadatra cseréli. Minden felhasználási helyen DemoBadge kötelező.
 */
export const DEMO_BASE_CURRENCY = 'HUF';

export const DEMO_PORTFOLIO_SERIES: ReadonlyArray<{ date: string; value: number }> = [
  { date: '2026-07-31', value: 10_000_000 },
  { date: '2026-08-31', value: 10_240_000 },
  { date: '2026-09-30', value: 9_980_000 },
  { date: '2026-10-31', value: 10_410_000 },
  { date: '2026-11-30', value: 10_655_000 },
  { date: '2026-12-18', value: 10_720_000 },
];

export const DEMO_KPIS = {
  totalValue: 10_720_000,
  dailyChange: 52_300,
  dailyChangePct: 0.0049,
  twr: 0.072,
  realizedGain: 145_000,
  unrealizedGain: 575_000,
} as const;

export const DEMO_TOP_POSITIONS = [
  { name: 'DEMO Világ ETF', returnPct: 0.124 },
  { name: 'DEMO Tech Rt.', returnPct: 0.087 },
] as const;

export const DEMO_BOTTOM_POSITIONS = [
  { name: 'DEMO Energia Nyrt.', returnPct: -0.061 },
  { name: 'DEMO Feltörekvő ETF', returnPct: -0.023 },
] as const;

export const DEMO_ALERTS = [
  {
    id: 'concentration',
    title: 'Koncentrációs kockázat',
    description: 'A DEMO Tech Rt. súlya 28% – meghaladja a 25%-os egyedi pozíciókorlátot.',
  },
  {
    id: 'stale-data',
    title: 'Elavult adat',
    description: 'A DEMO Feltörekvő ETF összetétele 45 napnál régebbi.',
  },
] as const;
