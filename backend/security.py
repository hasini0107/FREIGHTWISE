"""
FREIGHTWISE - Lightweight API hardening (no extra dependencies).

* Optional API key:  set FREIGHTWISE_API_KEY and every /api/* call must send header  X-API-Key: <key>.
  /health stays public for load balancers. Keys are compared in constant time.
* Rate limiting:     sliding window per client IP (RATE_LIMIT_PER_MIN, default 120; 0 disables).
                     Behind a reverse proxy set TRUST_PROXY=1 so X-Forwarded-For is used for the client IP.
* Security headers:  nosniff, frame denial, strict referrer policy, no-store on API responses.

Rate-limit backends
-------------------
* Default (in-process): sliding window held in this worker's memory. Each gunicorn worker / container keeps its OWN
  counters, so the effective limit is  RATE_LIMIT_PER_MIN x (number of workers/instances). Fine for a single-process demo.
* Shared (Redis): set RATE_LIMIT_REDIS_URL (the `redis` client is in requirements). All workers and instances then count against the
  same per-client key (fixed one-minute windows: atomic INCR + EXPIRE, so a client can burst up to 2x the limit across a
  window boundary). If Redis is unreachable at start-up the app logs a warning and falls back to the in-process limiter;
  if it fails mid-run each request falls back to the in-process limiter rather than rejecting traffic.
An API key embedded in a browser bundle is a shared secret, not user authentication.
"""
import hmac
import logging
import os
import time
from collections import defaultdict, deque
from threading import Lock

from flask import jsonify, request


class SlidingWindowLimiter:
    def __init__(self, limit: int, window_s: float = 60.0):
        self.limit, self.window = int(limit), float(window_s)
        self._hits = defaultdict(deque)
        self._lock = Lock()

    def check(self, key: str, now: float | None = None):
        """Return (allowed, retry_after_seconds)."""
        now = time.monotonic() if now is None else now
        with self._lock:
            q = self._hits[key]
            while q and now - q[0] >= self.window:
                q.popleft()
            if len(q) >= self.limit:
                return False, max(1, int(self.window - (now - q[0])) + 1)
            q.append(now)
            return True, 0


class RedisFixedWindowLimiter:
    """Cross-process / cross-instance limiter. One counter per (client, window); atomic INCR, EXPIRE on first hit.

    `client` is any redis-py compatible object exposing incr / expire (injected so tests need no Redis server).
    Falls back to `fallback` (an in-process limiter) if Redis raises, so an outage degrades protection, not availability.
    """

    def __init__(self, client, limit: int, window_s: float = 60.0, prefix: str = 'freightwise:rl', fallback=None):
        self.client, self.limit, self.window = client, int(limit), int(window_s)
        self.prefix, self.fallback = prefix, fallback
        self._log = logging.getLogger('freightwise.security')

    def check(self, key: str, now: float | None = None):
        now = time.time() if now is None else now
        slot = int(now // self.window)
        redis_key = f'{self.prefix}:{key}:{slot}'
        try:
            count = int(self.client.incr(redis_key))
            if count == 1:
                self.client.expire(redis_key, self.window + 1)
        except Exception as exc:   # noqa: BLE001 - any backend failure must degrade, never 500
            self._log.warning('Redis rate limiter unavailable (%s); using in-process limiter for this request.', exc)
            return self.fallback.check(key) if self.fallback is not None else (True, 0)
        if count > self.limit:
            return False, max(1, int(self.window - (now % self.window)) + 1)
        return True, 0


def build_limiter(limit: int, redis_url: str | None = None, window_s: float = 60.0):
    """Choose the limiter. Returns (limiter_or_None, backend_name)."""
    if limit <= 0:
        return None, 'disabled'
    local = SlidingWindowLimiter(limit, window_s)
    log = logging.getLogger('freightwise.security')
    if redis_url:
        try:
            import redis  # optional dependency
            client = redis.Redis.from_url(redis_url, socket_connect_timeout=1, socket_timeout=1)
            client.ping()
            return RedisFixedWindowLimiter(client, limit, window_s, fallback=local), 'redis'
        except Exception as exc:   # noqa: BLE001
            log.warning('RATE_LIMIT_REDIS_URL is set but Redis is unusable (%s); falling back to the in-process limiter.', exc)
    workers = int(os.environ.get('WEB_CONCURRENCY', '1') or 1)
    if workers > 1:
        log.warning('In-process rate limiter with %d workers: each worker counts separately, so the effective limit is '
                    'about %d requests/min per client. Set RATE_LIMIT_REDIS_URL for one shared counter.', workers, limit * workers)
    return local, 'in-process'


def _client_ip(trust_proxy: bool) -> str:
    if trust_proxy:
        fwd = request.headers.get('X-Forwarded-For', '')
        if fwd:
            return fwd.split(',')[0].strip()
    return request.remote_addr or 'unknown'


def init_security(app) -> None:
    api_key = app.config.get('API_KEY')
    limit = int(app.config.get('RATE_LIMIT_PER_MIN', 0) or 0)
    trust_proxy = bool(app.config.get('TRUST_PROXY', False))
    limiter, backend = build_limiter(limit, app.config.get('RATE_LIMIT_REDIS_URL'))
    app.extensions['freightwise_limiter'] = limiter
    app.extensions['freightwise_limiter_backend'] = backend

    @app.before_request
    def _guard():
        if not request.path.startswith('/api/') or request.method == 'OPTIONS':
            return None
        if api_key:
            supplied = request.headers.get('X-API-Key', '')
            if not hmac.compare_digest(supplied.encode(), str(api_key).encode()):
                return jsonify({'error': 'Unauthorized', 'message': 'Missing or invalid X-API-Key header.'}), 401
        if limiter is not None:
            ok, retry = limiter.check(_client_ip(trust_proxy))
            if not ok:
                resp = jsonify({'error': 'Too Many Requests', 'retry_after_seconds': retry})
                resp.status_code = 429
                resp.headers['Retry-After'] = str(retry)
                return resp
        return None

    @app.after_request
    def _headers(resp):
        resp.headers.setdefault('X-Content-Type-Options', 'nosniff')
        resp.headers.setdefault('X-Frame-Options', 'DENY')
        resp.headers.setdefault('Referrer-Policy', 'strict-origin-when-cross-origin')
        if request.path.startswith('/api/'):
            resp.headers.setdefault('Cache-Control', 'no-store')
        return resp
