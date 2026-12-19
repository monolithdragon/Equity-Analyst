import { DemoBadge } from './demo-badge';

interface PagePlaceholderProps {
  title: string;
  description: string;
  plannedPhase: string;
}

export function PagePlaceholder({ title, description, plannedPhase }: PagePlaceholderProps) {
  return (
    <section aria-labelledby="page-title" className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 id="page-title" className="text-2xl font-semibold">
          {title}
        </h1>
        <DemoBadge />
      </div>
      <p className="text-ink-muted">{description}</p>
      <p className="text-sm text-ink-muted">
        Ez az oldal a Phase {plannedPhase} során készül el. Jelenleg csak a váz látható.
      </p>
    </section>
  );
}
