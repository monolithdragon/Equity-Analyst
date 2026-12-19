'use client';

import { useEffect } from 'react';

/**
 * Next.js 16.5: a hibahatár propjai `error` (típusa `unknown`) és `retry`.
 * A `retry()` újra lekéri és újra megjeleníti a szegmenst (a régebbi `reset()` ezt nem teszi meg).
 */
interface AppErrorProps {
  error: unknown;
  retry: () => void;
}

function getDigest(error: unknown): string | null {
  if (error instanceof Error && 'digest' in error && typeof error.digest === 'string') {
    return error.digest;
  }
  return null;
}

export default function AppError({ error, retry }: AppErrorProps) {
  useEffect(() => {
    // A részletes hiba a böngésző konzoljába kerül; a felhasználó csak érthető üzenetet lát.
    console.error(error);
  }, [error]);

  const digest = getDigest(error);

  return (
    <section role="alert" className="space-y-4">
      <h1 className="text-xl font-semibold">Hiba történt az oldal betöltése közben</h1>
      <p className="text-ink-muted">
        Próbáld újra. Ha a hiba ismétlődik, nézd meg a terminál naplóját.
      </p>
      {digest ? <p className="text-xs text-ink-muted">Hibakód: {digest}</p> : null}
      <button
        type="button"
        onClick={() => retry()}
        className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
      >
        Újrapróbálás
      </button>
    </section>
  );
}
