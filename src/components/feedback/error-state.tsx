import { CircleX } from 'lucide-react';
import type { ReactNode } from 'react';

interface ErrorStateProps {
  title: string;
  description: string;
  action?: ReactNode;
  technicalDetails?: string;
}

export function ErrorState({ title, description, action, technicalDetails }: ErrorStateProps) {
  return (
    <div role="alert" className="space-y-2 rounded-xl border border-status-critical/40 p-4">
      <p className="flex items-center gap-2 font-medium text-ink">
        <CircleX className="size-4 text-status-critical" aria-hidden="true" /> {title}
      </p>
      <p className="text-sm text-ink-muted">{description}</p>
      {action}
      {technicalDetails ? (
        <details className="text-xs text-ink-muted">
          <summary>Technikai részletek</summary>
          <pre className="mt-1 whitespace-pre-wrap">{technicalDetails}</pre>
        </details>
      ) : null}
    </div>
  );
}
