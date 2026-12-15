/**
 * Resolve the backend base URL from Vite env values. Pure function (no import.meta),
 * so it can be unit-tested with plain Node:  npm test
 *
 * Rules
 *  - VITE_API_BASE_URL set -> use it (trailing slashes stripped). An absolute URL
 *                             ("https://api.example.com") or a path ("/backend").
 *  - not set               -> "" i.e. same-origin ("/api/..."). In dev the Vite proxy
 *                             (vite.config.js) forwards /api to the local Flask server;
 *                             in production this is correct when Flask serves the build or
 *                             a reverse proxy forwards /api to it.
 *
 * Nothing here can ever point a production build at the visitor's own localhost.
 */
export function resolveApiBase(env = {}) {
  const raw = typeof env.VITE_API_BASE_URL === 'string' ? env.VITE_API_BASE_URL.trim() : '';
  if (!raw) return '';
  const base = raw.replace(/\/+$/, '');
  const valid = /^https?:\/\/[^\s/]+/i.test(base) || base.startsWith('/') || base === '';
  if (!valid) {
    throw new Error(`VITE_API_BASE_URL must start with http://, https:// or "/" (got "${raw}").`);
  }
  return base;
}
