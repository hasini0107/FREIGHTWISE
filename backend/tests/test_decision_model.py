"""
Tests for the ML chartering decision model and the shared decision service.
"""
import numpy as np
import pandas as pd
import pytest
from pathlib import Path

from decision_model import CharteringDecisionModel, WAIT, SECURE, MONITOR
from decision_service import assess_market, effective_horizon, get_decision_model
from chartering_advisor import CharteringAdvisor
from ml_engine import FreightForecaster

DATA = Path(__file__).resolve().parent.parent / 'data' / 'freight_data.csv'
ROUTES = ['C18', 'P9', 'P10', 'S11', 'P12', 'R15']


@pytest.fixture(scope='module')
def df():
    return pd.read_csv(DATA)


@pytest.fixture(scope='module')
def model():
    m = get_decision_model()
    assert m.is_loaded
    return m


@pytest.fixture(scope='module')
def forecaster():
    f = FreightForecaster()
    f.load_all()
    return f


def test_features_use_only_past_data(df):
    """Changing future rates must not change features at t (no look-ahead)."""
    g = df[df['route'] == 'C18'].sort_values('date').reset_index(drop=True)
    base = CharteringDecisionModel.build_features(g)
    t = 300
    g2 = g.copy()
    g2.loc[t + 1:, 'freight_rate'] = g2.loc[t + 1:, 'freight_rate'] * 3.0
    alt = CharteringDecisionModel.build_features(g2)
    cols = CharteringDecisionModel.FEATURES
    np.testing.assert_allclose(base.loc[t, cols].astype(float), alt.loc[t, cols].astype(float))


def test_labels_follow_hindsight_definition(df):
    g = df[df['route'] == 'P9'].sort_values('date').reset_index(drop=True)
    F = CharteringDecisionModel.build_features(g, horizon=15)
    t = 200
    now = g['freight_rate'].iloc[t - 6:t + 1].mean()
    fut = g['freight_rate'].iloc[t + 1:t + 16].mean()
    chg = fut / now - 1
    expected = SECURE if chg >= 0.025 else WAIT if chg <= -0.025 else MONITOR
    assert F.loc[t, 'label'] == expected


def test_model_beats_naive_policies_out_of_sample(model):
    for h, hb in model.bundle['horizons'].items():
        cv = hb['evaluation']['blocked_cv']
        s = cv['avg_saving_vs_fix_now_pct']
        assert cv['accuracy_pct'] > cv['majority_class_accuracy_pct'] + 10
        assert s['model'] > s['always_wait'] > -1
        assert s['model'] > s['always_monitor']
        assert s['model'] <= s['hindsight_oracle'] + 1e-6
        assert cv['wrong_direction_rate_pct'] < 20


def test_probabilities_valid_and_capped(model, df):
    for r in ROUTES:
        for h in (7, 15, 30):
            p = model.predict(df, r, h)
            probs = p['probabilities']
            assert abs(sum(probs.values()) - 1.0) < 1e-3
            assert max(probs.values()) <= 0.99
            assert p['model_call'] in (WAIT, MONITOR, SECURE)


def test_decisions_are_not_always_wait(df, forecaster):
    """Regression test for the original bug: the advisor returned WAIT almost regardless of input."""
    actions = set()
    for r in ROUTES:
        a = assess_market(df, forecaster, r, 'Visakhapatnam', days_ahead=30, laycan_flexibility_days=30)
        actions.add(a['market_entry']['action'])
    assert {'WAIT', 'SECURE TONNAGE'} <= actions


def test_forecast_benchmark_is_smoothed_level(df, forecaster):
    fc = forecaster.predict(df, 'R15', days_ahead=30)
    g = df[df['route'] == 'R15'].sort_values('date')
    assert fc['spot_rate'] == pytest.approx(g['freight_rate'].iloc[-1], abs=0.01)
    assert fc['market_level'] == pytest.approx(g['freight_rate'].tail(7).mean(), abs=0.01)
    expected = (fc['prediction'] / fc['market_level'] - 1) * 100
    assert fc['expected_change_percent'] == pytest.approx(expected, abs=0.05)


def test_decision_contradicts_displayed_forecast_only_with_strong_signal_and_a_visible_note(df, forecaster):
    for r in ROUTES:
        for h in (7, 15, 30):
            a = assess_market(df, forecaster, r, 'Paradip', days_ahead=h, laycan_flexibility_days=30)
            me, chg = a['market_entry'], a['expected_change']
            if me['decision_source'] != 'ml_decision_model':
                continue
            conflict = (me['action'] == 'WAIT' and chg >= 0) or (me['action'] == 'SECURE TONNAGE' and chg <= 0)
            assert conflict == me['forecast_conflict']
            if conflict:
                assert me['signal_strength'] == 'STRONG'
                assert any('point forecast' in x for x in me['primary_reasons'])


def test_urgent_and_short_laycan_always_secure(df, forecaster):
    for r in ROUTES:
        urgent = assess_market(df, forecaster, r, 'Paradip', is_urgent=True)
        short = assess_market(df, forecaster, r, 'Paradip', laycan_flexibility_days=3)
        assert urgent['market_entry']['action'] == 'SECURE TONNAGE'
        assert short['market_entry']['action'] == 'SECURE TONNAGE'


def test_horizon_limited_by_laycan():
    assert effective_horizon(30, 30) == 30
    assert effective_horizon(30, 15) == 15
    assert effective_horizon(30, 10) == 7
    assert effective_horizon(7, 45) == 7


def test_high_risk_guardrail_overrides_ml():
    ml = {'probabilities': {'WAIT': 0.9, 'MONITOR': 0.05, 'SECURE TONNAGE': 0.05}, 'model_call': 'WAIT',
          'confidence': 0.9, 'min_confidence': 0.38, 'market_level': 100.0, 'decision_horizon_days': 30, 'drivers': []}
    rec = CharteringAdvisor.recommend_market_entry(-8.0, 75.0, ml_decision=ml)
    assert rec['action'] == 'MONITOR' and rec['decision_source'] == 'rule_high_risk'


def test_forecast_disagreement_downgrades_to_monitor():
    ml = {'probabilities': {'WAIT': 0.8, 'MONITOR': 0.1, 'SECURE TONNAGE': 0.1}, 'model_call': 'WAIT',
          'confidence': 0.8, 'min_confidence': 0.38, 'market_level': 100.0, 'decision_horizon_days': 30, 'drivers': []}
    rec = CharteringAdvisor.recommend_market_entry(+3.0, 30.0, ml_decision=ml)
    assert rec['action'] == 'MONITOR' and rec['safety_gate'] == 'forecast_disagrees'


def test_ml_titles_match_explanations():
    def ml(call):
        p = {'WAIT': 0.05, 'MONITOR': 0.05, 'SECURE TONNAGE': 0.05}
        p[call] = 0.9
        return {'probabilities': p, 'model_call': call, 'confidence': 0.9, 'min_confidence': 0.38,
                'market_level': 100.0, 'decision_horizon_days': 30, 'drivers': []}
    w = CharteringAdvisor.recommend_market_entry(-5.0, 30.0, ml_decision=ml(WAIT))
    s = CharteringAdvisor.recommend_market_entry(5.0, 30.0, ml_decision=ml(SECURE))
    assert w['action'] == 'WAIT' and 'soften' in w['explanation'].lower() and w['decision_label'] == 'WAIT'
    assert s['action'] == 'SECURE TONNAGE' and 'upward' in s['title'].lower() and s['decision_label'] == 'CHARTER NOW'


def test_api_and_export_agree(df):
    from app import create_app
    from config import TestingConfig
    client = create_app(TestingConfig).test_client()
    for route in ROUTES:
        api = client.post('/api/chartering-recommendation',
                          json={'route': route, 'cargo_qty': 100000, 'destination': 'Visakhapatnam'}).get_json()
        rep = client.get(f'/api/export-report?format=json&route={route}&destination=Visakhapatnam&cargo_qty=100000').get_json()
        assert rep['chartering_decision']['recommended_action'] == api['action']


def test_strong_signal_not_vetoed_by_noisy_forecast_but_moderate_is():
    base = {'probabilities': {'WAIT': 0.9, 'MONITOR': 0.05, 'SECURE TONNAGE': 0.05}, 'model_call': 'WAIT', 'confidence': 0.9,
            'min_confidence': 0.38, 'market_level': 100.0, 'decision_horizon_days': 30, 'drivers': [],
            'expected_change_model_pct': -8.0}
    strong = CharteringAdvisor.recommend_market_entry(+1.0, 20.0, ml_decision={**base, 'signal_strength': 'STRONG'})
    moderate = CharteringAdvisor.recommend_market_entry(+1.0, 20.0, ml_decision={**base, 'signal_strength': 'MODERATE'})
    assert strong['action'] == 'WAIT' and strong['forecast_conflict'] is True
    assert moderate['action'] == 'MONITOR' and moderate['safety_gate'] == 'forecast_disagrees'
