import type { ReactNode } from 'react';
import { AppShell } from '@/components/layout/app-shell';

interface AppLayoutProps {
  children: ReactNode;
}

export default function AppLayout({ children }: Readonly<AppLayoutProps>) {
  return <AppShell>{children}</AppShell>;
}
