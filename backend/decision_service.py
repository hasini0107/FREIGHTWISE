"""
FREIGHTWISE - Shared market-decision service.

One place that turns (route, destination, horizon, urgency, laycan) into the market-entry decision,
so the Chartering Advisor API, the Report page and the CSV/JSON export can never disagree.

Pipeline
--------
1. Effective horizon  = longest trained horizon (7/15/30) that fits inside the requested horizon AND the
                        laycan flexibility (you cannot "wait 30 days" with a 12-day laycan window).
2. Rate forecast      = FreightForecaster at that horizon (benchmarked to the 7-day market level).
3. Composite risk     = RiskAnalyzer (forecast spread, volatility, port congestion, demand).
4. ML decision model  = probabilities for WAIT / MONITOR / SECURE TONNAGE (charter now).
5. Advisor            = guardrails (urgent laycan, high risk), ML call, forecast second-opinion check.
"""

from pathlib import Path
from typing import Any, Dict, Optional

import pandas as pd

from chartering_advisor import CharteringAdvisor, RiskAnalyzer
from cost_model import deferral_cost_pct
from decision_model import CharteringDecisionModel
from port_constraint_engine import PortConstraintEngine

MODEL_DIR = Path(__file__).resolve().parent / 'models'

_decision_model: Optional[CharteringDecisionModel] = None
_advisor = CharteringAdvisor()
_risk_analyzer = RiskAnalyzer()


def get_decision_model(reload: bool = False) -> CharteringDecisionModel:
    """Lazy singleton. Never raises: an unloadable model simply means the legacy rules are used."""
    global _decision_model
    if _decision_model is None or reload:
        _decision_model = CharteringDecisionModel(model_dir=MODEL_DIR)
        _decision_model.load()
    return _decision_model


def effective_horizon(requested_days: int, laycan_days: int, trained=(7, 15, 30)) -> int:
    """Longest trained horizon not exceeding min(requested, laycan); never below the shortest trained one."""
    cap = max(1, min(int(requested_days), int(laycan_days)))
    fitting = [h for h in trained if h <= cap]
    if fitting:
        return max(fitting)
    return min(trained)


def parse_bool(value: Any) -> bool:
    if isinstance(value, bool):
        return value
    return str(value).strip().lower() in ('1', 'true', 'yes', 'y', 'on')


def assess_market(
    df: pd.DataFrame,
    forecaster,
    route: str,
    destination: str,
    days_ahead: int = 30,
    is_urgent: bool = False,
    laycan_flexibility_days: int = 30,
) -> Optional[Dict[str, Any]]:
    """Return forecast, risk, volatility and the market-entry decision, or None if no forecast model exists."""
    h_eff = effective_horizon(days_ahead, laycan_flexibility_days, tuple(forecaster.HORIZONS))
    forecast = forecaster.predict(df, route, days_ahead=h_eff)
    if not forecast:
        return None

    expected_change = float(forecast['expected_change_percent'])

    r_recent = df[df['route'] == route].sort_values('date').tail(30)
    volatility = float(r_recent['freight_rate'].pct_change().std() * 100.0)

    try:
        canonical_dest = PortConstraintEngine.get_canonical_destination(destination)
        port_assess = PortConstraintEngine.get_port_operational_assessment(canonical_dest)
        port_availability = PortConstraintEngine.availability_score(port_assess)
        port_risk_val = float(100.0 - port_availability)
    except Exception:
        canonical_dest, port_assess, port_availability, port_risk_val = destination, None, None, 20.0

    risk = _risk_analyzer.analyze(
        forecast_data=forecast, volatility=volatility, demand_level=50.0, port_risk=port_risk_val
    )

    ml = get_decision_model().predict(df, route, horizon=h_eff)

    # Destination matters: deferring a fixture is costlier at congested ports (Erlang-C queue probability).
    p_queue = 0.0
    if port_assess:
        p_queue = float(port_assess.get('probability_of_waiting_percent', 0.0)) / 100.0
    delay_cost = deferral_cost_pct(h_eff, p_queue)

    market_entry = _advisor.recommend_market_entry(
        expected_change_pct=expected_change,
        risk_score=risk['overall_risk'],
        is_urgent=bool(is_urgent),
        laycan_flexibility_days=int(laycan_flexibility_days),
        horizon_days=h_eff,
        ml_decision=ml,
        deferral_cost_pct=delay_cost,
    )
    market_entry['requested_horizon_days'] = int(days_ahead)
    market_entry['effective_horizon_days'] = int(h_eff)
    if h_eff < int(days_ahead):
        market_entry['horizon_note'] = (
            f"Decision horizon shortened from {int(days_ahead)} to {h_eff} days to fit the "
            f"{int(laycan_flexibility_days)}-day laycan window."
        )

    return {
        'forecast': forecast,
        'expected_change': expected_change,
        'volatility': volatility,
        'risk': risk,
        'market_entry': market_entry,
        'ml_decision': ml,
        'effective_horizon': h_eff,
        'deferral_cost_pct': delay_cost,
        'canonical_destination': canonical_dest,
        'port_assessment': port_assess,
        'port_availability': port_availability,
        'port_risk': port_risk_val,
    }
