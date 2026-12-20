import { EmptyState } from '@/components/feedback/empty-state';

/**
 * Egy még el nem készült fül helye: megnevezi, melyik fázisban / feladatban készül el.
 * Nem mutat adatot, ezért nincs DEMO-jelölés, és nincs `h1` (azt a fejléc adja).
 */
export function TabPlaceholder({ title, plannedIn }: { title: string; plannedIn: string }) {
  return (
    <section aria-labelledby="tab-title" className="space-y-4">
      <h2 id="tab-title" className="text-xl font-semibold text-ink">
        {title}
      </h2>
      <EmptyState title="Ez a fül még készül" description={`Elkészül: ${plannedIn}.`} />
    </section>
  );
}
