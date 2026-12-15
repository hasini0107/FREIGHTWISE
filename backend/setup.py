"""
FREIGHTWISE - Setup & Training Script

Regenerates the simulated datasets, retrains every forecasting model, seeds the
SQLite database and runs a health check. Works from any directory.

    python setup.py                 # (re)build everything
    python setup.py --missing-only  # only create what is absent
    python setup.py --test-api      # health check only
"""

import argparse
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import bootstrap  # noqa: E402


def check_api() -> bool:
    """Start the app in-process and hit /health."""
    print("[4/4] Verifying API in-process...")
    try:
        from app import create_app
        from config import TestingConfig
        client = create_app(TestingConfig).test_client()
        resp = client.get('/health')
        body = resp.get_json() or {}
        ok = resp.status_code == 200 and body.get('models_loaded', 0) > 0
        print(f"  {'OK' if ok else 'PROBLEM'}: /health -> {resp.status_code}, "
              f"models_loaded={body.get('models_loaded')}")
        return ok
    except Exception as exc:  # report, never hide
        print(f"  FAILED: {type(exc).__name__}: {exc}")
        return False


def main() -> int:
    parser = argparse.ArgumentParser(description='FREIGHTWISE setup')
    parser.add_argument('--missing-only', action='store_true',
                        help='Only create artifacts that do not exist yet')
    parser.add_argument('--test-api', action='store_true', help='Run the health check only')
    args = parser.parse_args()

    if args.test_api:
        return 0 if check_api() else 1

    force = not args.missing_only
    start = time.time()
    print("=" * 60)
    print("FREIGHTWISE SETUP")
    print("=" * 60)
    print("[1/4] Simulated datasets...")
    bootstrap.ensure_data(force=force)
    print("[2/4] Forecasting models (3 horizons x 6 routes)...")
    trained = bootstrap.ensure_models(force=force)
    print(f"  trained {trained} route(s)")
    print("[2b/4] Chartering decision model (WAIT / CHARTER NOW / MONITOR)...")
    dm_trained = bootstrap.ensure_decision_model(force=force)
    print(f"  {'trained' if dm_trained else 'already up to date'}")
    print("[3/4] Database...")
    from database.db import seed_db_if_empty
    seed_db_if_empty()
    print("  OK")
    ok = check_api()
    print("=" * 60)
    print(f"{'Setup complete' if ok else 'Setup finished WITH PROBLEMS'} in {time.time() - start:.0f}s")
    print("  Backend : python app.py")
    print("  Frontend: cd ../frontend && npm install && npm run dev")
    print("=" * 60)
    return 0 if ok else 1


if __name__ == '__main__':
    sys.exit(main())
