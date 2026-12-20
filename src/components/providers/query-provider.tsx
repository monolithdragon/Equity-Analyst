'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { type ReactNode, useState } from 'react';

/**
 * TanStack Query kliensoldali gyorsítótár (kereső). Az ismételt próbálkozás ki van kapcsolva: egy hibás keresés
 * újrapróbálása a szűk szolgáltatói kvótát fogyasztaná (a szerver úgyis végigpróbálja a fallback-láncot).
 */
export function QueryProvider({ children }: { children: ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { retry: false, refetchOnWindowFocus: false, staleTime: 5 * 60 * 1000 },
        },
      }),
  );
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
