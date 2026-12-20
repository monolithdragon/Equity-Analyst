'use client';

import { RefreshCw } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { refreshInstrumentAction } from '@/server/actions/instruments';

const STATUS_MESSAGES = {
  success: 'Az adatok frissítve.',
  partial: 'Részleges frissítés: nem minden adat érhető el (kvóta vagy hiányzó forrás).',
  failed: 'A frissítés nem sikerült. Az utolsó tárolt adatok látszanak.',
} as const;

/** „Frissítés”: a frissességi időt (TTL) figyelmen kívül hagyja, a kvótát nem. */
export function RefreshButton({ listingId }: { listingId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <Button
      variant="outline"
      size="sm"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const result = await refreshInstrumentAction(listingId);
          if (result.status === 'error') {
            toast.error(result.messageHu);
            return;
          }
          const message = STATUS_MESSAGES[result.summary.status];
          if (result.summary.status === 'success') toast.success(message);
          else toast.warning(message);
          router.refresh();
        })
      }
    >
      <RefreshCw className={pending ? 'size-4 animate-spin' : 'size-4'} aria-hidden="true" />
      {pending ? 'Frissítés…' : 'Frissítés'}
    </Button>
  );
}
