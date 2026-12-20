import Link from 'next/link';

/** Ismeretlen vagy érvénytelen részvényazonosító (T-07-02). */
export function StockNotFound() {
  return (
    <section className="mx-auto max-w-xl space-y-3 py-8 text-center">
      <h1 className="text-2xl font-semibold text-ink">A részvény nem található</h1>
      <p className="text-ink-muted">
        A hivatkozás érvénytelen, vagy a részvény már nincs az adatbázisban. Keress rá újra a felső
        keresőben (Ctrl+K).
      </p>
      <Link href="/stocks" className="inline-block underline">
        Vissza a részvénylistához
      </Link>
    </section>
  );
}
