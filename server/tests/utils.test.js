const { parsePositiveMoneyToCents, toCents, centsToDecimal } = require('../src/utils/money');
const { isValidIsoDate, formatDateOnly } = require('../src/utils/date');

describe('Monetary and Date Utilities', () => {
  test('parsePositiveMoneyToCents parses valid positive amounts and rejects invalid ones', () => {
    expect(parsePositiveMoneyToCents('100')).toBe(10000);
    expect(parsePositiveMoneyToCents('250.5')).toBe(25050);
    expect(parsePositiveMoneyToCents('0.01')).toBe(1);
    expect(parsePositiveMoneyToCents(19.99)).toBe(1999);

    expect(parsePositiveMoneyToCents('0')).toBeNull();
    expect(parsePositiveMoneyToCents('-10')).toBeNull();
    expect(parsePositiveMoneyToCents('12.345')).toBeNull();
    expect(parsePositiveMoneyToCents('abc')).toBeNull();
    expect(parsePositiveMoneyToCents(null)).toBeNull();
  });

  test('toCents and centsToDecimal avoid floating-point drift', () => {
    const sumCents = toCents('0.10') + toCents('0.20');
    expect(sumCents).toBe(30);
    expect(centsToDecimal(sumCents)).toBe('0.30');
  });

  test('isValidIsoDate validates calendar dates strictly', () => {
    expect(isValidIsoDate('2026-12-02')).toBe(true);
    expect(isValidIsoDate('2024-02-29')).toBe(true);

    expect(isValidIsoDate('2025-02-29')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('12-02-2026')).toBe(false);
    expect(isValidIsoDate('')).toBe(false);
  });

  test('formatDateOnly normalizes string and Date inputs', () => {
    expect(formatDateOnly('2026-12-02T00:00:00.000Z')).toBe('2026-12-02');
    expect(formatDateOnly(null)).toBeNull();
  });
});

