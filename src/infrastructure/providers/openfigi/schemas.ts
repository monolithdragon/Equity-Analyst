import { z } from 'zod';

/**
 * OpenFIGI v3 – egy értékpapír-sor (T-06-06-ban rögzített valódi válaszok alapján, 2026-12-19).
 * A `figi` mindig van; a többi mező a Bloomberg-adatban néha `null`. Pénznemet az API nem ad.
 */
export const FigiRecordSchema = z.object({
  figi: z.string().regex(/^BBG[A-Z0-9]{9}$/),
  name: z.string().nullable(),
  ticker: z.string().nullable(),
  exchCode: z.string().nullable(),
  compositeFIGI: z.string().nullable(),
  securityType: z.string().nullable(),
  marketSector: z.string().nullable(),
  shareClassFIGI: z.string().nullable(),
  securityType2: z.string().nullable().optional(),
  securityDescription: z.string().nullable().optional(),
});

export type FigiRecord = z.infer<typeof FigiRecordSchema>;

/**
 * `POST /v3/mapping`: kérésenként tömb, tételenként (job) egy elem: `{ data }`, `{ warning }` (nincs találat)
 * vagy `{ error }` (hibás kérés). Mindhárom HTTP 200-zal érkezik.
 */
export const MappingJobResultSchema = z.union([
  z.object({ data: z.array(FigiRecordSchema) }),
  z.object({ warning: z.string() }),
  z.object({ error: z.string() }),
]);

export const MappingResponseSchema = z.array(MappingJobResultSchema);

/** `POST /v3/search`: `{ data, next? }`; találat nélkül `{ data: [] }`. */
export const SearchResponseSchema = z.object({
  data: z.array(FigiRecordSchema),
  next: z.string().optional(),
});
