import { z } from 'zod';

/**
 * Alpha Vantage válaszformák – a T-06-01 valódi válaszai (saját kulccsal) és a dokumentáció nyilvános
 * `demo` kulcsos IBM-példái (BALANCE_SHEET, CASH_FLOW) alapján, 2026-12-19. A számok SZÖVEGEK
 * (pl. `"187.2000"`); a hiányzó érték a `"None"` szöveg.
 */

/** HTTP 200-zal érkező üzenet: túl sűrű hívás / napi keret / prémium végpont (`Information`, `Note`) vagy hibás hívás. */
export const MessageResponseSchema = z.union([
  z.object({ Information: z.string() }),
  z.object({ Note: z.string() }),
  z.object({ 'Error Message': z.string() }),
]);

export const SymbolSearchSchema = z.object({
  bestMatches: z.array(
    z.object({
      '1. symbol': z.string(),
      '2. name': z.string(),
      '3. type': z.string(),
      '4. region': z.string(),
      '8. currency': z.string(),
    }),
  ),
});

export type SymbolMatch = z.infer<typeof SymbolSearchSchema>['bestMatches'][number];

/** Ismeretlen jegyzésre a `Global Quote` üres objektum (`{}`) – ezért két lépésben validálunk. */
export const GlobalQuoteSchema = z.object({ 'Global Quote': z.record(z.string(), z.string()) });

export const QuoteFieldsSchema = z.object({
  '01. symbol': z.string(),
  '05. price': z.string(),
  '07. latest trading day': z.string(),
  '08. previous close': z.string().optional(),
});

const BarSchema = z.object({
  '1. open': z.string(),
  '2. high': z.string(),
  '3. low': z.string(),
  '4. close': z.string(),
  '5. volume': z.string(),
});

export type AvBar = z.infer<typeof BarSchema>;

/** Idősor: a kulcs a függvénytől függ (`Time Series (Daily)`, `Weekly Time Series`, `Monthly Time Series`). */
export const SeriesSchema = z.record(z.string(), z.unknown());
export const BarsSchema = z.record(z.string(), BarSchema);

export const DividendsSchema = z.object({
  data: z.array(
    z.object({
      ex_dividend_date: z.string(),
      payment_date: z.string().optional(),
      amount: z.string(),
    }),
  ),
});

/** SPLITS: `split_factor` szövegként (pl. "4.0000"); felosztás nélkül üres `data`. */
export const SplitsSchema = z.object({
  data: z.array(z.object({ effective_date: z.string(), split_factor: z.string() })),
});

export const EtfProfileSchema = z.object({
  net_expense_ratio: z.string(),
  last_updated: z.string(),
  holdings: z.array(z.object({ symbol: z.string(), description: z.string(), weight: z.string() })),
});

/** INCOME_STATEMENT / BALANCE_SHEET / CASH_FLOW: éves és negyedéves jelentések, mezőnként szöveges értékkel. */
export const StatementReportsSchema = z.object({
  annualReports: z.array(z.record(z.string(), z.string())),
  quarterlyReports: z.array(z.record(z.string(), z.string())),
});

export type StatementReports = z.infer<typeof StatementReportsSchema>;
