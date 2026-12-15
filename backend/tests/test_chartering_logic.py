"""
Tests for Chartering Recommendation Commercial Direction & Explainability.
Validates the 6 required maritime operational scenarios:
1. Freight rates rising with non-urgent cargo.
2. Freight rates falling with non-urgent cargo.
3. Urgent cargo with rising rates.
4. Urgent cargo with falling rates (prompt laycan overrides rate softening).
5. High market volatility.
6. High operational risk.
"""

import pytest
from chartering_advisor import CharteringAdvisor

@pytest.fixture
def advisor():
    return CharteringAdvisor()

def test_scenario_1_rising_rates_non_urgent(advisor):
    """Scenario 1: Rates rising with non-urgent cargo -> SECURE TONNAGE / ENTER NOW."""
    rec = advisor.recommend_market_entry(
        expected_change_pct=5.5,
        risk_score=35.0,
        is_urgent=False,
        laycan_flexibility_days=15
    )
    assert rec['action'] == 'SECURE TONNAGE'
    assert rec['signal'] == 'ENTER NOW'
    assert 'Upward Rate Pressure' in rec['title']
    assert 'locks in prevailing lower' in rec['explanation'].lower()
    assert len(rec['primary_reasons']) >= 2
    assert len(rec['limitations']) > 0

def test_scenario_2_falling_rates_non_urgent(advisor):
    """Scenario 2: Rates falling with non-urgent cargo -> WAIT / MONITOR SPOT."""
    rec = advisor.recommend_market_entry(
        expected_change_pct=-4.5,
        risk_score=40.0,
        is_urgent=False,
        laycan_flexibility_days=15
    )
    assert rec['action'] == 'WAIT'
    assert rec['signal'] == 'WAIT'
    assert 'Softening Expected Ahead' in rec['title']
    assert 'soften' in rec['explanation'].lower()
    assert len(rec['primary_reasons']) >= 2
    assert len(rec['limitations']) > 0

def test_scenario_3_urgent_cargo_rising_rates(advisor):
    """Scenario 3: Urgent cargo with rising rates -> SECURE TONNAGE (Operational Laycan Priority)."""
    rec = advisor.recommend_market_entry(
        expected_change_pct=6.0,
        risk_score=45.0,
        is_urgent=True,
        laycan_flexibility_days=3
    )
    assert rec['action'] == 'SECURE TONNAGE'
    assert rec['signal'] == 'ENTER NOW'
    assert 'Operational Laycan Priority' in rec['title']
    assert 'prompt' in rec['explanation'].lower()

def test_scenario_4_urgent_cargo_falling_rates_overrides_softening(advisor):
    """Scenario 4: Urgent cargo with falling rates -> SECURE TONNAGE (Laycan overrides market softening)."""
    rec = advisor.recommend_market_entry(
        expected_change_pct=-5.5,
        risk_score=45.0,
        is_urgent=True,
        laycan_flexibility_days=3
    )
    assert rec['action'] == 'SECURE TONNAGE'
    assert rec['signal'] == 'ENTER NOW'
    assert 'Operational Laycan Priority' in rec['title']
    assert 'prompt' in rec['explanation'].lower()
    # Confirms charterer does not wait when physical cargo must be shipped promptly
    assert 'regardless of short-term rate movements' in rec['explanation'].lower()

def test_scenario_5_high_market_volatility_triggers_monitor(advisor):
    """Scenario 5: High market volatility (elevated risk >= 70) -> MONITOR / REVIEW."""
    rec = advisor.recommend_market_entry(
        expected_change_pct=4.0,
        risk_score=75.0,
        is_urgent=False,
        laycan_flexibility_days=15
    )
    assert rec['action'] == 'MONITOR'
    assert rec['signal'] == 'MONITOR'
    assert 'Volatility & Risk' in rec['title']
    assert 'volatility' in rec['explanation'].lower()

def test_scenario_6_high_operational_risk_triggers_monitor(advisor):
    """Scenario 6: High operational port congestion risk (risk >= 70) -> MONITOR / REVIEW."""
    rec = advisor.recommend_market_entry(
        expected_change_pct=-2.0,
        risk_score=82.0,
        is_urgent=False,
        laycan_flexibility_days=20
    )
    assert rec['action'] == 'MONITOR'
    assert rec['signal'] == 'MONITOR'
    assert 'Volatility & Risk' in rec['title']
    assert 'congestion' in rec['explanation'].lower()

def test_no_contradiction_between_title_and_explanation(advisor):
    """Verify that titles never contradict explanations under any permutation."""
    for change in [-8.0, -4.0, -1.0, 0.0, 1.0, 4.0, 8.0]:
        for risk in [25.0, 50.0, 75.0]:
            rec = advisor.recommend_market_entry(expected_change_pct=change, risk_score=risk)
            title = rec['title'].lower()
            expl = rec['explanation'].lower()

            if 'upward' in title or 'increase' in title:
                assert 'soften' not in title
                assert 'increase' in expl or 'upward' in expl
            if 'softening' in title:
                assert 'increase' not in title
                assert 'soften' in expl
