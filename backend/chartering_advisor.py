"""
FREIGHTWISE - Explainable Maritime Chartering Decision Advisor
Commercially sound chartering decision-support engine for dry bulk procurement.

Aligns with maritime procurement economics:
1. Expected Rate Increase + Acceptable Risk -> SECURE TONNAGE / ENTER NOW (hedges against higher future freight costs).
2. Expected Rate Softening + Flexible Laycan -> WAIT / MONITOR SPOT (opportunity to fix at lower upcoming spot rates).
3. Elevated Volatility or High Risk -> MONITOR / INDEXED COMMITMENT (avoids locking fixed exposure in turbulent conditions).
4. Urgent Laycan / Fixed Cargo Windows -> SECURE PROMPT TONNAGE (prioritizes supply continuity over speculative market timing).

Guarantees:
- Zero internal contradiction between recommendation title, action, rate trajectory, and explanation.
- Transparent explainability with quantifiable risk factors and operational constraints.
- Explicit disclaimer that recommendations are decision-support guidelines without guaranteed financial savings.
"""

from typing import Dict, Any, Optional

class CharteringAdvisor:
    """
    Intelligent chartering advisor providing explainable market entry timing,
    contract duration optimization, and operational risk mitigation.
    """

    @classmethod
    def recommend_market_entry(
        cls,
        expected_change_pct: float,
        risk_score: float,
        is_urgent: bool = False,
        laycan_flexibility_days: int = 15,
        horizon_days: int = 30
    ) -> Dict[str, Any]:
        """
        Derive optimal market entry action for a bulk charterer.
        """
        change = float(expected_change_pct)
        risk = float(risk_score)

        reasons = []
        constraints = []
        limitations = [
            "Decision-support recommendation based on time-series forecast models and port constraints.",
            "Market conditions may be impacted by unpredicted geopolitical events, weather disruptions, or bunker price shocks.",
            "Always consult fixture reports and operational laycan requirements before executing binding charter parties."
        ]

        if is_urgent or laycan_flexibility_days <= 5:
            action = 'SECURE TONNAGE'
            signal = 'ENTER NOW'
            title = 'SECURE TONNAGE — Operational Laycan Priority'
            direction = 'URGENT_COMMITMENT'
            explanation = (
                f"Cargo laycan is prompt ({laycan_flexibility_days} days flexibility). Operational supply continuity "
                f"requires immediate vessel fixture to secure port berth slots, regardless of short-term rate movements."
            )
            reasons.append("Prompt laycan constraint prevents delaying vessel fixture.")
            reasons.append("Avoids demurrage and stockout penalties at destination steel/power plants.")
            constraints.append("Fixed loading window; prompt vessel positioning mandatory.")

        elif risk >= 70.0:
            action = 'MONITOR'
            signal = 'MONITOR'
            title = 'MONITOR — Elevated Market Volatility & Risk'
            direction = 'RISING' if change > 2.0 else ('FALLING' if change < -2.0 else 'STABLE')
            explanation = (
                f"Composite risk score is elevated ({risk:.1f}/100) due to freight volatility or destination congestion. "
                f"Charterers should avoid long-term fixed rate exposure; maintain daily market watch or negotiate indexed fixture terms."
            )
            reasons.append(f"High risk score ({risk:.1f}/100) advises against immediate fixed commitment.")
            reasons.append("Elevated freight volatility could trigger sharp corrections.")
            constraints.append("High market uncertainty; hedge exposure using flexible terms.")

        elif change >= 2.5:
            # Rates expected to rise -> Charterer enters now to lock in lower rate
            action = 'SECURE TONNAGE'
            signal = 'ENTER NOW'
            title = 'SECURE TONNAGE — Upward Rate Pressure Expected Ahead'
            direction = 'RISING'
            explanation = (
                f"Freight rates are forecast to increase by +{change:.1f}% over the next {horizon_days} days "
                f"with manageable risk ({risk:.1f}/100). Securing vessel tonnage promptly locks in prevailing lower fixture rates "
                f"and protects procurement budgets against tightening vessel supply."
            )
            reasons.append(f"Forecast projects +{change:.1f}% rate increase over {horizon_days}-day horizon.")
            reasons.append("Locking tonnage now hedges against higher future spot fixture rates.")
            reasons.append("Moderate risk level supports immediate commercial commitment.")
            constraints.append("Ensure vessel laycan aligns with cargo readiness at load port.")

        elif change <= -2.5:
            # Rates expected to soften -> Charterer waits to capture lower spot rate
            action = 'WAIT'
            signal = 'WAIT'
            title = 'WAIT — Market Softening Expected Ahead'
            direction = 'FALLING'
            explanation = (
                f"Freight rates are forecast to soften by {change:.1f}% over the next {horizon_days} days "
                f"with manageable risk ({risk:.1f}/100). Charterers with flexible laycan windows ({laycan_flexibility_days} days) "
                f"should monitor prompt tonnage to capture lower spot fixtures as surplus capacity enters the basin."
            )
            reasons.append(f"Forecast projects {change:.1f}% rate softening over {horizon_days}-day horizon.")
            reasons.append(f"Flexible laycan ({laycan_flexibility_days} days) enables waiting for more favorable fixture rates.")
            reasons.append("Surplus tonnage in loading basin is expected to exert downward pressure on spot quotes.")
            constraints.append("Set a stop-wait trigger if rates suddenly reverse or vessel availability tightens.")

        else:
            # Rates expected to remain stable within [-2.5%, +2.5%]
            action = 'MONITOR'
            signal = 'MONITOR'
            title = 'MONITOR — Balanced Market Conditions'
            direction = 'STABLE'
            explanation = (
                f"Freight rate movements are projected within a narrow operational band ({change:+.1f}%) "
                f"over the next {horizon_days} days. Charterers should maintain standard procurement schedules, "
                f"aligning fixtures with cargo production rather than attempting speculative market timing."
            )
            reasons.append(f"Projected price movement ({change:+.1f}%) is within normal operational volatility.")
            reasons.append("Neither strong upward urgency nor significant price drop is indicated.")
            constraints.append("Standard laycan planning applies.")

        return {
            'action': action,
            'signal': signal,
            'title': title,
            'direction': direction,
            'expected_change_percent': round(change, 2),
            'risk_score': round(risk, 1),
            'forecast_horizon_days': int(horizon_days),
            'explanation': explanation,
            'primary_reasons': reasons,
            'operational_constraints': constraints,
            'limitations': limitations
        }

    @classmethod
    def recommend_contract_strategy(
        cls,
        expected_change_pct: float,
        risk_level: str = 'MEDIUM',
        cargo_qty: float = 100000
    ) -> Dict[str, Any]:
        """
        Recommend charter party duration: Spot, Short-term TC, Multi-voyage COA, or Medium-term.
        """
        change = float(expected_change_pct)
        risk = str(risk_level or 'MEDIUM').upper()

        strategies = {
            'spot': {
                'name': 'Single Voyage Spot Charter',
                'duration': '1 voyage (prompt)',
                'typical_term': 'Single voyage fixture',
                'flexibility': 'High',
                'rate_exposure': 'Full spot market exposure',
                'suitable_for': 'Softening rates, one-off surplus parcels, testing new trade routes'
            },
            'short_term': {
                'name': 'Short-Term Time Charter',
                'duration': '1 to 3 months',
                'typical_term': '30-90 days period',
                'flexibility': 'Moderate',
                'rate_exposure': 'Fixed period hire rate',
                'suitable_for': 'Firming rates with moderate cargo visibility'
            },
            'multi_voyage': {
                'name': 'Contract of Affreightment (COA) / Multi-Voyage',
                'duration': '3 to 6 months',
                'typical_term': '3-6 consecutive voyages',
                'flexibility': 'High operational certainty',
                'rate_exposure': 'Fixed or collar-indexed rate structure',
                'suitable_for': 'Large cargo volumes (>80,000 MT) requiring scheduled parcel liftoffs'
            },
            'medium_term': {
                'name': 'Medium-Term Period Charter',
                'duration': '6 to 12 months',
                'typical_term': '6-12 months period',
                'flexibility': 'Low operational flexibility',
                'rate_exposure': 'Fixed budget predictability',
                'suitable_for': 'Long-term baseline plant consumption with low market volatility'
            }
        }

        # Select best strategy based on market outlook and cargo volume
        if cargo_qty > 150000:
            recommended_key = 'multi_voyage'
            reason = (
                f"Large shipment volume ({cargo_qty:,.0f} MT) exceeds standard single-vessel parcel sizes. "
                f"A Multi-Voyage Contract of Affreightment (COA) guarantees vessel nomination slots across multiple consecutive liftoffs."
            )
        elif change >= 5.0:
            recommended_key = 'short_term'
            reason = (
                f"Freight rates are forecast to rise (+{change:.1f}%). Fixing a 1-3 month Short-Term Time Charter "
                f"locks in current lower market hire rates before the market strengthens."
            )
        elif change <= -4.0:
            recommended_key = 'spot'
            reason = (
                f"Freight rates are forecast to soften ({change:.1f}%). Booking on the Spot Market allows charterers "
                f"to capture cheaper prompt fixtures and avoid being locked into overpriced period commitments."
            )
        elif risk in ['HIGH', 'CRITICAL']:
            recommended_key = 'spot'
            reason = (
                f"Market risk is {risk}. Spot chartering limits commitment duration and prevents long-term counterparty exposure."
            )
        else:
            recommended_key = 'multi_voyage'
            reason = (
                f"Market conditions are stable with {risk} risk. A multi-voyage or short-term arrangement "
                f"provides reliable scheduling and rate protection."
            )

        return {
            'recommended_strategy': recommended_key,
            'strategy_name': strategies[recommended_key]['name'],
            'reason': reason,
            'strategies': strategies
        }

    @classmethod
    def recommend_idle_scenario(
        cls,
        expected_change_pct: float,
        port_congestion_risk: float = 20.0
    ) -> Dict[str, Any]:
        """
        Strategies to minimize demurrage and idle vessel time.
        """
        if port_congestion_risk > 60.0:
            return {
                'strategy': 'Deepwater Lightering or Divert to Alternative Berth',
                'action': 'DIVERT / STS LIGHTER',
                'explanation': (
                    "Destination port indicates significant berth occupancy and queuing delays. "
                    "Recommendation: Coordinate STS lightering at Sagar-Sandheads or divert to Gangavaram deepwater berths "
                    "to prevent demurrage accumulation ($25,000+/day)."
                )
            }
        elif expected_change_pct > 5.0:
            return {
                'strategy': 'Economic Slow-Steaming & Prompt Consecutive Fix',
                'action': 'SLOW STEAMING',
                'explanation': (
                    "Freight rates are firming. Recommendation: Adopt economic speed (11.5 knots) to minimize bunker burn "
                    "while timing arrival to meet firming spot fixture windows at destination."
                )
            }
        elif expected_change_pct < -5.0:
            return {
                'strategy': 'Direct Repositioning to High-Demand Export Basin',
                'action': 'REPOSITION BALLAST',
                'explanation': (
                    "Regional freight rates are weakening with excess prompt tonnage. "
                    "Recommendation: Promptly reposition ballast leg toward high-demand export hubs (e.g. Newcastle, Australia or Richards Bay) "
                    "rather than idling at discharge anchorage."
                )
            }
        else:
            return {
                'strategy': 'Back-to-Back Consecutive Fixtures',
                'action': 'CONSECUTIVE FIXTURE',
                'explanation': (
                    "Market conditions are balanced. Recommendation: Secure back-to-back voyage charters "
                    "to eliminate turnaround idle time between discharge and next loading laycan."
                )
            }

    # Backward compatibility
    def recommend_action(self, expected_change, risk_score):
        rec = self.recommend_market_entry(expected_change, risk_score)
        return rec['action']


class RiskAnalyzer:
    """
    Transparent composite maritime risk analyzer.
    """
    RISK_LEVELS = {
        'LOW': (0, 30),
        'MEDIUM': (31, 60),
        'HIGH': (61, 80),
        'CRITICAL': (81, 100)
    }

    def analyze(
        self,
        forecast_data: Dict[str, Any],
        volatility: float,
        demand_level: float = 50.0,
        port_risk: Optional[float] = None
    ) -> Dict[str, Any]:
        current_rate = float(forecast_data.get('current_rate', forecast_data.get('prediction', 100.0)))
        pred_rate = float(forecast_data.get('prediction', current_rate))
        
        uncertainty = forecast_data.get('uncertainty', {})
        lower = float(uncertainty.get('lower_bound', forecast_data.get('lower_bound', pred_rate * 0.85)))
        upper = float(uncertainty.get('upper_bound', forecast_data.get('upper_bound', pred_rate * 1.15)))

        forecast_spread = max(1.0, upper - lower)
        forecast_risk = min(100.0, (forecast_spread / max(current_rate, 10.0)) * 100.0 * 0.45)
        
        volatility_risk = min(100.0, float(volatility) * 0.70)
        demand_risk = min(100.0, abs(float(demand_level) - 50.0) * 0.85)
        p_risk = float(20.0 if port_risk is None else port_risk)

        overall_risk = round(min(100.0, max(5.0, (forecast_risk * 0.35 + volatility_risk * 0.30 + p_risk * 0.25 + demand_risk * 0.10))), 1)

        level = 'LOW'
        for lvl, (low, high) in self.RISK_LEVELS.items():
            if low <= overall_risk <= high:
                level = lvl
                break

        return {
            'forecast_risk': round(forecast_risk, 1),
            'volatility_risk': round(volatility_risk, 1),
            'port_risk': round(p_risk, 1),
            'demand_risk': round(demand_risk, 1),
            'overall_risk': overall_risk,
            'level': level,
            'methodology': 'Weighted Composite Maritime Risk Index (Forecast Uncertainty, Historical Volatility, Port Congestion, Demand Variance)'
        }
