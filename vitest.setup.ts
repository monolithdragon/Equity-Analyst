import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// Minden teszt után eltávolítjuk a megjelenített komponenseket, hogy a tesztek ne zavarják egymást.
afterEach(() => {
  cleanup();
});
