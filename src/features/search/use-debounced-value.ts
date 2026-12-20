'use client';

import { useEffect, useState } from 'react';

/** A keresés csak akkor indul, ha a gépelés ennyi ideig szünetel (kevesebb kérés, kevesebb kvóta). */
export const SEARCH_DEBOUNCE_MS = 300;

/** Az érték „késleltetett” változata: csak `delayMs` szünet után követi a bemenetet. */
export function useDebouncedValue<T>(value: T, delayMs: number = SEARCH_DEBOUNCE_MS): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}
