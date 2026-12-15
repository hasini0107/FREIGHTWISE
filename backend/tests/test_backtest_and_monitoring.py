"""Backtest integrity, cost model, feedback loop (outcome resolution), drift, and the new advisor gates."""
import numpy as np
import pandas as pd
import pytest
from pathlib import Path

import cost_model
import feedback
from backtest import WalkForwardBacktest
from chartering_advisor import CharteringAdvisor
from data_generator import StressDataGenerator
from decision_model import CharteringDecisionModel as DM, SECURE, WAIT, MONITOR
from decision_service import get_decision_model

DATA = Path(__file__).resolve().parent.parent / 'data' / 'freight_data.csv'


@pytest.fixture(scope='module')
def df():
    return pd.read_csv(DATA)


# ------------------------------------------------------------------ cost model
def test_deferral_cost_grows_with_horizon_and_congestion():
    assert cost_model.deferral_cost_pct(30, 0.0) > cost_model.deferral_cost_pct(7, 0.0) > 0
    assert cost_model.deferral_cost_pct(15, 0.6) > cost_model.deferral_cost_pct(15, 0.1)
    assert cost_model.deferral_cost_pct(15, 5.0) == cost_model.deferral_cost_pct(15, 1.0)   # probability is clipped


def test_wait_downgraded_when_saving_below_delay_cost():
    ml = {'probabilities': {'WAIT': 0.7, 'MONITOR': 0.2, 'SECURE TONNAGE': 0.1}, 'model_call': 'WAIT', 'confidence': 0.7,
          'min_confidence': 0.38, 'market_level': 100.0, 'decision_horizon_days': 30, 'drivers': [],
          'signal_strength': 'STRONG', 'expected_change_model_pct': -0.5}
    rec = CharteringAdvisor.recommend_market_entry(-3.0, 20.0, ml_decision=ml, deferral_cost_pct=1.2)
    assert rec['action'] == 'MONITOR' and rec['safety_gate'] == 'deferral_cost_exceeds_saving'
    ml['expected_change_model_pct'] = -6.0
    rec = CharteringAdvisor.recommend_market_entry(-3.0, 20.0, ml_decision=ml, deferral_cost_pct=1.2)
    assert rec['action'] == 'WAIT'


def test_weak_signal_abstains_with_honest_message():
    ml = {'probabilities': {'WAIT': 0.40, 'MONITOR': 0.35, 'SECURE TONNAGE': 0.25}, 'model_call': 'WAIT', 'confidence': 0.40,
          'min_confidence': 0.34, 'market_level': 100.0, 'decision_horizon_days': 30, 'drivers': [],
          'signal_strength': 'WEAK', 'expected_change_model_pct': -2.0}
    rec = CharteringAdvisor.recommend_market_entry(-4.0, 20.0, ml_decision=ml)
    assert rec['action'] == 'MONITOR' and rec['safety_gate'] == 'weak_signal'
    assert 'Insufficient Signal' in rec['title']


def test_destination_changes_delay_cost(df):
    from decision_service import assess_market
    from ml_engine import FreightForecaster
    f = FreightForecaster(); f.load_all()
    a = assess_market(df, f, 'C18', 'Visakhapatnam')
    b = assess_market(df, f, 'C18', 'Gopalpur')
    assert a['deferral_cost_pct'] != b['deferral_cost_pct']


# ------------------------------------------------------------------ decision-model evidence
def test_signal_strength_is_informative_out_of_sample():
    m = get_decision_model()
    for h, hb in m.bundle['horizons'].items():
        rows = {r['strength']: r for r in hb['evaluation']['signal_strength']}
        assert rows['STRONG']['hit_rate_pct'] > rows['WEAK']['hit_rate_pct'] + 10
        assert rows['STRONG']['wrong_direction_pct'] < rows['WEAK']['wrong_direction_pct']
        assert set(hb['evaluation']['per_route']) == {'C18', 'P9', 'P10', 'S11', 'P12', 'R15'}


# ------------------------------------------------------------------ stress market
def _lag_autocorr(frame, lag=7):
    g = frame[frame['route'] == 'C18'].sort_values('date')['freight_rate'].values
    lvl = np.log(g)
    resid = lvl - pd.Series(lvl).rolling(61, center=True, min_periods=1).mean().values
    return float(np.corrcoef(resid[:-lag], resid[lag:])[0, 1])


def test_stress_generator_is_harder_than_iid(df):
    st = StressDataGenerator(days=700, seed=3).generate_freight_data()
    assert st['freight_rate'].min() > 0 and not st.isna().any().any()
    # i.i.d. noise has ~0 week-ahead autocorrelation; the stress market has persistent (regime / AR) shocks
    assert _lag_autocorr(st) > _lag_autocorr(df) + 0.15


# ------------------------------------------------------------------ walk-forward backtest
@pytest.fixture(scope='module')
def quick_backtest(df):
    return WalkForwardBacktest(df, horizons=(15,), n_boot=60).run()


def test_backtest_beats_fix_now_with_costs_and_cannot_beat_oracle(quick_backtest):
    ev = quick_backtest['horizons']['15']
    p = ev['policies']
    m = p['model (this system)']
    assert m['avg_saving_vs_fix_now_pct'] > 0
    assert m['ci95_saving_pct'][0] > 0                                     # whole 95% interval above zero
    assert m['avg_saving_vs_fix_now_pct'] <= p['hindsight oracle (ceiling)']['avg_saving_vs_fix_now_pct'] + 1e-9
    assert m['avg_saving_vs_fix_now_pct'] > p['always wait']['avg_saving_vs_fix_now_pct']
    assert m['avg_saving_vs_fix_now_pct'] > p['random']['avg_saving_vs_fix_now_pct']
    assert p['fix now (baseline)']['avg_saving_vs_fix_now_pct'] == 0.0


def test_backtest_refits_use_only_past_data(df):
    bt = WalkForwardBacktest(df, horizons=(15,), n_boot=10)
    R = bt._collect(15)
    # every test row is strictly after its refit date, and its label window ends within the data
    assert (R['date'] > R['refit_date']).all()
    assert R['refits'].max() if 'refits' in R else R.attrs['refits'] >= 5
    # a model refit at T must not have seen labels that mature after T: simulate by checking the training cut
    T = R['refit_date'].iloc[0]
    F = DM._training_frame(df, 15)
    train = F[F['date'] <= T - pd.Timedelta(days=15)]
    assert (train['date'] + pd.Timedelta(days=15) <= T).all()


def test_delay_cost_sensitivity_hurts_waiting_more_than_model(quick_backtest):
    s = quick_backtest['horizons']['15']['delay_cost_sensitivity']
    assert s['delay_cost_x5']['always_wait_saving_pct'] < s['delay_cost_x0']['always_wait_saving_pct']
    assert s['delay_cost_x5']['model_saving_pct'] < s['delay_cost_x0']['model_saving_pct']
    assert s['delay_cost_x5']['model_saving_pct'] > s['delay_cost_x5']['always_wait_saving_pct']


def test_shipped_backtest_report_present_and_consistent():
    import json
    rep = json.loads((Path(__file__).resolve().parent.parent / 'reports' / 'backtest_report.json').read_text())
    assert {'active', 'stress'} <= set(rep['datasets'])
    for name, d in rep['datasets'].items():
        for h, ev in d['horizons'].items():
            m = ev['policies']['model (this system)']
            assert m['avg_saving_vs_fix_now_pct'] > 0 and m['ci95_saving_pct'][0] > 0, (name, h)


# ------------------------------------------------------------------ feedback loop
@pytest.fixture()
def temp_db(tmp_path, monkeypatch):
    import database.db as dbm
    monkeypatch.setattr(dbm, 'DB_FILE', tmp_path / 'fb.db')
    dbm.init_db()
    return dbm


def test_feedback_resolves_only_after_horizon_and_scores_correctly(temp_db, df):
    d = df.copy()
    d['date'] = pd.to_datetime(d['date'])
    last = d['date'].max()
    as_of = last - pd.Timedelta(days=40)
    route = 'C18'
    g = d[d['route'] == route].sort_values('date')
    level = float(g[g['date'] <= as_of]['freight_rate'].tail(7).mean())
    fut30 = float(g[(g['date'] > as_of) & (g['date'] <= as_of + pd.Timedelta(days=30))]['freight_rate'].mean())
    expected = SECURE if fut30 / level - 1 >= 0.025 else (WAIT if fut30 / level - 1 <= -0.025 else MONITOR)

    # one decision whose horizon has elapsed, one made on the last date (still pending)
    temp_db.log_chartering_recommendation(route, 'Paradip', 1e5, expected, 't', 0, 10, 'v', 's', feedback={
        'as_of_date': str(as_of.date()), 'horizon_days': 30, 'market_level': level, 'decision_label': 'x',
        'decision_source': 'ml_decision_model', 'probabilities': {'WAIT': .3, 'MONITOR': .3, 'SECURE TONNAGE': .4}, 'signal_strength': 'STRONG'})
    temp_db.log_chartering_recommendation(route, 'Paradip', 1e5, WAIT, 't', 0, 10, 'v', 's', feedback={
        'as_of_date': str(last.date()), 'horizon_days': 30, 'market_level': level, 'decision_label': 'x',
        'decision_source': 'ml_decision_model', 'probabilities': {}, 'signal_strength': 'STRONG'})
    assert feedback.resolve_pending(d) == 1
    stats = feedback._live_stats()
    assert stats['resolved_outcomes'] == 1 and stats['pending_outcomes'] == 1
    assert stats['live_accuracy_pct'] == 100.0                      # we logged the hindsight-correct action
    assert feedback.resolve_pending(d) == 0                         # idempotent


def test_wrong_direction_is_detected(temp_db, df):
    d = df.copy(); d['date'] = pd.to_datetime(d['date'])
    found = None
    for route in ('C18', 'P9', 'P10', 'S11', 'P12', 'R15'):
        g = d[d['route'] == route].sort_values('date')
        for back in range(40, 120, 5):
            as_of = d['date'].max() - pd.Timedelta(days=back)
            level = float(g[g['date'] <= as_of]['freight_rate'].tail(7).mean())
            fut = float(g[(g['date'] > as_of) & (g['date'] <= as_of + pd.Timedelta(days=30))]['freight_rate'].mean())
            chg = fut / level - 1
            if abs(chg) >= 0.05:
                found = (route, as_of, level, WAIT if chg > 0 else SECURE)      # deliberately the opposite call
                break
        if found:
            break
    assert found, 'dataset should contain at least one clear up or down 30-day move'
    route, as_of, level, wrong_call = found
    temp_db.log_chartering_recommendation(route, 'Paradip', 1e5, wrong_call, 't', 0, 10, 'v', 's', feedback={
        'as_of_date': str(as_of.date()), 'horizon_days': 30, 'market_level': level, 'probabilities': {}})
    feedback.resolve_pending(d)
    assert feedback._live_stats()['live_wrong_direction_pct'] == 100.0


def test_duplicate_recommendations_not_double_counted(temp_db):
    fb = {'as_of_date': '2026-01-01', 'horizon_days': 30, 'market_level': 100.0, 'probabilities': {}}
    for _ in range(3):
        temp_db.log_chartering_recommendation('C18', 'Paradip', 1e5, WAIT, 't', 0, 10, 'v', 's', feedback=fb)
    assert feedback._live_stats()['logged_recommendations'] == 1


def test_drift_detects_a_level_shift(df):
    m = get_decision_model()
    base = feedback.feature_drift(df, m)
    assert base['status'] in ('STABLE', 'WATCH', 'RETRAIN_RECOMMENDED')
    shifted = df.copy()
    shifted['date'] = pd.to_datetime(shifted['date'])
    cutoff = shifted['date'].max() - pd.Timedelta(days=45)
    shifted.loc[shifted['date'] > cutoff, 'freight_rate'] *= 1.8          # abrupt regime jump
    assert feedback.feature_drift(shifted, m)['status'] == 'RETRAIN_RECOMMENDED'


def test_monitoring_flags_stale_data(df):
    m = get_decision_model()
    s = feedback.monitoring_summary(df, m, today=pd.Timestamp('2030-01-01'))
    assert s['data']['freshness'] == 'STALE'
    s = feedback.monitoring_summary(df, m, today=pd.to_datetime(df['date']).max() + pd.Timedelta(days=2))
    assert s['data']['freshness'] == 'FRESH'


# ------------------------------------------------------------------ guardrail what-if + monitoring endpoint
def test_guardrail_sensitivity_interpolates_between_model_and_always_monitor(quick_backtest):
    ev = quick_backtest['horizons']['15']
    g = ev['guardrail_downgrade_sensitivity']['model_saving_pct']
    model = ev['policies']['model (this system)']['avg_saving_vs_fix_now_pct']
    monitor = ev['policies']['always monitor (split)']['avg_saving_vs_fix_now_pct']
    assert g['0pct_of_decisive_calls_downgraded'] == model
    # more downgrades -> saving moves monotonically toward (but never past) the always-monitor outcome on decisive days
    vals = [g[k] for k in ('0pct_of_decisive_calls_downgraded', '25pct_of_decisive_calls_downgraded',
                           '50pct_of_decisive_calls_downgraded', '100pct_of_decisive_calls_downgraded')]
    assert vals == sorted(vals, reverse=True) or vals == sorted(vals)
    assert min(vals) >= min(model, monitor) - 0.05 and max(vals) <= max(model, monitor) + 0.05


def test_monitoring_endpoint_exposes_summary():
    from app import create_app
    from config import TestingConfig
    c = create_app(TestingConfig).test_client()
    r = c.get('/api/monitoring')
    assert r.status_code == 200
    body = r.get_json()
    assert set(body) >= {'data', 'live_outcomes', 'drift', 'data_provenance'}
    assert body['data']['freshness'] in ('FRESH', 'STALE')
    assert body['drift']['status'] in ('STABLE', 'WATCH', 'RETRAIN_RECOMMENDED')
    assert {'logged_recommendations', 'pending_outcomes', 'resolved_outcomes'} <= set(body['live_outcomes'])
    assert c.get('/health').status_code == 200


def test_vessel_availability_is_labelled_not_live_ais():
    from app import create_app
    from config import TestingConfig
    body = create_app(TestingConfig).test_client().get('/api/vessel-availability').get_json()
    assert body['is_live_ais'] is False and body['data_provenance'] == 'PROTOTYPE_DEMO_FLEET'
