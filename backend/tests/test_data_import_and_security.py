"""Real-data import validation + append pipeline, and API hardening."""
import pandas as pd
import pytest
from pathlib import Path

import data_import
import data_source
from data_import import DataValidationError, validate_frame
from data_generator import StressDataGenerator

SIM = Path(__file__).resolve().parent.parent / 'data' / 'freight_data.csv'


@pytest.fixture(scope='module')
def good():
    return pd.read_csv(SIM)


def test_valid_dataset_passes(good):
    clean, rep = validate_frame(good)
    assert rep['rows'] == len(good) and set(rep['rows_per_route']) == set(data_import.ROUTES)


@pytest.mark.parametrize('mutate,msg', [
    (lambda d: d.drop(columns=['bdi_index']), 'Missing required'),
    (lambda d: d[d['route'] != 'R15'], 'no data'),
    (lambda d: d.assign(route=d['route'].replace({'C18': 'ZZ9'})), 'Unknown route'),
    (lambda d: pd.concat([d, d.iloc[:1]]), 'duplicate'),
    (lambda d: d.assign(freight_rate=d['freight_rate'].where(d.index != 10, -5.0)), 'strictly positive'),
    (lambda d: d.assign(date=d['date'].where(d.index != 3, 'not-a-date')), 'unparseable date'),
    (lambda d: d.assign(freight_rate=d['freight_rate'].where(d.index != 300, 9999.0)), 'deviate'),
])
def test_bad_data_is_rejected_loudly(good, mutate, msg):
    with pytest.raises(DataValidationError, match=msg):
        validate_frame(mutate(good.copy()))


def test_short_gap_filled_long_gap_rejected(good):
    g = good.copy()
    short = g.drop(index=g[(g['route'] == 'C18')].index[100:102])
    _, rep = validate_frame(short)
    assert rep['filled_gaps']['C18'] == 2
    long_gap = g.drop(index=g[(g['route'] == 'C18')].index[100:110])
    with pytest.raises(DataValidationError, match='consecutive missing'):
        validate_frame(long_gap)


def test_too_little_history_rejected(good):
    small = good[pd.to_datetime(good['date']) < '2025-06-01']
    with pytest.raises(DataValidationError, match='need at least'):
        validate_frame(small)


@pytest.fixture()
def sandbox(tmp_path, monkeypatch):
    import database.db as dbm
    monkeypatch.setattr(data_import, 'DATA_DIR', tmp_path)
    monkeypatch.setattr(data_import, 'FREIGHT_CSV', tmp_path / 'freight_data.csv')
    monkeypatch.setattr(data_source, 'MARKER', tmp_path / 'data_source.json')
    monkeypatch.setattr(dbm, 'DB_FILE', tmp_path / 'x.db')
    return tmp_path


def test_import_marks_provenance_and_append_resolves(sandbox, good):
    st = StressDataGenerator(days=700, seed=5).generate_freight_data()
    path = sandbox / 'real.csv'
    st.to_csv(path, index=False)
    assert data_source.provenance() == data_source.SIMULATED
    rep = data_import.import_dataset(str(path), 'Unit-test feed', retrain=False, verbose=False)
    assert rep['rows'] == len(st)
    assert data_source.provenance() == data_source.REAL
    assert data_source.source_name('x') == 'Unit-test feed'
    # append two fresh days
    last = pd.to_datetime(st['date']).max()
    new = st[pd.to_datetime(st['date']) == last].copy()
    new['date'] = (last + pd.Timedelta(days=1)).strftime('%Y-%m-%d')
    nf = sandbox / 'new.csv'
    new.to_csv(nf, index=False)
    out = data_import.append_rates(str(nf))
    assert out['appended_rows'] == 6
    again = data_import.append_rates(str(nf))
    assert again['appended_rows'] == 0                                   # idempotent


# ------------------------------------------------------------------ security
def _client(**cfg):
    from app import create_app
    from config import TestingConfig
    C = type('C', (TestingConfig,), cfg)
    return create_app(C).test_client()


def test_api_key_required_when_configured():
    c = _client(API_KEY='s3cret')
    assert c.get('/health').status_code == 200                       # health stays public
    assert c.get('/api/market-analysis').status_code == 401
    assert c.get('/api/market-analysis', headers={'X-API-Key': 'wrong'}).status_code == 401
    assert c.get('/api/market-analysis', headers={'X-API-Key': 's3cret'}).status_code == 200


def test_rate_limit_returns_429_with_retry_after():
    c = _client(RATE_LIMIT_PER_MIN=3)
    codes = [c.get('/api/market-analysis').status_code for _ in range(5)]
    assert codes[:3] == [200, 200, 200] and codes[3:] == [429, 429]
    r = c.get('/api/market-analysis')
    assert 'Retry-After' in r.headers


def test_security_headers_present():
    r = _client().get('/api/market-analysis')
    assert r.headers['X-Content-Type-Options'] == 'nosniff'
    assert r.headers['X-Frame-Options'] == 'DENY'
    assert r.headers['Cache-Control'] == 'no-store'


def test_limiter_window_expires():
    from security import SlidingWindowLimiter
    lim = SlidingWindowLimiter(2, window_s=10)
    assert lim.check('a', 0)[0] and lim.check('a', 1)[0]
    assert not lim.check('a', 2)[0]
    assert lim.check('a', 11)[0]
    assert lim.check('b', 2)[0]                                      # independent clients


# ------------------------------------------------------------------ shared (Redis-style) rate limiter
class _FakeRedis:
    """Minimal in-memory stand-in for the two redis-py calls the limiter uses (incr, expire)."""
    def __init__(self):
        self.store, self.ttl = {}, {}

    def incr(self, k):
        self.store[k] = self.store.get(k, 0) + 1
        return self.store[k]

    def expire(self, k, s):
        self.ttl[k] = s


class _BrokenRedis:
    def incr(self, k):
        raise ConnectionError('redis down')

    def expire(self, k, s):
        raise ConnectionError('redis down')


def test_shared_limiter_counts_across_instances_with_one_store():
    from security import RedisFixedWindowLimiter
    store = _FakeRedis()
    a = RedisFixedWindowLimiter(store, 3, window_s=60)      # "worker A"
    b = RedisFixedWindowLimiter(store, 3, window_s=60)      # "worker B" sharing the same Redis
    now = 1_000_000.0
    results = [a.check('ip', now)[0], b.check('ip', now)[0], a.check('ip', now)[0], b.check('ip', now)[0]]
    assert results == [True, True, True, False]               # 4th request is refused although each worker saw only 2
    ok, retry = a.check('ip', now)
    assert not ok and 1 <= retry <= 61
    assert a.check('ip', now + 60)[0]                          # next window starts fresh
    assert a.check('other', now)[0]                            # independent clients
    assert all(t > 60 for t in store.ttl.values())             # counters expire on their own


def test_shared_limiter_degrades_to_in_process_when_redis_fails():
    from security import RedisFixedWindowLimiter, SlidingWindowLimiter
    lim = RedisFixedWindowLimiter(_BrokenRedis(), 2, fallback=SlidingWindowLimiter(2, 60))
    assert [lim.check('ip', 0.0)[0] for _ in range(3)] == [True, True, False]   # still limited, never a 500
    open_lim = RedisFixedWindowLimiter(_BrokenRedis(), 2)                      # no fallback -> fail open
    assert open_lim.check('ip', 0.0)[0]


def test_build_limiter_choices(monkeypatch):
    from security import build_limiter, SlidingWindowLimiter
    assert build_limiter(0)[1] == 'disabled'
    lim, backend = build_limiter(5, redis_url=None)
    assert backend == 'in-process' and isinstance(lim, SlidingWindowLimiter)
    lim, backend = build_limiter(5, redis_url='redis://127.0.0.1:1/0')      # unreachable (or redis not installed)
    assert backend == 'in-process'                                          # falls back instead of crashing


def test_multi_worker_in_process_limiter_logs_warning(monkeypatch, caplog):
    import logging
    from security import build_limiter
    monkeypatch.setenv('WEB_CONCURRENCY', '4')
    with caplog.at_level(logging.WARNING, logger='freightwise.security'):
        build_limiter(10)
    assert 'effective limit' in caplog.text and 'RATE_LIMIT_REDIS_URL' in caplog.text


def test_app_reports_limiter_backend():
    c = _client(RATE_LIMIT_PER_MIN=3)
    assert c.application.extensions['freightwise_limiter_backend'] == 'in-process'
