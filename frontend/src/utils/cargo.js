// Safely parse a cargo-quantity value the user typed, which may be a plain
// number, a Western-grouped string ("180,000"), or an Indian-grouped
// string ("1,80,000"). Number("1,80,000") returns NaN, so we strip commas
// and whitespace first instead of converting the raw string directly.
//
// Returns a positive number, or null if the value can't be parsed into one
// (empty, non-numeric, zero, or negative).
export function parseCargoQty(raw) {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'number') {
    return Number.isFinite(raw) && raw > 0 ? raw : null;
  }
  const cleaned = String(raw).replace(/[,\s]/g, '').trim();
  if (cleaned === '') return null;
  const value = Number(cleaned);
  if (!Number.isFinite(value) || value <= 0) return null;
  return value;
}

// Format a numeric (or parseable) cargo quantity back into a
// user-friendly, comma-grouped string for display in the input.
export function formatCargoQty(value) {
  const num = typeof value === 'number' ? value : parseCargoQty(value);
  if (num === null) return '';
  return num.toLocaleString('en-US');
}
