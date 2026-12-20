import { z } from 'zod';

/**
 * Financial Modeling Prep `stable` API – a T-06-01 valódi válaszai alapján (saját ingyenes kulccsal, 2026-12-19).
 * A számok JSON-számok. Az ingyenes keret csak USA-jegyzést szolgál ki: más szimbólumra / végpontra HTTP 402
 * (szöveges törzzsel). Hibás kulcsra HTTP 401 + `{ "Error Message": … }`.
 */
const num = z.number();
const optionalNum = z.number().nullable().optional();

export const SearchResultSchema = z.array(
  z.object({
    symbol: z.string(),
    name: z.string().nullable(),
    currency: z.string().nullable(),
    exchange: z.string().nullable(),
  }),
);

export type FmpSearchResult = z.infer<typeof SearchResultSchema>[number];

export const QuoteSchema = z.array(
  z.object({
    symbol: z.string(),
    price: num,
    previousClose: optionalNum,
    timestamp: z.number().int().positive(),
  }),
);

export const EodSchema = z.array(
  z.object({
    date: z.string(),
    open: optionalNum,
    high: optionalNum,
    low: optionalNum,
    close: num,
    volume: optionalNum,
  }),
);

export type FmpEodBar = z.infer<typeof EodSchema>[number];

export const DividendsSchema = z.array(
  z.object({
    date: z.string(),
    paymentDate: z.string().nullable().optional(),
    dividend: num,
  }),
);

/** income-statement / balance-sheet-statement / cash-flow-statement: közös fejléc + számmezők. */
export const StatementRowsSchema = z.array(
  z
    .object({
      date: z.string(),
      reportedCurrency: z.string().nullable(),
      fiscalYear: z.union([z.string(), z.number()]),
      period: z.string(),
      filingDate: z.string().nullable().optional(),
    })
    .catchall(z.unknown()),
);

export type FmpStatementRow = z.infer<typeof StatementRowsSchema>[number];

export const ErrorMessageSchema = z.object({ 'Error Message': z.string() });
