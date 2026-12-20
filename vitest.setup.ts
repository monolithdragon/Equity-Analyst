import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// Minden teszt után eltávolítjuk a megjelenített komponenseket, hogy a tesztek ne zavarják egymást.
afterEach(() => {
  cleanup();
});

// A cmdk (Command) és a Radix Dialog böngésző-API-kat használ, amelyek a jsdom-ban nincsenek.
if (typeof window !== 'undefined') {
  window.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
  Element.prototype.scrollIntoView ??= function scrollIntoView() {};
}
