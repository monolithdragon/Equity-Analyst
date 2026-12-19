import 'server-only';
import { z } from 'zod';

/** Üres szöveg (`KULCS=`) → „nincs megadva”, hogy az opcionális és az alapértelmezett értékek működjenek. */
const emptyToUndefined = (value: unknown) => (value === '' ? undefined : value);
const optionalString = z.preprocess(emptyToUndefined, z.string().optional());

const ServerEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.preprocess(emptyToUndefined, z.url({ protocol: /^https?$/ })),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.preprocess(emptyToUndefined, z.string().min(20)),
  SUPABASE_SECRET_KEY: z.preprocess(emptyToUndefined, z.string().min(20)),
  DATA_PROVIDER_MODE: z.preprocess(emptyToUndefined, z.enum(['live', 'fixture']).default('live')),
  // A Phase 06/10 változói itt még opcionálisak; a saját fázisukban válnak kötelezővé.
  SEC_USER_AGENT: optionalString,
  ALPHA_VANTAGE_API_KEY: optionalString,
});

export type ServerEnv = z.infer<typeof ServerEnvSchema>;

/** A környezeti változók hibája. Az üzenet CSAK a változók nevét tartalmazza, az értéküket soha. */
export class EnvValidationError extends Error {
  constructor(public readonly variableNames: readonly string[]) {
    super(
      `Hiányzó vagy érvénytelen környezeti változó(k): ${variableNames.join(', ')}. Lásd: .env.example`,
    );
    this.name = 'EnvValidationError';
  }
}

/** Tiszta függvény: tetszőleges forrásból (tesztben objektum, élesben `process.env`) validál. */
export function parseServerEnv(source: Readonly<Record<string, string | undefined>>): ServerEnv {
  const parsed = ServerEnvSchema.safeParse(source);
  if (!parsed.success) {
    const names = [...new Set(parsed.error.issues.map((issue) => issue.path.join('.')))];
    throw new EnvValidationError(names);
  }
  return parsed.data;
}

let cached: ServerEnv | undefined;

/** A validált szerveroldali környezeti változók (első híváskor ellenőrizve, utána gyorsítótárból). */
export function getServerEnv(): ServerEnv {
  cached ??= parseServerEnv(process.env);
  return cached;
}
