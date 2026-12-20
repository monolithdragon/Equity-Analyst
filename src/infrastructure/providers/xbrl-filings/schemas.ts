import { z } from 'zod';

/**
 * filings.xbrl.org – egy bejelentés (JSON:API) a `GET /api/entities/{LEI}/filings` válaszában
 * (T-06-08-ban valódi OTP-válaszon ellenőrizve, 2026-12-19). Nyelvi változatonként külön bejelentés van
 * (pl. `…-en.json`, `…-hu.json`); a hibás validálású bejelentésnél a `json_url` `null`.
 */
export const FilingSchema = z.object({
  id: z.string(),
  attributes: z.object({
    period_end: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    fxo_id: z.string().nullable().optional(),
    published: z.string().nullable().optional(),
    date_added: z.string().nullable().optional(),
    sha256: z.string().nullable().optional(),
    json_url: z.string().nullable(),
    error_count: z.number().int().nullable().optional(),
  }),
});

export type Filing = z.infer<typeof FilingSchema>;

export const FilingsResponseSchema = z.object({ data: z.array(FilingSchema) });

/**
 * xBRL-JSON (https://xbrl.org/2021/xbrl-json). A tényeket a normalizáló egyenként validálja
 * (`XbrlFactSchema`), mert egy teljes jelentés 10–20 MB.
 */
export const XbrlJsonSchema = z.object({
  documentInfo: z.object({ documentType: z.literal('https://xbrl.org/2021/xbrl-json') }),
  facts: z.record(z.string(), z.unknown()),
});

export type XbrlJson = z.infer<typeof XbrlJsonSchema>;

/** Egy tény: a `value` kanonikus szöveg (pl. `"1146325000000.0"`); a dimenziók között lehet tengely és nyelv is. */
export const XbrlFactSchema = z.object({
  value: z.union([z.string(), z.number()]).nullable(),
  dimensions: z
    .record(z.string(), z.string())
    .refine(
      (dimensions) =>
        typeof dimensions.concept === 'string' && typeof dimensions.period === 'string',
    ),
});

export type XbrlFact = z.infer<typeof XbrlFactSchema>;
