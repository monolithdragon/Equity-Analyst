import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import type { fetchJson as FetchJson, FetchJsonResult } from '@/infrastructure/http/fetch-json';
import { createLeiResolver } from './lei-resolver';

/** Valódi válaszok (2026-12-19): GLEIF ISIN → LEI (SAP, OTP) és filings.xbrl.org `entities` név szerint. */
const ROOT = process.cwd();
const fixture = (path: string): unknown => JSON.parse(readFileSync(join(ROOT, path), 'utf8'));
const GLEIF_SAP = fixture(
  'src/infrastructure/providers/gleif/__fixtures__/lei-records-isin-sap.json',
);
const GLEIF_EMPTY = fixture(
  'src/infrastructure/providers/gleif/__fixtures__/lei-records-isin-otp-empty.json',
);
const XBRL_OTP = fixture(
  'src/infrastructure/providers/xbrl-filings/__fixtures__/entities-name-otp.json',
);
const XBRL_NONE = fixture(
  'src/infrastructure/providers/xbrl-filings/__fixtures__/entities-name-not-found.json',
);
/** GLEIF `filter[entity.names]=OTP Bank` + `legalAddress.country=HU` (2026-12-20): 3 aktív szervezet. */
const GLEIF_NAME_OTP_HU = fixture(
  'src/infrastructure/providers/gleif/__fixtures__/lei-records-name-otp-bank-hu.json',
) as { data: { attributes: { entity: { status: string } } }[]; meta: unknown };

/** A GLEIF ISIN-keresése és a név + ország keresés külön választ kap. */
function setupByStep(responses: {
  isin: FetchJsonResult;
  name: FetchJsonResult;
  xbrl: FetchJsonResult;
}) {
  const fetchJson = vi.fn<typeof FetchJson>(async (url) => {
    const target = new URL(String(url));
    if (!target.hostname.includes('gleif')) return responses.xbrl;
    return target.searchParams.has('filter[isin]') ? responses.isin : responses.name;
  });
  return { resolver: createLeiResolver({ clock, fetchJson }), fetchJson };
}

const clock = { now: () => new Date('2026-12-20T09:00:00.000Z') };
const ok = (json: unknown): FetchJsonResult => ({ ok: true, status: 200, json });

function setup(gleif: FetchJsonResult, xbrl: FetchJsonResult) {
  const fetchJson = vi.fn<typeof FetchJson>(async (url) =>
    String(url).includes('gleif') ? gleif : xbrl,
  );
  return { resolver: createLeiResolver({ clock, fetchJson }), fetchJson };
}

describe('createLeiResolver', () => {
  it('SAP: az ISIN egyértelmű GLEIF-találatot ad (névkeresés nem kell)', async () => {
    const { resolver, fetchJson } = setup(ok(GLEIF_SAP), ok(XBRL_NONE));
    const result = await resolver.findLei({ isin: 'de0007164600', name: 'SAP SE' });
    expect(result.ok && result.data).toEqual({
      lei: '529900D6BF99LW9R2E68',
      legalName: 'SAP SE',
    });
    expect(result.ok && result.provenance.providerId).toBe('gleif');
    expect(fetchJson).toHaveBeenCalledTimes(1);
    expect(new URL(String(fetchJson.mock.calls[0]?.[0])).searchParams.get('filter[isin]')).toBe(
      'DE0007164600',
    );
  });

  it('OTP: a GLEIF-ben nincs ISIN-megfeleltetés → filings.xbrl.org pontos névvel', async () => {
    const { resolver, fetchJson } = setup(ok(GLEIF_EMPTY), ok(XBRL_OTP));
    const result = await resolver.findLei({ isin: 'HU0000061726', name: 'OTP Bank Nyrt.' });
    expect(result.ok && result.data).toEqual({
      lei: '529900W3MOO00A18X956',
      legalName: 'OTP Bank Nyrt.',
    });
    expect(result.ok && result.provenance.providerId).toBe('xbrl_filings');
    expect(new URL(String(fetchJson.mock.calls[1]?.[0])).searchParams.get('filter[name]')).toBe(
      'OTP Bank Nyrt.',
    );
    // A filings.xbrl.org lassú (élőben 9–13 s): hosszabb időkorlát, egy újrapróbálás (T-06-16).
    expect(fetchJson.mock.calls[1]?.[1]).toMatchObject({
      timeoutMs: 20_000,
      retryDelaysMs: [1_000],
    });
  });

  it('a pontos név nem egyezik (pl. „OTP BANK PLC”) → NOT_FOUND – nincs találgatás', async () => {
    const { resolver } = setup(ok(GLEIF_EMPTY), ok(XBRL_NONE));
    const result = await resolver.findLei({ isin: 'HU0000061726', name: 'OTP BANK PLC' });
    expect(!result.ok && result.error.code).toBe('NOT_FOUND');
  });

  it('OTP a kereső nevével („OTP Bank Plc”): ISIN-ország + alapnév → egyetlen aktív GLEIF-szervezet', async () => {
    const { resolver, fetchJson } = setupByStep({
      isin: ok(GLEIF_EMPTY),
      name: ok(GLEIF_NAME_OTP_HU),
      xbrl: ok(XBRL_NONE),
    });
    const result = await resolver.findLei({ isin: 'HU0000061726', name: 'OTP Bank Plc' });
    expect(result.ok && result.data).toEqual({
      lei: '529900W3MOO00A18X956',
      legalName: 'OTP Bank Nyrt.',
    });
    expect(result.ok && result.provenance).toMatchObject({ providerId: 'gleif', quality: 'A' });
    const nameQuery = new URL(String(fetchJson.mock.calls[2]?.[0])).searchParams;
    expect(nameQuery.get('filter[entity.names]')).toBe('OTP BANK');
    expect(nameQuery.get('filter[entity.legalAddress.country]')).toBe('HU');
  });

  it('a név + ország szabály szigorú: ISIN nélkül nem fut; több egyezés, inaktív vagy túl sok találat → NOT_FOUND', async () => {
    const withoutIsin = setupByStep({
      isin: ok(GLEIF_EMPTY),
      name: ok(GLEIF_NAME_OTP_HU),
      xbrl: ok(XBRL_NONE),
    });
    expect((await withoutIsin.resolver.findLei({ isin: null, name: 'OTP Bank Plc' })).ok).toBe(
      false,
    );
    expect(withoutIsin.fetchJson).toHaveBeenCalledTimes(1);

    const [otp, ...others] = GLEIF_NAME_OTP_HU.data;
    const duplicated = {
      ...GLEIF_NAME_OTP_HU,
      data: [otp, { ...otp, id: '5493009LC5RTMFRLIJ89' }],
    };
    const inactive = {
      ...GLEIF_NAME_OTP_HU,
      data: [
        { ...otp, attributes: { entity: { ...otp?.attributes.entity, status: 'INACTIVE' } } },
        ...others,
      ],
    };
    const tooMany = { ...GLEIF_NAME_OTP_HU, meta: { pagination: { total: 51 } } };
    for (const name of [duplicated, inactive, tooMany]) {
      const { resolver } = setupByStep({
        isin: ok(GLEIF_EMPTY),
        name: ok(name),
        xbrl: ok(XBRL_NONE),
      });
      expect(await resolver.findLei({ isin: 'HU0000061726', name: 'OTP Bank Plc' })).toMatchObject({
        ok: false,
        error: { code: 'NOT_FOUND' },
      });
    }

    // Más országban (ISIN-ország ≠ GLEIF-ország) a GLEIF nem ad találatot → nincs LEI.
    const elsewhere = setupByStep({
      isin: ok(GLEIF_EMPTY),
      name: ok({ data: [], meta: { pagination: { total: 0 } } }),
      xbrl: ok(XBRL_NONE),
    });
    expect(
      (await elsewhere.resolver.findLei({ isin: 'DE0007164600', name: 'OTP Bank Plc' })).ok,
    ).toBe(false);
  });

  it('több találat → nem egyértelmű → NOT_FOUND', async () => {
    const two = { data: [{ id: '529900W3MOO00A18X956' }, { id: '5493009LC5RTMFRLIJ89' }] };
    const { resolver } = setup(ok(two), ok(XBRL_NONE));
    expect((await resolver.findLei({ isin: 'HU0000061726', name: null })).ok).toBe(false);
  });

  it('érvénytelen ISIN és üres név → nincs HTTP-hívás; HTTP-hiba és rossz séma a hibában jön vissza', async () => {
    const none = setup(ok(GLEIF_SAP), ok(XBRL_OTP));
    expect(await none.resolver.findLei({ isin: 'XX123', name: '  ' })).toMatchObject({
      ok: false,
      error: { code: 'NOT_FOUND' },
    });
    expect(none.fetchJson).not.toHaveBeenCalled();

    const failing = setup({ ok: false, error: 'TIMEOUT' }, ok({ unexpected: true }));
    expect(await failing.resolver.findLei({ isin: 'DE0007164600', name: null })).toMatchObject({
      ok: false,
      error: { code: 'TIMEOUT' },
    });
    expect(await failing.resolver.findLei({ isin: null, name: 'X' })).toMatchObject({
      ok: false,
      error: { code: 'INVALID_RESPONSE' },
    });
  });
});
