'use client';

import { useEffect } from 'react';
import { recordInstrumentViewAction } from '@/server/actions/instruments';

/**
 * A megnyitás rögzítése oldalbetöltés után (T-07-12). Nem renderelés közben ír: a Server Action a hidratálás után,
 * részvényenként egyszer fut. Nem jelenít meg semmit.
 */
export function RecordView({ instrumentId }: { instrumentId: string }) {
  useEffect(() => {
    void recordInstrumentViewAction(instrumentId);
  }, [instrumentId]);
  return null;
}
