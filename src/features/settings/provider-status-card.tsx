import { ErrorState } from '@/components/feedback/error-state';
import { requireUser } from '@/server/auth';
import { getContainer } from '@/server/container';
import { isFixtureMode } from '@/server/data-mode';
import { ProviderStatusTable } from './provider-status-table';

/**
 * Az „Adatforrások” kártya tartalma (szerverkomponens). Kérésidőben olvas (munkamenet, adatbázis), ezért a hívó
 * `<Suspense>`-be teszi. Hibánál csak ez a kártya mutat hibaállapotot, a Beállítások oldal többi része működik.
 */
export async function ProviderStatusCard() {
  await requireUser();
  const summary = await loadSummary();
  if (!summary) {
    return (
      <ErrorState
        title="Az adatforrások állapota most nem tölthető be"
        description="Az adatbázis nem érhető el. Próbáld újra később."
      />
    );
  }
  return <ProviderStatusTable summary={summary} fixtureMode={isFixtureMode()} />;
}

/** Csak az adatbetöltés van a try-ban (a renderelési hibát az `error.tsx` határ kezeli). */
async function loadSummary() {
  try {
    const container = await getContainer();
    return await container.getProviderStatus.execute();
  } catch (error) {
    console.error(
      JSON.stringify({
        event: 'provider_status_failed',
        errorName: error instanceof Error ? error.name : typeof error,
      }),
    );
    return null;
  }
}
