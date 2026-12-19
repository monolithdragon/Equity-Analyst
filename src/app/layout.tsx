import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'Equity Analyst', template: '%s · Equity Analyst' },
  description: 'Személyes részvény-, ETF- és portfólióelemző',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="hu">
      <body className="min-h-dvh bg-neutral-50 text-neutral-900 antialiased">{children}</body>
    </html>
  );
}
