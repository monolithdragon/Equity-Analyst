import { describe, expect, it } from 'vitest';
import { currencyCode } from './currency';
import { dec } from './decimal';
import { addMoney, money, multiplyMoney, serializeMoney, subtractMoney } from './money';

const HUF = currencyCode('HUF');
const EUR = currencyCode('EUR');

describe('addMoney / subtractMoney', () => {
  it('azonos pénznemben összead', () => {
    const result = addMoney(money('100.10', HUF), money('0.20', HUF));
    expect(result.ok).toBe(true);
    if (result.ok)
      expect(serializeMoney(result.value)).toEqual({ amount: '100.3', currency: 'HUF' });
  });

  it('azonos pénznemben kivon, negatív eredményt is ad', () => {
    const result = subtractMoney(money('5', EUR), money('7.5', EUR));
    expect(result.ok).toBe(true);
    if (result.ok) expect(serializeMoney(result.value).amount).toBe('-2.5');
  });

  it('eltérő pénznemnél CURRENCY_MISMATCH hibát ad, nem dob kivételt', () => {
    const result = addMoney(money('1', HUF), money('1', EUR));
    expect(result).toEqual({ ok: false, reason: 'CURRENCY_MISMATCH', currencies: ['HUF', 'EUR'] });
    expect(subtractMoney(money('1', EUR), money('1', HUF)).ok).toBe(false);
  });
});

describe('multiplyMoney', () => {
  it('pénzösszeget szoroz (darabszám × ár), kerekítés nélkül', () => {
    expect(serializeMoney(multiplyMoney(money('12.345', EUR), dec('3')))).toEqual({
      amount: '37.035',
      currency: 'EUR',
    });
  });
});
