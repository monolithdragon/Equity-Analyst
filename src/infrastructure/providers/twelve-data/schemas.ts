import { z } from 'zod';

/**
 * Twelve Data – a T-06-01 valódi válaszai (saját Basic kulccsal) és a dokumentáció nyilvános `demo` kulcsos
 * AAPL-idősora (2026-12-19). A számok szövegek (pl. `"337.76001"` – a Twelve Data saját kerekítése).
 * Hibánál `{ code, message, status: "error" }` (HTTP 4xx-szel, de 200-zal is előfordulhat).
 */
export const ErrorBodySchema = z.object({
  status: z.literal('error'),
  code: z.number().int(),
  message: z.string(),
});

export const SymbolSearchSchema = z.object({
  data: z.array(
    z.object({
      symbol: z.string(),
      instrument_name: z.string(),
      mic_code: z.string(),
      instrument_type: z.string(),
      currency: z.string(),
    }),
  ),
  status: z.literal('ok'),
});

export type TdSearchRow = z.infer<typeof SymbolSearchSchema>['data'][number];

export const QuoteSchema = z.object({
  symbol: z.string(),
  mic_code: z.string(),
  currency: z.string(),
  datetime: z.string(),
  close: z.string(),
  previous_close: z.string().optional(),
  last_quote_at: z.number().int().positive().optional(),
});

export const TimeSeriesSchema = z.object({
  meta: z.object({
    symbol: z.string(),
    currency: z.string(),
    mic_code: z.string(),
    interval: z.string(),
  }),
  values: z.array(
    z.object({
      datetime: z.string(),
      open: z.string(),
      high: z.string(),
      low: z.string(),
      close: z.string(),
      volume: z.string().optional(),
    }),
  ),
  status: z.literal('ok'),
});

export type TdBar = z.infer<typeof TimeSeriesSchema>['values'][number];
