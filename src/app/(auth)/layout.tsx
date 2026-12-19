import type { ReactNode } from 'react';

interface AuthLayoutProps {
  children: ReactNode;
}

/** Bejelentkezés előtti oldalak kerete (oldalsáv és felső sáv nélkül). */
export default function AuthLayout({ children }: Readonly<AuthLayoutProps>) {
  return (
    <main id="main-content" className="flex min-h-dvh items-center justify-center bg-page p-4">
      <div className="w-full max-w-sm">{children}</div>
    </main>
  );
}
