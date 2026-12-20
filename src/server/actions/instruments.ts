'use server';

import { z } from 'zod';
import { isAppError } from '@/application/errors';
import type { AddInstrumentInput } from '@/application/use-cases/add-instrument';
import type { RefreshSummary } from '@/application/use-cases/refresh-instrument-data';
import { requireUser } from '@/server/auth';
import { getContainer } from '@/server/container';
import { getInstrumentViewRepository } from '@/server/user-data';

export type AddInstrumentActionResult =
  | {
      readonly status: 'ok';
      /** Az instrumentum oldala (`/stocks/{id}` vagy `/etfs/{id}`). */
      readonly href: string;
      readonly created: boolean;
      readonly refreshStatus: RefreshSummary['status'] | null;
    }
  | { readonly status: 'error'; readonly messageHu: string };

export type RefreshActionResult =
  | { readonly status: 'ok'; readonly summary: RefreshSummary }
  | { readonly status: 'error'; readonly messageHu: string };

const GENERIC_ERROR = 'A művelet most nem sikerült. Próbáld újra később.';

function failure(error: unknown, operation: string): { status: 'error'; messageHu: string } {
  if (isAppError(error)) return { status: 'error', messageHu: error.userMessageHu };
  // Csak az esemény és a hiba típusa kerül a naplóba (bemenet és részlet nem).
  console.error(
    JSON.stringify({
      event: `${operation}_failed`,
      errorName: error instanceof Error ? error.name : typeof error,
    }),
  );
  return { status: 'error', messageHu: GENERIC_ERROR };
}

/**
 * Keresési találat hozzáadása (T-06-13): `AddInstrument` → automatikus frissítés → az oldal címe.
 * A bemenetet a use case Zod-sémája validálja (a kliens adata megbízhatatlan).
 */
export async function addInstrumentAction(
  input: AddInstrumentInput,
): Promise<AddInstrumentActionResult> {
  await requireUser();
  try {
    const container = await getContainer();
    const result = await container.addInstrument.execute(input);
    return {
      status: 'ok',
      href: `/${result.instrumentType === 'etf' ? 'etfs' : 'stocks'}/${result.instrumentId}`,
      created: result.created,
      refreshStatus: result.refresh?.status ?? null,
    };
  } catch (error) {
    return failure(error, 'add_instrument');
  }
}

const ListingIdSchema = z.uuid();

/** „Frissítés” gomb: a TTL-t figyelmen kívül hagyja (a kvótát nem). */
export async function refreshInstrumentAction(listingId: string): Promise<RefreshActionResult> {
  await requireUser();
  const parsed = ListingIdSchema.safeParse(listingId);
  if (!parsed.success) return { status: 'error', messageHu: 'Ismeretlen jegyzés.' };
  try {
    const container = await getContainer();
    return {
      status: 'ok',
      summary: await container.refreshInstrumentData.execute(parsed.data, { force: true }),
    };
  } catch (error) {
    return failure(error, 'refresh_instrument');
  }
}

const InstrumentIdSchema = z.uuid();

/**
 * Megnyitás rögzítése (T-07-12, „Legutóbb elemzett”): a részvényoldal betöltése után hívja a kliens. A felhasználó
 * a munkamenetéből jön (nem a kliens adja), az írás a felhasználó saját soraira korlátozott (RLS). Hiba esetén csendes:
 * a megnyitás rögzítése nem akadályozhatja az oldal használatát.
 */
export async function recordInstrumentViewAction(instrumentId: string): Promise<void> {
  const user = await requireUser();
  const parsed = InstrumentIdSchema.safeParse(instrumentId);
  if (!parsed.success) return;
  try {
    const container = await getContainer();
    await container.recordInstrumentView.execute({
      userId: user.id,
      instrumentId: parsed.data,
      views: await getInstrumentViewRepository(),
    });
  } catch (error) {
    failure(error, 'record_instrument_view');
  }
}
