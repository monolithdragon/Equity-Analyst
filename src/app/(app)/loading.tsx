export default function AppLoading() {
  return (
    <div role="status" aria-live="polite" className="space-y-3">
      <div className="h-8 w-48 animate-pulse rounded bg-neutral-200" />
      <div className="h-4 w-96 max-w-full animate-pulse rounded bg-neutral-200" />
      <span className="sr-only">Betöltés…</span>
    </div>
  );
}
