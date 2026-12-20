import 'server-only';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { fetchJson, FetchJsonResult } from '@/infrastructure/http/fetch-json';

/** Egy rögzített válasz és a kérés, amelyre adni kell. */
export interface FixtureRoute {
  readonly name: string;
  /** A repository gyökeréhez viszonyított útvonal (pl. `src/infrastructure/providers/fmp/__fixtures__/quote-aapl.json`). */
  readonly file: string;
  matches(url: URL, body: unknown): boolean;
  /** Opcionális igazítás a kéréshez (pl. a Frankfurter csak a kért pénznemeket adja). */
  transform?(json: unknown, url: URL): unknown;
}

const cache = new Map<string, unknown>();

function readFixture(file: string): unknown {
  let json = cache.get(file);
  if (json === undefined) {
    json = JSON.parse(readFileSync(join(process.cwd(), file), 'utf8'));
    cache.set(file, json);
  }
  return json;
}

function requestBody(init: RequestInit | undefined): unknown {
  if (typeof init?.body !== 'string') return null;
  try {
    return JSON.parse(init.body);
  } catch {
    return null;
  }
}

/**
 * Fixture mód (`DATA_PROVIDER_MODE=fixture`, T-06-14): a `fetchJson` helyett a rögzített VALÓDI szolgáltatói
 * válaszokat adja vissza – így az adapterek, normalizálók és láncok változatlanul futnak, internet és kvóta nélkül.
 * Nem rögzített kérésre HTTP 404 (`NOT_FOUND`): fixture módban garantáltan nincs külső hívás.
 */
export function createFixtureFetchJson(
  routes: readonly FixtureRoute[],
  read: (file: string) => unknown = readFixture,
): typeof fetchJson {
  return async (input, options = {}): Promise<FetchJsonResult> => {
    const url = new URL(String(input));
    const body = requestBody(options.init);
    const route = routes.find((candidate) => candidate.matches(url, body));
    if (!route) return { ok: false, error: 'NOT_FOUND', status: 404 };
    const json = read(route.file);
    return { ok: true, status: 200, json: route.transform ? route.transform(json, url) : json };
  };
}
