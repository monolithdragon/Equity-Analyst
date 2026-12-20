import type { Clock } from '@/application/ports/clock';
import type {
  InstrumentRepository,
  InstrumentViewRepository,
} from '@/application/ports/repositories';

/**
 * Megnyitás rögzítése (T-07-12): oldalmegnyitáskor az `instrument_views` upsertje. Csak létező instrumentumhoz;
 * ismeretlen azonosítónál nem ír (`false`). A repository a felhasználó munkamenetével jön (RLS).
 */
export function makeRecordInstrumentView(deps: {
  readonly instruments: InstrumentRepository;
  readonly clock: Clock;
}) {
  return {
    async execute(input: {
      readonly userId: string;
      readonly instrumentId: string;
      readonly views: InstrumentViewRepository;
    }): Promise<boolean> {
      const instrument = await deps.instruments.findById(input.instrumentId);
      if (!instrument) return false;
      await input.views.recordView(input.userId, instrument.id, deps.clock.now().toISOString());
      return true;
    },
  };
}

export type RecordInstrumentView = ReturnType<typeof makeRecordInstrumentView>;
