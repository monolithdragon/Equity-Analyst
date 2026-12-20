import { z } from 'zod';

/**
 * Frankfurter v2 `GET /v2/rates` válasza (T-06-01-ben ellenőrizve, 2026-12-19):
 * `[{ "date": "2026-12-18", "base": "EUR", "quote": "HUF", "rate": 365.7 }, …]`.
 * Nem közölt pénznemre és a forrás kezdete előtti dátumra üres tömb jön.
 */
export const FrankfurterRateSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  base: z.string().regex(/^[A-Z]{3}$/),
  quote: z.string().regex(/^[A-Z]{3}$/),
  rate: z.union([z.number(), z.string()]),
});

export const FrankfurterRatesResponseSchema = z.array(FrankfurterRateSchema);

export type FrankfurterRate = z.infer<typeof FrankfurterRateSchema>;
