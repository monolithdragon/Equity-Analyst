import { z } from 'zod';

const ISO_DATE = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

/**
 * Egy XBRL-tény a `companyfacts` válaszban. Figyelem: az `fy` / `fp` a BEJELENTÉS pénzügyi éve és
 * időszaka, nem a tényé – ezért a normalizáló nem használja, az időszakot a `start` / `end` adja.
 */
export const SecFactSchema = z.object({
  start: ISO_DATE.optional(),
  end: ISO_DATE,
  val: z.number(),
  accn: z.string().min(1),
  form: z.string(),
  filed: ISO_DATE,
});

export type SecFact = z.infer<typeof SecFactSchema>;

/**
 * `GET /api/xbrl/companyfacts/CIK##########.json` – csak a szerkezetet validáljuk; az egyes tényeket a
 * normalizáló a felhasznált címkéknél egyenként (`SecFactSchema`) ellenőrzi, mert a teljes válasz több MB.
 */
export const CompanyFactsSchema = z.object({
  cik: z.number().int().positive(),
  entityName: z.string(),
  facts: z.record(
    z.string(),
    z.record(z.string(), z.object({ units: z.record(z.string(), z.array(z.unknown())) })),
  ),
});

export type CompanyFacts = z.infer<typeof CompanyFactsSchema>;

/** `GET https://www.sec.gov/files/company_tickers_exchange.json` – oszlopos formátum. */
export const TickersExchangeSchema = z.object({
  fields: z.tuple([
    z.literal('cik'),
    z.literal('name'),
    z.literal('ticker'),
    z.literal('exchange'),
  ]),
  data: z.array(
    z.tuple([z.number().int().positive(), z.string(), z.string(), z.string().nullable()]),
  ),
});
