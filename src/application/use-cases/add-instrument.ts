import { z } from 'zod';
import { ValidationError } from '@/application/errors';
import type { DataSources } from '@/application/ports/data-sources';
import type {
  InstrumentIdentifier,
  InstrumentRepository,
  ListingRepository,
} from '@/application/ports/repositories';
import { type CurrencyCode, currencyCode } from '@/domain/shared/currency';
import { isValidIsin } from '@/domain/shared/isin';
import type { Clock } from '@/application/ports/clock';
import type { RefreshInstrumentData, RefreshSummary } from './refresh-instrument-data';

const US_MICS = new Set(['XNYS', 'XNAS', 'ARCX', 'XASE', 'BATS']);
const FIGI = /^BBG[A-Z0-9]{9}$/;

/** A felületről (keresési találatból) érkező bemenet – ismeretlen forrás, ezért Zod-dal validáljuk. */
export const AddInstrumentInputSchema = z.object({
  name: z.string().trim().min(1).max(200),
  symbol: z.string().trim().min(1).max(32),
  exchangeMic: z.string().regex(/^[A-Z0-9]{4}$/),
  tradingCurrency: z.string().regex(/^[A-Z]{3}$/),
  instrumentType: z.enum(['stock', 'etf']),
  isin: z.string().trim().toUpperCase().refine(isValidIsin).nullable().optional(),
  figi: z.string().regex(FIGI).nullable().optional(),
  shareClassFigi: z.string().regex(FIGI).nullable().optional(),
  /** A keresési találat elsődleges forrása (az `instruments.provider_id` provenance-hez). */
  sourceProviderId: z.string().regex(/^[a-z][a-z0-9_]*$/),
});

export type AddInstrumentInput = z.input<typeof AddInstrumentInputSchema>;
type ParsedInput = z.output<typeof AddInstrumentInputSchema>;

export interface AddInstrumentResult {
  readonly instrumentId: string;
  readonly listingId: string;
  /** `false`, ha a jegyzés már létezett (idempotens). */
  readonly created: boolean;
  /** A tárolt instrumentum típusa (újrahasznosított instrumentumnál a tárolt, nem a bemeneti). */
  readonly instrumentType: 'stock' | 'etf';
  readonly refresh: RefreshSummary | null;
}

export interface AddInstrumentDependencies {
  readonly instruments: InstrumentRepository;
  readonly listings: ListingRepository;
  readonly dataSources: DataSources;
  readonly refreshInstrumentData: RefreshInstrumentData;
  readonly clock: Clock;
}

/**
 * Jegyzés hozzáadása (T-06-12): létező jegyzés → ugyanaz (nincs duplikátum); különben az instrumentum ISIN vagy
 * részvényosztály-FIGI alapján újrahasznosítva vagy létrehozva → jegyzés → szolgáltatói szimbólumok → azonosítók
 * → automatikus adatfrissítés. Az azonosítók és a frissítés hibája nem akadályozza a hozzáadást (a frissítés
 * eredménye a válaszban látszik).
 *
 * Kibocsátói azonosítók (részvénynél; T-06-17, T-06-18):
 * - USA-jegyzés: ticker → SEC CIK;
 * - nem USA-jegyzés: LEI (ISIN / pontos név), majd a LEI-hez tartozó HIVATALOS név pontos egyezése a SEC
 *   listájában → CIK (pl. SAP SE, 20-F). A tőzsdei ticker itt nem használható (Xetra `ALV` = Allianz,
 *   SEC `ALV` = Autoliv).
 * Létező jegyzés újbóli kiválasztásakor (pl. ISIN-es keresés után) a hiányzó ISIN és azonosítók pótlódnak.
 */
export function makeAddInstrument(deps: AddInstrumentDependencies) {
  async function findExistingInstrument(
    identifiers: readonly InstrumentIdentifier[],
  ): Promise<string | null> {
    for (const identifier of identifiers) {
      const id = await deps.instruments.findIdByIdentifier(identifier);
      if (id) return id;
    }
    return null;
  }

  /** A hiányzó kibocsátói azonosítók feloldása; a már tárolt típust nem kéri le újra. */
  async function resolveIssuerIdentifiers(
    input: { readonly exchangeMic: string; readonly symbol: string; readonly name: string },
    isin: string | null,
    known: readonly InstrumentIdentifier[],
  ): Promise<InstrumentIdentifier[]> {
    const stored = (type: InstrumentIdentifier['idType']) =>
      known.find((identifier) => identifier.idType === type)?.value;
    const found: InstrumentIdentifier[] = [];

    if (US_MICS.has(input.exchangeMic)) {
      if (stored('CIK') === undefined) {
        const company = await deps.dataSources.findCompanyIdentity(input.symbol);
        if (company.ok) found.push({ idType: 'CIK', value: company.data.cik });
      }
      return found;
    }

    const storedLei = stored('LEI');
    if (storedLei !== undefined && stored('CIK') !== undefined) return found;
    const lei = await deps.dataSources.findLei({ isin, name: input.name });
    if (!lei.ok) return found;
    // Ha már van (más) LEI, az ütköző új LEI-t és a hozzá tartozó nevet nem használjuk.
    if (storedLei !== undefined && storedLei !== lei.data.lei) return found;
    if (storedLei === undefined) found.push({ idType: 'LEI', value: lei.data.lei });
    if (stored('CIK') === undefined && lei.data.legalName) {
      const company = await deps.dataSources.findCompanyByLegalName(lei.data.legalName);
      if (company.ok) found.push({ idType: 'CIK', value: company.data.cik });
    }
    return found;
  }

  /** Létező jegyzés: az új ISIN (ha nem másik instrumentumé) és a hiányzó azonosítók pótlása. */
  async function enrichExisting(instrumentId: string, input: ParsedInput): Promise<void> {
    const instrument = await deps.instruments.findById(instrumentId);
    if (!instrument) return;
    let known = instrument.identifiers;
    let isin = known.find((identifier) => identifier.idType === 'ISIN')?.value ?? null;
    if (isin === null && input.isin) {
      const owner = await deps.instruments.findIdByIdentifier({
        idType: 'ISIN',
        value: input.isin,
      });
      if (owner !== null && owner !== instrumentId) return;
      isin = input.isin;
      known = [...known, { idType: 'ISIN', value: input.isin }];
      await deps.instruments.addIdentifiers(instrumentId, [{ idType: 'ISIN', value: input.isin }]);
    }
    if (instrument.instrumentType !== 'stock') return;
    const found = await resolveIssuerIdentifiers(input, isin, known);
    if (found.length > 0) await deps.instruments.addIdentifiers(instrumentId, found);
  }

  return {
    async execute(
      rawInput: AddInstrumentInput,
      options: { readonly refresh?: boolean } = {},
    ): Promise<AddInstrumentResult> {
      const parsed = AddInstrumentInputSchema.safeParse(rawInput);
      if (!parsed.success)
        throw new ValidationError('A kiválasztott jegyzés adatai hiányosak vagy érvénytelenek.');
      const input = parsed.data;
      const tradingCurrency: CurrencyCode = currencyCode(input.tradingCurrency);
      const refresh = (listingId: string) =>
        options.refresh === false
          ? Promise.resolve(null)
          : deps.refreshInstrumentData.execute(listingId);

      const existing = await deps.listings.findByExchangeSymbol(input.exchangeMic, input.symbol);
      if (existing) {
        await enrichExisting(existing.instrumentId, input);
        return {
          instrumentId: existing.instrumentId,
          listingId: existing.id,
          created: false,
          instrumentType: existing.instrumentType,
          refresh: await refresh(existing.id),
        };
      }

      const marketIdentifiers: InstrumentIdentifier[] = [
        ...(input.isin ? [{ idType: 'ISIN' as const, value: input.isin }] : []),
        ...(input.shareClassFigi
          ? [{ idType: 'FIGI_SHARE_CLASS' as const, value: input.shareClassFigi }]
          : []),
      ];
      const reusedId = await findExistingInstrument(marketIdentifiers);
      const instrumentType = reusedId
        ? ((await deps.instruments.findById(reusedId))?.instrumentType ?? input.instrumentType)
        : input.instrumentType;
      const instrumentId =
        reusedId ??
        (await deps.instruments.create({
          instrumentType: input.instrumentType,
          name: input.name,
          countryCode: null,
          providerId: input.sourceProviderId,
          fetchedAt: deps.clock.now().toISOString(),
          quality: 'B',
        }));

      const siblings = await deps.listings.findByInstrument(instrumentId);
      let listingId: string;
      try {
        listingId = await deps.listings.upsert({
          instrumentId,
          exchangeMic: input.exchangeMic,
          symbol: input.symbol,
          tradingCurrency,
          figi: input.figi ?? null,
          isPrimary: siblings.length === 0,
        });
      } catch {
        // Az adatbázis idegen kulcsa: a tőzsde vagy a pénznem nincs a támogatott listában.
        throw new ValidationError('Ez a tőzsde vagy pénznem jelenleg nem támogatott.');
      }

      const providerSymbols = await deps.dataSources.deriveProviderSymbols(
        input.exchangeMic,
        input.symbol,
      );
      for (const [providerId, providerSymbol] of Object.entries(providerSymbols)) {
        await deps.listings.upsertProviderSymbol(listingId, providerId, providerSymbol);
      }
      if (input.figi) await deps.listings.upsertProviderSymbol(listingId, 'openfigi', input.figi);

      const known = reusedId
        ? ((await deps.instruments.findById(reusedId))?.identifiers ?? [])
        : [];
      const identifiers = [...marketIdentifiers];
      if (instrumentType === 'stock') {
        identifiers.push(
          ...(await resolveIssuerIdentifiers(input, input.isin ?? null, [
            ...known,
            ...identifiers,
          ])),
        );
      }
      await deps.instruments.addIdentifiers(instrumentId, identifiers);

      return {
        instrumentId,
        listingId,
        created: true,
        instrumentType,
        refresh: await refresh(listingId),
      };
    },
  };
}

export type AddInstrument = ReturnType<typeof makeAddInstrument>;
