"""
FREIGHTWISE - Feedback loop and live monitoring.

Every recommendation is logged with the decision, its probabilities and the market level it was made against.
Once enough NEW data has arrived to observe what actually happened over the decision horizon, the recommendation
is RESOLVED: realized future average rate, realized outcome (WAIT / MONITOR / CHARTER NOW in hindsight) and whether
the call was right or pointed the wrong way. The monitoring summary then reports live accuracy and checks for
data staleness and feature drift against the training distribution.

New rows arrive via data_import.append_rates() (or `python scripts/append_rates.py new.csv`).
"""
from datetime import datetime, timezone
from typing import Any, Dict, Optional

import numpy as np
import pandas as pd

from database.db import get_connection, init_db
from decision_model import CharteringDecisionModel as DM, MONITOR, SECURE, WAIT

STALE_AFTER_DAYS = 7
DRIFT_WATCH, DRIFT_ALERT = 0.75, 1.5          # in training standard deviations
DRIFT_FEATURES = [f for f in DM.FEATURES if f not in ('sin_doy', 'cos_doy')]   # calendar features drift by design


def resolve_pending(df: pd.DataFrame) -> int:
    """Resolve every PENDING recommendation whose horizon has fully elapsed in `df`. Returns rows resolved."""
    init_db()
    d = df.copy()
    d['date'] = pd.to_datetime(d['date'])
    last = d['date'].max()
    conn = get_connection()
    n = 0
    try:
        rows = conn.execute(
            "SELECT id, route, as_of_date, horizon_days, decision_label, action, market_level FROM chartering_recommendations "
            "WHERE outcome_status='PENDING' AND as_of_date IS NOT NULL").fetchall()
        for r in rows:
            as_of = pd.to_datetime(r['as_of_date'])
            h = int(r['horizon_days'])
            if last < as_of + pd.Timedelta(days=h) or not r['market_level']:
                continue
            g = d[(d['route'] == r['route']) & (d['date'] > as_of) & (d['date'] <= as_of + pd.Timedelta(days=h))]
            if len(g) < h:
                continue
            fut = float(g['freight_rate'].mean())
            chg = fut / float(r['market_level']) - 1.0
            outcome = SECURE if chg >= DM.BAND else (WAIT if chg <= -DM.BAND else MONITOR)
            action = r['action']
            correct = int(action == outcome)
            wrong_dir = int((action == WAIT and chg >= DM.BAND) or (action == SECURE and chg <= -DM.BAND))
            conn.execute(
                "UPDATE chartering_recommendations SET outcome_status='RESOLVED', realized_future_avg=?, realized_change_pct=?, "
                "realized_outcome=?, decision_correct=?, direction_wrong=?, resolved_at=? WHERE id=?",
                (fut, chg * 100.0, outcome, correct, wrong_dir, datetime.now(timezone.utc).isoformat(), r['id']))
            n += 1
        conn.commit()
    finally:
        conn.close()
    return n


def _live_stats() -> Dict[str, Any]:
    init_db()
    conn = get_connection()
    try:
        tot = conn.execute("SELECT COUNT(*) c FROM chartering_recommendations WHERE as_of_date IS NOT NULL").fetchone()['c']
        pend = conn.execute("SELECT COUNT(*) c FROM chartering_recommendations WHERE outcome_status='PENDING' AND as_of_date IS NOT NULL").fetchone()['c']
        res = conn.execute("SELECT decision_correct, direction_wrong, action FROM chartering_recommendations WHERE outcome_status='RESOLVED'").fetchall()
    finally:
        conn.close()
    n = len(res)
    decisive = [r for r in res if r['action'] in (WAIT, SECURE)]
    return {
        'logged_recommendations': int(tot),
        'pending_outcomes': int(pend),
        'resolved_outcomes': n,
        'live_accuracy_pct': round(100.0 * sum(r['decision_correct'] for r in res) / n, 1) if n else None,
        'live_wrong_direction_pct': round(100.0 * sum(r['direction_wrong'] for r in decisive) / len(decisive), 1) if decisive else None,
        'note': ('Live accuracy needs resolved outcomes: append newer rate rows with scripts/append_rates.py once the decision '
                 'horizon has elapsed.') if n == 0 else 'Computed from recommendations whose horizon has fully elapsed.',
    }


def feature_drift(df: pd.DataFrame, model: DM, horizon: int = 30, window_days: int = 60) -> Dict[str, Any]:
    """Recent pooled feature means vs the training distribution, in training standard deviations."""
    if not model.is_loaded:
        return {'status': 'UNAVAILABLE', 'features': {}}
    hb = model.bundle['horizons'][horizon]
    sc = hb['scaler']
    frames = [DM.build_features(g) for _, g in df.groupby('route')]
    F = pd.concat(frames, ignore_index=True).dropna(subset=DM.FEATURES)
    cutoff = F['date'].max() - pd.Timedelta(days=window_days)
    recent = F[F['date'] > cutoff]
    out, worst = {}, 0.0
    for i, f in enumerate(DM.FEATURES):
        if f not in DRIFT_FEATURES or recent.empty:
            continue
        shift = float((recent[f].mean() - sc.mean_[i]) / max(sc.scale_[i], 1e-9))
        status = 'ALERT' if abs(shift) >= DRIFT_ALERT else ('WATCH' if abs(shift) >= DRIFT_WATCH else 'OK')
        out[f] = {'shift_in_training_sd': round(shift, 2), 'status': status}
        worst = max(worst, abs(shift))
    overall = 'RETRAIN_RECOMMENDED' if worst >= DRIFT_ALERT else ('WATCH' if worst >= DRIFT_WATCH else 'STABLE')
    return {'status': overall, 'window_days': window_days, 'features': out}


def monitoring_summary(df: pd.DataFrame, model: DM, today: Optional[pd.Timestamp] = None) -> Dict[str, Any]:
    resolved_now = resolve_pending(df)
    today = pd.Timestamp(today) if today is not None else pd.Timestamp.now().normalize()
    last = pd.to_datetime(df['date']).max()
    age = int((today - last).days)
    return {
        'data': {
            'last_observation': str(last.date()),
            'age_days': age,
            'freshness': 'STALE' if age > STALE_AFTER_DAYS else 'FRESH',
            'stale_threshold_days': STALE_AFTER_DAYS,
            'action_if_stale': 'Append newer rows (scripts/append_rates.py) or import a fresh dataset; recommendations describe the market only up to the last observation.',
        },
        'live_outcomes': {**_live_stats(), 'resolved_this_call': resolved_now},
        'drift': feature_drift(df, model),
    }
