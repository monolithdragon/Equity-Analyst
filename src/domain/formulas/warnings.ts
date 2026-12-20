import type { CalcWarning } from '@/domain/shared/calc-result';

/**
 * A pénzügyi motor összes figyelmeztetése egy helyen: kód → magyar szöveg.
 * A figyelmeztetés nem hiba: az eredmény érvényes, de a felületnek (és az AI-nak) jeleznie kell valamit.
 */
export const WARNING_MESSAGES_HU = {
  REPORTED_VALUE_DIFFERS:
    'A forrás által közölt érték több mint 0,5%-kal eltér a részadatokból számolttól; a közölt értéket használjuk.',
  NEGATIVE_GROSS_PROFIT:
    'Negatív bruttó eredmény: az árbevétel nem fedezi az értékesítés közvetlen költségét.',
  PREFERRED_DIVIDENDS_ASSUMED_ZERO:
    'Az elsőbbségi osztalék összege nem ismert, ezért 0-nak feltételeztük.',
  DILUTED_SHARES_BELOW_BASIC:
    'A hígított részvényszám kisebb az alap részvényszámnál – a forrásadat ellenőrizendő.',
  TO_LOSS: 'A nyereség veszteségbe fordult (érvényes negatív növekedés).',
  NEGATIVE_EQUITY: 'Negatív saját tőke: a kötelezettségek meghaladják az eszközöket.',
  LEASES_INCLUDED: 'A teljes adósság tartalmazza a lízingkötelezettséget is.',
  SHORT_TERM_INVESTMENTS_SUBTRACTED: 'A nettó adósságból a rövid távú befektetéseket is levontuk.',
  ASSUMED_ZERO:
    'A forrás nem közölte az elsőbbségi tőkét vagy a kisebbségi részesedést, ezért 0-nak feltételeztük.',
  ENDING_VALUE_USED:
    'Csak a záró érték állt rendelkezésre, ezért nem a nyitó és záró érték átlagával számoltunk.',
  ENDING_CAPITAL_USED:
    'Csak a záró befektetett tőke állt rendelkezésre, ezért nem a nyitó és záró érték átlagával számoltunk.',
  NORMALIZED_TAX_RATE_USED:
    'Az effektív adókulcs nem ismert vagy nem értelmezhető (0–50% között), ezért a normalizált adókulccsal számoltunk.',
  GROSS_DEBT_REPAYMENT:
    'A bruttó adósságtörlesztést vontuk le; az új hitelfelvétel nincs nettósítva.',
  ESTIMATE_BASED: 'Becslésen (elemzői előrejelzésen) alapuló érték.',
  ASSUMPTION_BASED: 'Feltételezésen alapuló érték, nem előrejelzés.',
  INSUFFICIENT_PAIRS:
    'Kevesebb mint 3 érvényes évpár áll rendelkezésre, ezért a sorozat nem értékelhető.',
  WEIGHTS_NORMALIZED: 'A súlyok összege nem 1 volt, ezért arányosan normalizáltuk őket.',
  WEIGHTS_SUM_ABOVE_ONE: 'A súlyok összege meghaladja a 100%-ot – a holdings-adat ellenőrizendő.',
  TER_ALREADY_IN_ETF_RETURN:
    'A tényleges ETF-hozam már a TER levonása után értendő – a TER-t ne vond le kétszer.',
  TERMINAL_VALUE_DOMINATES:
    'A terminális érték jelenértéke a teljes érték több mint 75%-a: az eredmény nagyon érzékeny a hosszú távú feltételezésekre.',
  TERMINAL_GROWTH_ABOVE_GDP:
    'A terminális növekedés 4% fölött van, ami meghaladja a hosszú távú nominális GDP-növekedést.',
  NON_POSITIVE_EQUITY_VALUE: 'A saját tőke számított értéke nulla vagy negatív.',
  SIMPLIFIED_FCF_APPROXIMATION:
    'Az OCF − CapEx sem nem tiszta FCFF (US GAAP szerint a kamat már levonásra került), sem nem tiszta FCFE (hiányzik a nettó hitelfelvétel). Az eredmény közelítés.',
  IFRS_INTEREST_CLASSIFICATION:
    'IFRS szerint a fizetett kamat a finanszírozási cash flow-ban is lehet – a kamat besorolását ellenőrizni kell.',
  GROWTH_RATE_CLAMPED: 'A történeti növekedési rátát a −10% … +25% tartományba szorítottuk.',
  FX_RATE_FROM_PREVIOUS_DAY:
    'A kért napra nincs árfolyam, ezért egy korábbi banki nap árfolyamával számoltunk.',
  SPLIT_ADJUSTED:
    'Az értéket a későbbi részvényfelosztáshoz igazítottuk: a forrás a felosztás előtti részvényszámmal közölte.',
  NO_DIVIDENDS_IN_LAST_12_MONTHS:
    'Az utolsó 12 hónapban nem volt osztalék-kifizetés (ex-date szerint), ezért az osztalék 0.',
} as const;

export type WarningCode = keyof typeof WARNING_MESSAGES_HU;

export function warning(code: WarningCode): CalcWarning {
  return { code, messageHu: WARNING_MESSAGES_HU[code] };
}
