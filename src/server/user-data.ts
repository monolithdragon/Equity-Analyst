import 'server-only';
import type { InstrumentViewRepository } from '@/application/ports/repositories';
import { createInstrumentViewRepository } from '@/infrastructure/db/repositories/instrument-view-repository';
import { createSupabaseServerClient } from '@/infrastructure/db/supabase/server-client';

/**
 * Felhasználói adat repository-jai – KÉRÉSENKÉNT, a bejelentkezett felhasználó munkamenetével (RLS érvényes).
 * Nem kerülhet a megosztott (secret kulcsos) containerbe, és nem tárolható globális változóban.
 */
export async function getInstrumentViewRepository(): Promise<InstrumentViewRepository> {
  return createInstrumentViewRepository(await createSupabaseServerClient());
}
