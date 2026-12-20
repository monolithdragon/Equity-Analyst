'use client';

import { useEffect } from 'react';
import { ErrorState } from '@/components/feedback/error-state';
import { Button } from '@/components/ui/button';

/** Egy fül hibája: a fejléc és a többi fül működik tovább (Next.js 16.5: `error: unknown`, `retry`). */
export default function StockTabError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <ErrorState
      title="A fül tartalma nem tölthető be"
      description="A többi fül működik. Próbáld újra; ha a hiba ismétlődik, nézd meg a terminál naplóját."
      action={
        <Button variant="outline" size="sm" onClick={() => retry()}>
          Újrapróbálás
        </Button>
      }
    />
  );
}
