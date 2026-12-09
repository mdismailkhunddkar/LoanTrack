/**
 * Monetary helpers using integer cents to avoid IEEE-754 floating-point precision drift.
 */

const MONEY_PATTERN = /^\d+(\.\d{1,2})?$/;

/**
 * Parses a positive decimal amount (up to 2 decimal places) into integer cents.
 * Returns null when invalid or <= 0.
 */
function parsePositiveMoneyToCents(value) {
  if (value === undefined || value === null) return null;
  const raw = String(value).trim();
  if (!MONEY_PATTERN.test(raw)) return null;

  const cents = Math.round(Number(raw) * 100);
  if (!Number.isSafeInteger(cents) || cents <= 0) return null;
  return cents;
}

/**
 * Parses a DECIMAL string/number from MySQL into integer cents.
 */
function toCents(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * 100);
}

/**
 * Formats integer cents as a fixed 2-decimal string (e.g., "1250.50").
 */
function centsToDecimal(cents) {
  return (cents / 100).toFixed(2);
}

module.exports = {
  parsePositiveMoneyToCents,
  toCents,
  centsToDecimal,
};

