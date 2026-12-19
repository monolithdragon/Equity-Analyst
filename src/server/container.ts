import 'server-only';
import type { Clock } from '@/application/ports/clock';

const systemClock: Clock = { now: () => new Date() };

/**
 * Kompozíciós gyökér: az egyetlen hely, ahol eldől, melyik port melyik adapterrel működik.
 * A megjelenítés (oldalak, Server Actionök) csak ezen keresztül ér el use case-eket. A Phase 06-tól bővül.
 */
export function createContainer() {
  return {
    clock: systemClock,
    // pl. searchInstruments: makeSearchInstruments({ repository, providers, clock: systemClock }),
  } as const;
}

export type Container = ReturnType<typeof createContainer>;
