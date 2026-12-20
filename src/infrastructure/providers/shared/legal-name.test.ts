import { describe, expect, it } from 'vitest';
import { baseCompanyName, normalizeCompanyName } from './legal-name';

describe('normalizeCompanyName', () => {
  it('kis/nagybetű, pont, vessző és szóköz nem számít', () => {
    expect(normalizeCompanyName('  OTP Bank  Nyrt. ')).toBe('OTP BANK NYRT');
    expect(normalizeCompanyName('Apple Inc.')).toBe(normalizeCompanyName('APPLE INC'));
    expect(normalizeCompanyName('Résztulajdonosi')).toBe('RÉSZTULAJDONOSI');
  });
});

describe('baseCompanyName', () => {
  it('a név végi jogi forma leválik: Plc = Nyrt. az alapnév szintjén', () => {
    expect(baseCompanyName('OTP Bank Plc')).toBe('OTP BANK');
    expect(baseCompanyName('OTP BANK PLC')).toBe('OTP BANK');
    expect(baseCompanyName('OTP Bank Nyrt.')).toBe('OTP BANK');
    expect(baseCompanyName('SAP SE')).toBe('SAP');
    expect(baseCompanyName('Novo Nordisk A/S')).toBe('NOVO NORDISK');
    expect(
      baseCompanyName('Richter Gedeon Vegyészeti Gyár Nyilvánosan Működő Részvénytársaság'),
    ).toBe('RICHTER GEDEON VEGYÉSZETI GYÁR');
  });

  it('a név belsejében álló jogi forma marad (más szervezet nem válik azonossá)', () => {
    expect(baseCompanyName('OTP Bank Nyrt. Dolgozóinak Szakszervezete')).toBe(
      'OTP BANK NYRT DOLGOZÓINAK SZAKSZERVEZETE',
    );
  });

  it('csak egy jogi forma válik le; a csak jogi formából álló név üres', () => {
    expect(baseCompanyName('Example AG SE')).toBe('EXAMPLE AG');
    expect(baseCompanyName('SE')).toBe('');
    expect(baseCompanyName('Plc.')).toBe('');
  });

  it('a szó részeként nem vágja le (pl. „HOUSE” nem „SE”-re végződő jogi forma)', () => {
    expect(baseCompanyName('Warehouse')).toBe('WAREHOUSE');
    expect(baseCompanyName('Deutsche Börse AG')).toBe('DEUTSCHE BÖRSE');
  });
});
