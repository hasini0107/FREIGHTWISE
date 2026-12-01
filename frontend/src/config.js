import { resolveApiBase } from './utils/apiBase.js';

/**
 * Backend base URL used by every API call. Configure with VITE_API_BASE_URL
 * (see frontend/.env.example). Vite reads it at BUILD time.
 *
 * Unset = same-origin: the Vite dev/preview proxy (vite.config.js) forwards /api to Flask locally,
 * and in production Flask or a reverse proxy serves /api next to the frontend.
 */
export const API_BASE = resolveApiBase(import.meta.env);

if (import.meta.env.PROD && !API_BASE && typeof window !== 'undefined') {
  console.info(
    '[FREIGHTWISE] VITE_API_BASE_URL not set: calling the API on this site\'s own origin. ' +
      'If the backend is hosted elsewhere, rebuild with VITE_API_BASE_URL=https://your-backend.',
  );
}
