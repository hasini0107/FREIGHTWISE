/**
 * Shared normalization helpers for matching and displaying market/port
 * data.
 *
 * The Market Board's filters are chip labels chosen by the user (origin,
 * destination port, vessel class). Those labels have to be matched
 * against the keys the backend/data actually uses. They are USUALLY the
 * same string, but nothing guarantees that: a label can carry extra
 * whitespace, different casing, or be a common alias for the same real
 * place (e.g. "Vizag" for "Visakhapatnam"). Comparing with `===` in that
 * case silently produces zero matches — the combination looks like it
 * "has no data" when it actually does. Everything here exists so
 * filtering compares the underlying thing, not the exact string.
 */

// Known aliases -> canonical (already-normalized) name. `canonicalize`
// lower-cases/trims/collapses whitespace first, so keys here must already
// be in that normalized form. Extend this list if another alias turns up
// in the data; it does not need one entry per port, only for names that
// actually vary.
const ALIASES = {
  vizag: 'visakhapatnam',
};

/** Lowercase, trim, and collapse whitespace/hyphens/underscores so labels
 * like "Sagar-Sandheads", "Sagar Sandheads" and " sagar   sandheads " all
 * compare equal, then resolve any known alias to its canonical name. */
export function canonicalize(value) {
  const base = String(value ?? '').trim().toLowerCase().replace(/[\s_-]+/g, ' ');
  return ALIASES[base] || base;
}

/** True if two labels refer to the same origin / port / vessel class,
 * ignoring case, whitespace, and known aliases. */
export function namesMatch(a, b) {
  if (a == null || b == null) return false;
  return canonicalize(a) === canonicalize(b);
}

/** Look up a value in a `{ name: spec }` map by canonical name instead of
 * requiring an exact key match, so "Vizag" and "Visakhapatnam" (or a
 * trimmed/differently-cased variant) resolve to the same record. Falls
 * back to a direct property check first (fast path for the common case
 * where the label already matches the key exactly). */
export function findByName(map, name) {
  if (!map || name == null) return undefined;
  if (Object.prototype.hasOwnProperty.call(map, name)) return map[name];
  const target = canonicalize(name);
  const key = Object.keys(map).find((k) => canonicalize(k) === target);
  return key !== undefined ? map[key] : undefined;
}

/** Parse a measurement that may already be a number, or a formatted
 * string such as "10.5m" / "1,80,000" / "200,000 MT". Returns a finite
 * number, or `null` (never `NaN`) if nothing numeric could be found, so
 * callers can fail closed instead of having every comparison against it
 * silently evaluate to false. */
export function parseMeasurement(value) {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  const match = String(value).replace(/,/g, '').match(/-?\d+(\.\d+)?/);
  if (!match) return null;
  const n = parseFloat(match[0]);
  return Number.isFinite(n) ? n : null;
}

/** Display a draft value (number or "10.5m"-style string) with a
 * trailing "m" unit, or "N/A" if it's missing/unparseable. */
export function formatDraftDisplay(value) {
  const n = parseMeasurement(value);
  return n != null ? `${n}m` : 'N/A';
}

/** Display a capacity value (number or "200,000 MT"-style string) with
 * thousands separators and an "MT" unit, or "N/A" if it's
 * missing/unparseable. */
export function formatCapacityDisplay(value) {
  const n = parseMeasurement(value);
  return n != null ? `${n.toLocaleString()} MT` : 'N/A';
}

/** Safely call `.toFixed()` on a market-data field that may be missing,
 * `null`, `NaN`, or still loading. Market Board / Global cards call
 * `.toFixed()` directly on backend numbers (current_rate, volatility,
 * 30d_high/low, confidence) in a lot of places; any one of those being
 * temporarily absent — a route with too little history, a field a future
 * API response omits, a still-loading forecast — would otherwise throw
 * and take down the whole card (or the whole page, if it's outside a
 * try/render guard) instead of just showing a dash. This is the single
 * choke point all of those call sites should go through instead. */
export function safeFixed(value, digits = 2, fallback = '--') {
  const n = typeof value === 'number' ? value : parseMeasurement(value);
  return Number.isFinite(n) ? n.toFixed(digits) : fallback;
}
