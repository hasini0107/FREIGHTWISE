"""
FREIGHTWISE - Shared chartering cost assumptions.

One source of truth for the commercial costs used by BOTH the live advisor (net-benefit check on a
WAIT call) and the walk-forward backtest, so what is advertised is what is tested.

All values are explicit, conservative, and overridable. They are assumptions, not market data.
"""

# Combined brokerage + address commission on a fixture (typical 1.25% + 1.25%).
COMMISSION_PCT = 2.5

# Cost of deferring a fixture, as % of the freight level per day of deferral:
# cargo-readiness / working-capital carry plus laycan-slippage exposure (~0.04%/day ~ 14% a year).
DELAY_COST_PCT_PER_DAY = 0.04

# Deferral is costlier at congested ports (less slack to absorb a berth queue after a late fixture).
# Effective daily delay cost = DELAY_COST_PCT_PER_DAY * (1 + P(vessel must queue at the port)).


def deferral_cost_pct(horizon_days: int, p_queue: float = 0.0,
                      base_pct_per_day: float = DELAY_COST_PCT_PER_DAY) -> float:
    """
    Expected cost (% of freight level) of deferring the fixture across a `horizon_days` window.
    Waiting is modelled as fixing, on average, halfway through the window: (h + 1) / 2 days of delay.
    """
    p = min(max(float(p_queue), 0.0), 1.0)
    avg_delay_days = (int(horizon_days) + 1) / 2.0
    return float(base_pct_per_day * (1.0 + p) * avg_delay_days)
