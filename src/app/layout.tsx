import type { Metadata } from 'next';
import { ThemeProvider } from '@/components/layout/theme-provider';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'Equity Analyst', template: '%s · Equity Analyst' },
  description: 'Személyes részvény-, ETF- és portfólióelemző',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    // A téma osztálya (`dark`) csak a böngészőben derül ki, ezért kell a suppressHydrationWarning.
    <html lang="hu" suppressHydrationWarning>
      <body className="min-h-dvh bg-page text-ink antialiased">
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <TooltipProvider>
            {children}
            <Toaster richColors closeButton />
          </TooltipProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
