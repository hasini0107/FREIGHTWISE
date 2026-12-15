"""
FREIGHTWISE - Real-market data import and append pipeline.

The shipped dataset is SIMULATED. To run the whole system (forecaster, decision model, backtest, monitoring) on
real data, supply a CSV with these columns - one row per route per calendar day:

    date, route, freight_rate, bunker_price, bdi_index, commodity_price

route must be one of C18, P9, P10, S11, P12, R15 (Baltic route codes). Suggested public sources: Baltic Exchange
route assessments or a broker feed for freight_rate; Baltic Dry Index for bdi_index; EIA / Argus-style VLSFO or
Brent-linked series for bunker_price; a benchmark coal / iron-ore price for commodity_price.

Validation is strict on purpose - bad data must fail loudly, not quietly poison the models:
  * required columns, parseable dates, known routes, every route present
  * no duplicate (route, date); strictly positive prices
  * gaps up to MAX_FILL_DAYS are forward-filled (and reported); longer gaps are rejected
  * spikes more than SPIKE_FACTOR x the 30-day rolling median are rejected as likely unit/typo errors
  * at least MIN_ROWS_PER_ROUTE rows per route
"""
from pathlib import Path
from typing import Any, Dict, Tuple

import numpy as np
import pandas as pd

import data_source

REQUIRED = ['date', 'route', 'freight_rate', 'bunker_price', 'bdi_index', 'commodity_price']
ROUTES = ['C18', 'P9', 'P10', 'S11', 'P12', 'R15']
MIN_ROWS_PER_ROUTE = 400
MAX_FILL_DAYS = 3
SPIKE_FACTOR = 4.0
DATA_DIR = Path(__file__).resolve().parent / 'data'
FREIGHT_CSV = DATA_DIR / 'freight_data.csv'


class DataValidationError(ValueError):
    pass


def validate_frame(df: pd.DataFrame, min_rows: int = MIN_ROWS_PER_ROUTE) -> Tuple[pd.DataFrame, Dict[str, Any]]:
    df = df.copy()
    df.columns = [str(c).strip().lower() for c in df.columns]
    missing = [c for c in REQUIRED if c not in df.columns]
    if missing:
        raise DataValidationError(f"Missing required column(s): {', '.join(missing)}")
    df = df[REQUIRED]

    df['date'] = pd.to_datetime(df['date'], errors='coerce')
    if df['date'].isna().any():
        raise DataValidationError(f"{int(df['date'].isna().sum())} row(s) have an unparseable date")
    df['route'] = df['route'].astype(str).str.strip().str.upper()
    unknown = sorted(set(df['route']) - set(ROUTES))
    if unknown:
        raise DataValidationError(f"Unknown route code(s): {', '.join(unknown)}. Allowed: {', '.join(ROUTES)}")
    absent = sorted(set(ROUTES) - set(df['route']))
    if absent:
        raise DataValidationError(f"Route(s) with no data: {', '.join(absent)}. All six routes are required.")
    for c in REQUIRED[2:]:
        df[c] = pd.to_numeric(df[c], errors='coerce')
    if df[REQUIRED[2:]].isna().any().any():
        raise DataValidationError('Non-numeric or empty values found in price columns')
    if (df[REQUIRED[2:]] <= 0).any().any():
        raise DataValidationError('All prices and indices must be strictly positive')
    if df.duplicated(['route', 'date']).any():
        raise DataValidationError(f"{int(df.duplicated(['route', 'date']).sum())} duplicate (route, date) row(s)")

    report: Dict[str, Any] = {'filled_gaps': {}, 'rows_per_route': {}}
    parts = []
    for route, g in df.groupby('route'):
        g = g.sort_values('date').set_index('date')
        full = pd.date_range(g.index.min(), g.index.max(), freq='D')
        gaps = full.difference(g.index)
        if len(gaps):
            # longest consecutive run of missing days
            run, best, prev = 0, 0, None
            for d in gaps:
                run = run + 1 if prev is not None and (d - prev).days == 1 else 1
                best, prev = max(best, run), d
            if best > MAX_FILL_DAYS:
                raise DataValidationError(f"Route {route}: gap of {best} consecutive missing days (max {MAX_FILL_DAYS})")
            report['filled_gaps'][route] = int(len(gaps))
            g = g.reindex(full).ffill()
        med = g['freight_rate'].rolling(30, min_periods=10).median()
        spikes = (g['freight_rate'] > SPIKE_FACTOR * med) | (g['freight_rate'] < med / SPIKE_FACTOR)
        if spikes.any():
            raise DataValidationError(
                f"Route {route}: {int(spikes.sum())} freight_rate value(s) deviate more than {SPIKE_FACTOR:g}x from the "
                f"30-day median (first on {spikes[spikes].index[0]:%Y-%m-%d}); check units / typos")
        if len(g) < min_rows:
            raise DataValidationError(f"Route {route}: only {len(g)} rows (need at least {min_rows})")
        g = g.rename_axis('date').reset_index()
        g['route'] = route
        report['rows_per_route'][route] = int(len(g))
        parts.append(g)
    clean = pd.concat(parts, ignore_index=True)[REQUIRED]
    clean['date'] = clean['date'].dt.strftime('%Y-%m-%d')
    clean = clean.sort_values(['route', 'date']).reset_index(drop=True)
    report['date_range'] = [str(clean['date'].min()), str(clean['date'].max())]
    report['rows'] = int(len(clean))
    return clean, report


def import_dataset(path: str, source_name: str, retrain: bool = True, verbose: bool = True) -> Dict[str, Any]:
    """Validate a real-data CSV, install it as the active dataset, mark provenance, rebuild models and DB table."""
    raw = pd.read_csv(path)
    clean, report = validate_frame(raw)
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    clean.to_csv(FREIGHT_CSV, index=False)
    data_source.write_marker(source_name, False, {'imported_rows': report['rows'], 'date_range': report['date_range']})
    _refresh_db_table(clean)
    if retrain:
        import bootstrap
        bootstrap.ensure_models(force=True, verbose=verbose)
        bootstrap.ensure_decision_model(force=True, verbose=verbose)
    report['source'] = source_name
    report['retrained'] = bool(retrain)
    return report


def append_rates(path: str, resolve_outcomes: bool = True) -> Dict[str, Any]:
    """Append newer daily rows to the active dataset (same columns), then resolve pending recommendations."""
    new_raw = pd.read_csv(path)
    new_raw.columns = [str(c).strip().lower() for c in new_raw.columns]
    cur = pd.read_csv(FREIGHT_CSV)
    new_raw['date'] = pd.to_datetime(new_raw['date']).dt.strftime('%Y-%m-%d')
    key = set(zip(cur['route'], cur['date']))
    fresh = new_raw[[(r, d) not in key for r, d in zip(new_raw['route'].str.upper(), new_raw['date'])]]
    merged = pd.concat([cur, fresh[REQUIRED]], ignore_index=True)
    clean, report = validate_frame(merged)
    clean.to_csv(FREIGHT_CSV, index=False)
    _refresh_db_table(clean)
    report['appended_rows'] = int(len(fresh))
    if resolve_outcomes:
        import feedback
        report['outcomes_resolved'] = feedback.resolve_pending(clean)
    return report


def _refresh_db_table(df: pd.DataFrame) -> None:
    from database.db import get_connection, init_db
    init_db()
    conn = get_connection()
    try:
        src = data_source.provenance()
        conn.execute("DELETE FROM freight_rates")
        conn.executemany(
            "INSERT OR REPLACE INTO freight_rates (date, route, freight_rate, bunker_price, bdi_index, commodity_price, data_source) VALUES (?,?,?,?,?,?,?)",
            [(r.date, r.route, float(r.freight_rate), float(r.bunker_price), float(r.bdi_index), float(r.commodity_price), src)
             for r in df.itertuples(index=False)])
        conn.commit()
    finally:
        conn.close()
