import { type NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { isAppError } from '@/application/errors';
import { getCurrentUser } from '@/server/auth';
import { getContainer } from '@/server/container';

const QuerySchema = z.object({ q: z.string().trim().min(1).max(64) });

const NO_STORE = { 'cache-control': 'no-store' } as const;

/**
 * Instrumentumkeresés (T-06-12/13): `GET /api/instruments/search?q=SAP`.
 * 1) munkamenet (401, ha nincs) 2) Zod (400 magyar üzenettel) 3) `SearchInstruments` 4) JSON.
 * A válaszban nincs pénzügyi érték (decimális), csak azonosító- és megnevezésadat.
 */
export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user)
    return NextResponse.json(
      { error: 'Bejelentkezés szükséges.' },
      { status: 401, headers: NO_STORE },
    );

  const parsed = QuerySchema.safeParse({ q: request.nextUrl.searchParams.get('q') ?? '' });
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'A keresett kifejezés 1–64 karakter lehet.' },
      { status: 400, headers: NO_STORE },
    );
  }

  try {
    const container = await getContainer();
    const result = await container.searchInstruments.execute(parsed.data.q, request.signal);
    return NextResponse.json(result, { headers: NO_STORE });
  } catch (error) {
    if (isAppError(error) && error.code === 'VALIDATION_ERROR') {
      return NextResponse.json({ error: error.userMessageHu }, { status: 400, headers: NO_STORE });
    }
    // Csak a hiba típusa kerül a naplóba (a keresőszó és a részletek nem).
    console.error(
      JSON.stringify({
        event: 'instrument_search_failed',
        errorName: error instanceof Error ? error.name : typeof error,
      }),
    );
    return NextResponse.json(
      { error: 'A keresés most nem érhető el. Próbáld újra később.' },
      { status: 500, headers: NO_STORE },
    );
  }
}
