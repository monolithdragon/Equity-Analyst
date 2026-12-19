'use client';

interface GlobalErrorProps {
  error: unknown;
  retry: () => void;
}

function getDigest(error: unknown): string | null {
  if (error instanceof Error && 'digest' in error && typeof error.digest === 'string') {
    return error.digest;
  }
  return null;
}

/**
 * Akkor jelenik meg, ha maga a gyökér-layout hibázik – ezért saját <html> és <body> kell,
 * és a globals.css stílusai itt nem érvényesek (ezért inline stílus).
 * A `metadata` export itt nem támogatott, ezért a React <title> elemét használjuk.
 */
export default function GlobalError({ error, retry }: GlobalErrorProps) {
  const digest = getDigest(error);

  return (
    <html lang="hu">
      <body style={{ fontFamily: 'system-ui, sans-serif', padding: 32 }}>
        <title>Váratlan hiba · Equity Analyst</title>
        <h1>Váratlan hiba történt</h1>
        <p>Az alkalmazás nem tudta megjeleníteni az oldalt.</p>
        {digest ? <p>Hibakód: {digest}</p> : null}
        <button type="button" onClick={() => retry()}>
          Újrapróbálás
        </button>
      </body>
    </html>
  );
}
