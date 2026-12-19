import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="mx-auto max-w-xl p-8 text-center">
      <h1 className="text-2xl font-semibold">Az oldal nem található (404)</h1>
      <p className="mt-2 text-neutral-600">A keresett oldal nem létezik, vagy áthelyezték.</p>
      <Link href="/" className="mt-6 inline-block underline">
        Vissza az áttekintéshez
      </Link>
    </main>
  );
}
