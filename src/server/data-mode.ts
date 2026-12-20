import 'server-only';
import { getServerEnv } from '@/infrastructure/config/env';

/**
 * Fixture mód-e (`DATA_PROVIDER_MODE=fixture`, T-06-14): a szolgáltatói adat a rögzített válaszokból jön,
 * ezért a felület „MOCK” jelölést mutat. Hiányzó / hibás környezetnél `false` (a hibát a container jelzi).
 */
export function isFixtureMode(): boolean {
  try {
    return getServerEnv().DATA_PROVIDER_MODE === 'fixture';
  } catch {
    return false;
  }
}
