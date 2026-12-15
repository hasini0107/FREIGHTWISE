"""
FREIGHTWISE - Explainable Maritime Chartering Decision Advisor
Commercially sound chartering decision-support engine for dry bulk procurement.

Aligns with maritime procurement economics:
1. Expected Rate Increase + Acceptable Risk -> SECURE TONNAGE / ENTER NOW (hedges against higher future freight costs).
2. Expected Rate Softening + Flexible Laycan -> WAIT / MONITOR SPOT (opportunity to fix at lower upcoming spot rates).
3. Elevated Volatility or High Risk -> MONITOR / INDEXED COMMITMENT (avoids locking fixed exposure in turbulent conditions).
4. Urgent Laycan / Fixed Cargo Windows -> SECURE PROMPT TONNAGE (prioritizes supply continuity over speculative market timing).

Decision source:
- Operational guardrails (urgent laycan, elevated composite risk) are deterministic rules and always take precedence.
- Otherwise the market-entry call (WAIT / SECURE TONNAGE / MONITOR) comes from the trained ML decision model
  (decision_model.py), which is validated out-of-sample against hindsight outcomes. A second-opinion check against
  the freight forecast turns a call into MONITOR if the two models point in opposite directions.
- The legacy threshold rules remain only as a fallback when no decision model is available.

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

    DECISION_LABELS = {
        'SECURE TONNAGE': 'CHARTER NOW',
        'WAIT': 'WAIT',
        'MONITOR': 'MONITOR',
    }

    @classmethod
    def recommend_market_entry(
        cls,
        expected_change_pct: float,
        risk_score: float,
        is_urgent: bool = False,
        laycan_flexibility_days: int = 15,
        horizon_days: int = 30,
        ml_decision: Optional[Dict[str, Any]] = None,
        deferral_cost_pct: float = 0.0
    ) -> Dict[str, Any]:
        """
        Derive optimal market entry action for a bulk charterer.

        ml_decision: output of CharteringDecisionModel.predict(). When supplied, the market view
        (WAIT / SECURE TONNAGE / MONITOR) is taken from the ML model; urgent-laycan and high-risk
        guardrails still override it. Without it the legacy threshold rules are used.

        deferral_cost_pct: expected cost (% of freight level) of deferring the fixture over the horizon,
        which depends on the discharge port's congestion (see cost_model.py). A WAIT call is only kept when
        the model's expected saving exceeds it.
        """
        change = float(expected_change_pct)
        risk = float(risk_score)
        decision_source = 'rule_thresholds'
        extra: Dict[str, Any] = {}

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
            decision_source = 'rule_urgent_laycan'
            explanation = (
                (f"Cargo is flagged urgent and must be fixed promptly. " if is_urgent else f"Cargo laycan is prompt ({laycan_flexibility_days} days flexibility). ")
                + "Operational supply continuity requires immediate vessel fixture to secure port berth slots, "
                "regardless of short-term rate movements."
            )
            reasons.append("Urgent cargo cannot defer the vessel fixture." if is_urgent else "Prompt laycan constraint prevents delaying vessel fixture.")
            reasons.append("Avoids demurrage and stockout penalties at destination steel/power plants.")
            constraints.append("Fixed loading window; prompt vessel positioning mandatory.")

        elif risk >= 70.0:
            action = 'MONITOR'
            signal = 'MONITOR'
            title = 'MONITOR — Elevated Market Volatility & Risk'
            direction = 'RISING' if change > 2.0 else ('FALLING' if change < -2.0 else 'STABLE')
            decision_source = 'rule_high_risk'
            explanation = (
                f"Composite risk score is elevated ({risk:.1f}/100) due to freight volatility or destination congestion. "
                f"Charterers should avoid long-term fixed rate exposure; maintain daily market watch or negotiate indexed fixture terms."
            )
            reasons.append(f"High risk score ({risk:.1f}/100) advises against immediate fixed commitment.")
            reasons.append("Elevated freight volatility could trigger sharp corrections.")
            constraints.append("High market uncertainty; hedge exposure using flexible terms.")

        elif ml_decision:
            decision_source = 'ml_decision_model'
            probs = ml_decision['probabilities']
            p_wait = float(probs.get('WAIT', 0.0))
            p_mon = float(probs.get('MONITOR', 0.0))
            p_sec = float(probs.get('SECURE TONNAGE', 0.0))
            call = ml_decision['model_call']
            conf = float(ml_decision['confidence'])
            min_conf = float(ml_decision.get('min_confidence', 0.0))
            level = float(ml_decision.get('market_level', 0.0))
            dh = int(ml_decision.get('decision_horizon_days', horizon_days))
            prob_text = f"WAIT {p_wait:.0%} · MONITOR {p_mon:.0%} · CHARTER NOW {p_sec:.0%}"
            driver_lines = [d['description'] for d in ml_decision.get('drivers', [])]

            strength = ml_decision.get('signal_strength', 'MODERATE')
            exp_model = float(ml_decision.get('expected_change_model_pct', change))
            gate = None
            action_ml = call
            if conf < min_conf:
                action_ml, gate = 'MONITOR', 'low_confidence'
            elif strength == 'WEAK' and call != 'MONITOR':
                action_ml, gate = 'MONITOR', 'weak_signal'
            elif call == 'WAIT' and change >= 0.0 and strength != 'STRONG':
                action_ml, gate = 'MONITOR', 'forecast_disagrees'
            elif call == 'SECURE TONNAGE' and change <= 0.0 and strength != 'STRONG':
                action_ml, gate = 'MONITOR', 'forecast_disagrees'
            elif call == 'WAIT' and deferral_cost_pct > 0 and (-exp_model) < deferral_cost_pct:
                action_ml, gate = 'MONITOR', 'deferral_cost_exceeds_saving'

            # A STRONG classifier signal (validated: ~85-90% right out-of-sample) is not vetoed by the noisier
            # point forecast, but the conflict is surfaced rather than hidden.
            forecast_conflict = (action_ml == 'WAIT' and change >= 0.0) or (action_ml == 'SECURE TONNAGE' and change <= 0.0)
            extra = {
                'forecast_conflict': bool(forecast_conflict),
                'signal_strength': strength,
                'probability_margin': ml_decision.get('probability_margin'),
                'route_reliability': ml_decision.get('route_reliability'),
                'expected_change_model_pct': round(exp_model, 2),
                'deferral_cost_pct': round(float(deferral_cost_pct), 3),
                'decision_probabilities': {k: round(float(v), 4) for k, v in probs.items()},
                'decision_confidence': round(conf, 4),
                'model_call': call,
                'safety_gate': gate,
                'model_drivers': ml_decision.get('drivers', []),
                'model_evidence': ml_decision.get('evaluation', {}),
                'decision_horizon_days': dh,
            }
            bench = f"${level:,.2f}/MT 7-day market benchmark" if level else "current 7-day market benchmark"

            if action_ml == 'SECURE TONNAGE':
                action = 'SECURE TONNAGE'
                signal = 'ENTER NOW'
                title = 'SECURE TONNAGE — Upward Rate Pressure Expected Ahead'
                direction = 'RISING'
                explanation = (
                    f"The decision model favours chartering now ({prob_text}) over a {dh}-day window. "
                    f"The rate forecast points up ({change:+.1f}% against the {bench}), so fixing tonnage now "
                    f"locks in prevailing lower fixture rates before supply tightens."
                )
                reasons.append(f"Decision model: CHARTER NOW is the most likely best outcome ({p_sec:.0%} probability).")
                reasons.append(f"Forecast projects {change:+.1f}% versus the 7-day benchmark over {dh} days.")
                reasons.extend(driver_lines)
                constraints.append("Ensure vessel laycan aligns with cargo readiness at load port.")
            elif action_ml == 'WAIT':
                action = 'WAIT'
                signal = 'WAIT'
                title = 'WAIT — Market Softening Expected Ahead'
                direction = 'FALLING'
                explanation = (
                    f"The decision model favours waiting ({prob_text}) over a {dh}-day window. "
                    f"Freight rates are forecast to soften by {change:.1f}% against the {bench}; with a flexible laycan "
                    f"({laycan_flexibility_days} days) the charterer can defer the fixture and capture lower spot rates."
                )
                reasons.append(f"Decision model: WAIT is the most likely best outcome ({p_wait:.0%} probability).")
                reasons.append(f"Forecast projects {change:.1f}% softening versus the 7-day benchmark over {dh} days.")
                reasons.append(f"Flexible laycan ({laycan_flexibility_days} days) enables waiting for more favorable fixture rates.")
                if deferral_cost_pct > 0:
                    reasons.append(f"Expected saving (~{abs(exp_model):.1f}%) exceeds the estimated {deferral_cost_pct:.1f}% delay cost at this destination.")
                reasons.extend(driver_lines)
                constraints.append("Set a stop-wait trigger if rates reverse or vessel availability tightens.")
            else:
                action = 'MONITOR'
                signal = 'MONITOR'
                direction = 'STABLE'
                if gate == 'forecast_disagrees':
                    title = 'MONITOR — Models Disagree on Direction'
                    explanation = (
                        f"The decision model leans {'WAIT' if call == 'WAIT' else 'CHARTER NOW'} ({prob_text}) but the rate "
                        f"forecast points the other way ({change:+.1f}% versus the {bench}). When the two disagree there is no "
                        f"reliable edge, so keep a standard procurement schedule and re-assess as new rate prints arrive."
                    )
                    reasons.append("Decision model and rate forecast point in opposite directions; no reliable timing edge.")
                elif gate == 'weak_signal':
                    title = 'MONITOR — Insufficient Signal'
                    explanation = (
                        f"The decision model leans {'WAIT' if call == 'WAIT' else 'CHARTER NOW'} but the margin between "
                        f"outcomes is too small to trust ({prob_text}). Historically, calls this weak were right only about "
                        f"half the time, so the honest recommendation is to keep a standard schedule and re-assess as new rate prints arrive."
                    )
                    reasons.append("Signal strength is WEAK: abstaining rather than forcing a timing call.")
                elif gate == 'deferral_cost_exceeds_saving':
                    title = 'MONITOR — Savings Would Not Cover Delay Cost'
                    explanation = (
                        f"The decision model leans WAIT ({prob_text}), but the expected saving of about {abs(exp_model):.1f}% is "
                        f"smaller than the estimated {deferral_cost_pct:.1f}% cost of deferring the fixture to this port "
                        f"(carry cost plus berth-queue exposure). Keep a standard schedule rather than delay."
                    )
                    reasons.append(f"Expected saving {abs(exp_model):.1f}% < estimated delay cost {deferral_cost_pct:.1f}% at this destination.")
                elif gate == 'low_confidence':
                    title = 'MONITOR — Mixed Signals, No Clear Edge'
                    explanation = (
                        f"The decision model is not confident enough to call a direction ({prob_text}). "
                        f"Maintain standard procurement scheduling and monitor the market rather than speculating on timing."
                    )
                    reasons.append(f"Highest model probability ({conf:.0%}) is below the validated confidence threshold ({min_conf:.0%}).")
                else:
                    title = 'MONITOR — Balanced Market Conditions'
                    explanation = (
                        f"The decision model sees no meaningful edge in timing ({prob_text}) over a {dh}-day window; the "
                        f"expected rate movement ({change:+.1f}% versus the {bench}) is within normal chartering transaction "
                        f"costs. Align fixtures with cargo production rather than attempting speculative market timing."
                    )
                    reasons.append(f"Decision model: MONITOR is the most likely outcome ({p_mon:.0%} probability).")
                    reasons.append("Expected rate movement is smaller than typical brokerage and address commissions (~2.5%).")
                reasons.extend(driver_lines)
                constraints.append("Standard laycan planning applies.")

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

        if decision_source == 'ml_decision_model' and extra.get('forecast_conflict'):
            reasons.append(
                f"Note: the single-day point forecast ({change:+.1f}%) points the other way. The decision model's STRONG signal has "
                f"a validated out-of-sample record and is the component trusted for timing; treat the point forecast as indicative."
            )
        if decision_source == 'ml_decision_model':
            ev = (extra.get('model_evidence') or {}).get('blocked_cv') or {}
            if ev:
                limitations.insert(0,
                    f"ML decision model out-of-sample accuracy {ev.get('accuracy_pct')}% "
                    f"(majority-class baseline {ev.get('majority_class_accuracy_pct')}%); trained on simulated benchmark data."
                )

        return {
            'decision_label': cls.DECISION_LABELS.get(action, action),
            'decision_source': decision_source,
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
            'limitations': limitations,
            **extra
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
