import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { LoginForm } from '@/features/auth/login-form';

export const metadata: Metadata = { title: 'Bejelentkezés' };

async function LoginFormWithNext({
  searchParams,
}: {
  searchParams: PageProps<'/login'>['searchParams'];
}) {
  const { next } = await searchParams;
  return <LoginForm next={typeof next === 'string' ? next : undefined} />;
}

export default function LoginPage({ searchParams }: PageProps<'/login'>) {
  return (
    <div className="space-y-6">
      <div className="space-y-1 text-center">
        <p className="text-sm font-medium text-ink-muted">Equity Analyst</p>
        <h1 className="text-2xl font-semibold text-ink">Bejelentkezés</h1>
      </div>
      {/* A keresési paraméter (`next`) csak kérésidőben ismert, ezért Suspense-be kerül (Cache Components). */}
      <Suspense fallback={<Skeleton className="h-64 w-full rounded-xl" />}>
        <LoginFormWithNext searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
