"""
FREIGHTWISE - Artifact bootstrap.

The repository does not commit generated files (training CSV, trained models,
SQLite DB). This module recreates whatever is missing, so a fresh `git clone`
works with one command:

    python app.py          # or: pytest, or: python setup.py

Everything is deterministic (fixed seeds), so regenerated artifacts are
reproducible. All paths are anchored to this file, never the working directory.
Set FREIGHTWISE_SKIP_BOOTSTRAP=1 to disable auto-generation.
"""

import os
from pathlib import Path

import pandas as pd

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / 'data'
MODEL_DIR = BASE_DIR / 'models'
FREIGHT_CSV = DATA_DIR / 'freight_data.csv'
DATA_DAYS = 638          # Jan 2025 - Sep 2026 of simulated daily history


def _log(msg: str, verbose: bool):
    if verbose:
        print(msg, flush=True)


def ensure_data(force: bool = False, verbose: bool = True) -> bool:
    """Generate the simulated CSV datasets that are missing (or all, if force)."""
    from data_generator import FreightDataGenerator

    DATA_DIR.mkdir(parents=True, exist_ok=True)
    targets = {
        'freight_data.csv': 'generate_freight_data',
        'port_constraints.csv': 'generate_port_constraints',
        'vessel_specs.csv': 'generate_vessel_specs',
    }
    created = False
    gen = FreightDataGenerator(days=DATA_DAYS)
    for filename, method in targets.items():
        path = DATA_DIR / filename
        if force or not path.exists():
            getattr(gen, method)().to_csv(path, index=False)
            _log(f"  + generated data/{filename}", verbose)
            created = True
    return created


def ensure_models(force: bool = False, verbose: bool = True) -> int:
    """Train and save per-route forecasting models that are missing. Returns routes trained."""
    from ml_engine import FreightForecaster

    forecaster = FreightForecaster(model_dir=MODEL_DIR)
    missing = [r for r in forecaster.ROUTES if not (MODEL_DIR / f"{r}_model.pkl").exists()]
    if not force and not missing:
        return 0

    ensure_data(force=False, verbose=verbose)
    df = pd.read_csv(FREIGHT_CSV)
    routes = forecaster.ROUTES if force else missing
    _log(f"  + training models for: {', '.join(routes)} (one-time, ~15 s)", verbose)
    for route in routes:
        if not forecaster.train_route(df, route, verbose=False):
            raise RuntimeError(f"Training failed for route {route}")
    forecaster.save_all()
    return len(routes)


def ensure_artifacts(force: bool = False, verbose: bool = True) -> None:
    """Make sure data, models and the database exist. Safe to call repeatedly."""
    if os.environ.get('FREIGHTWISE_SKIP_BOOTSTRAP') == '1':
        return
    ensure_data(force=force, verbose=verbose)
    ensure_models(force=force, verbose=verbose)
    from database.db import seed_db_if_empty
    seed_db_if_empty()


if __name__ == '__main__':
    ensure_artifacts(verbose=True)
    print("Artifacts ready.")
