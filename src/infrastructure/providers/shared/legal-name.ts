/**
 * Cégnév-összehasonlítás a kibocsátói azonosítók (LEI, SEC CIK) feloldásához (T-06-17, T-06-18).
 * Szándékosan szigorú: csak a formai eltéréseket (kis/nagybetű, pont, vessző, szóköz) és – külön függvényben –
 * a név végén álló jogi formát egyenlíti ki. Hasonlóság, rövidítés vagy fordítás alapján soha nem egyeztet.
 */

/**
 * A név végén álló jogi formák (pont és vessző nélkül, nagybetűvel). A magyar „Nyrt.” és az angol „Plc” ugyanazt
 * jelenti (nyilvánosan működő részvénytársaság), ezért a kettő az alapnév szintjén egyezhet (OTP: a kereső
 * „OTP Bank Plc”, a GLEIF „OTP Bank Nyrt.” nevet ad).
 */
const LEGAL_FORM_SUFFIXES: readonly string[] = [
  'PUBLIC LIMITED COMPANY',
  'NYILVÁNOSAN MŰKÖDŐ RÉSZVÉNYTÁRSASÁG',
  'CORPORATION',
  'LIMITED',
  'NYRT',
  'ZRT',
  'PLC',
  'KGAA',
  'GMBH',
  'CORP',
  'INC',
  'LTD',
  'SPA',
  'SAS',
  'ASA',
  'OYJ',
  'ABP',
  'A/S',
  'AG',
  'SE',
  'NV',
  'BV',
  'SA',
  'AB',
  'AS',
  'RT',
];

/** Formai normalizálás: Unicode NFKC, nagybetű, pont és vessző nélkül, egyszeres szóközökkel. */
export function normalizeCompanyName(name: string): string {
  return name
    .normalize('NFKC')
    .toLocaleUpperCase('hu-HU')
    .replace(/[.,]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Az alapnév: a normalizált név a végén álló EGY jogi forma nélkül (`OTP Bank Plc` → `OTP BANK`,
 * `SAP SE` → `SAP`). A név belsejében álló forma marad (`OTP Bank Nyrt. Dolgozóinak Szakszervezete` változatlan).
 * Ha a jogi formán kívül nem marad semmi, az eredmény üres szöveg (az ilyen név nem egyeztethető).
 */
export function baseCompanyName(name: string): string {
  const normalized = normalizeCompanyName(name);
  for (const suffix of LEGAL_FORM_SUFFIXES) {
    if (normalized === suffix) return '';
    if (normalized.endsWith(` ${suffix}`)) return normalized.slice(0, -suffix.length - 1).trim();
  }
  return normalized;
}
