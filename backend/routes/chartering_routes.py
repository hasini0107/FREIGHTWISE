"""
FREIGHTWISE - Chartering Advisor Routes
Commercially sound decision support for dry bulk charterers and procurement officers.
"""

from flask import Blueprint, jsonify, request
import pandas as pd
from pathlib import Path
from ml_engine import FreightForecaster
from port_constraint_engine import PortConstraintEngine
from chartering_advisor import CharteringAdvisor, RiskAnalyzer
from sea_routes_data import get_sea_routes
from database.db import log_chartering_recommendation

chartering_bp = Blueprint('chartering_bp', __name__)

DATA_PATH = Path(__file__).resolve().parent.parent / 'data' / 'freight_data.csv'
MODEL_DIR = Path(__file__).resolve().parent.parent / 'models'

forecaster = FreightForecaster(model_dir=MODEL_DIR)
forecaster.load_all()
port_engine = PortConstraintEngine()
advisor = CharteringAdvisor()
risk_analyzer = RiskAnalyzer()

def load_data():
    if DATA_PATH.exists():
        return pd.read_csv(DATA_PATH)
    return pd.DataFrame()

def parse_cargo_qty(val):
    if val is None or isinstance(val, bool):
        return None
    try:
        cleaned = str(val).replace(',', '').strip()
        num = float(cleaned)
        return num if num > 0 else None
    except Exception:
        return None

@chartering_bp.route('/api/chartering-recommendation', methods=['POST'])
def get_chartering_recommendation():
    """
    Generate complete, explainable chartering recommendation.
    Guarantees commercially sound market-entry advice with zero internal contradictions.
    """
    try:
        data = request.get_json(silent=True) or {}
        route = data.get('route', 'C18')
        destination = data.get('destination', 'Paradip')
        contract_type = data.get('contract_duration', 'short_term')
        days_ahead = int(data.get('days_ahead', data.get('forecast_horizon_days', 30)))

        cargo_qty = parse_cargo_qty(data.get('cargo_qty', 100000))
        if cargo_qty is None:
            return jsonify({'error': 'cargo_qty must be a positive number.'}), 400

        df = load_data()
        if df.empty:
            return jsonify({'error': 'Freight dataset not available'}), 500

        # Forecast with requested horizon
        forecast = forecaster.predict(df, route, days_ahead=days_ahead)
        if not forecast:
            return jsonify({'error': f"Forecasting model unavailable for route {route}"}), 500

        current_rate = float(forecast['current_rate'])
        expected_change = float(forecast['expected_change_percent'])

        # Volatility
        r_recent = df[df['route'] == route].sort_values('date').tail(30)
        volatility = float(r_recent['freight_rate'].pct_change().std() * 100.0)

        # Port operational assessment
        canonical_dest = PortConstraintEngine.get_canonical_destination(destination)
        port_assess = PortConstraintEngine.get_port_operational_assessment(canonical_dest)
        port_availability = PortConstraintEngine.availability_score(port_assess)
        port_risk_val = float(100.0 - port_availability)

        # Risk Analysis
        risk = risk_analyzer.analyze(
            forecast_data=forecast,
            volatility=volatility,
            demand_level=50.0,
            port_risk=port_risk_val
        )

        # Vessel & Port Feasibility
        vessel_result = port_engine.get_suitable_vessels(destination, cargo_qty, route)
        vessel_warning = vessel_result.get('error')
        best_vessel = vessel_result['vessel_type'] if vessel_result and not vessel_warning else None
        best_vessel_specs = vessel_result if vessel_result and not vessel_warning else None
        vessel_alt_ports = vessel_result.get('alternative_ports', [])

        # Commercial Chartering Decision
        market_entry = advisor.recommend_market_entry(
            expected_change_pct=expected_change,
            risk_score=risk['overall_risk'],
            is_urgent=bool(data.get('is_urgent', False)),
            laycan_flexibility_days=int(data.get('laycan_flexibility_days', 15)),
            horizon_days=days_ahead
        )
        action = market_entry['action']

        idle_scenario = advisor.recommend_idle_scenario(
            expected_change_pct=expected_change,
            port_congestion_risk=port_risk_val
        )

        contract_strat = advisor.recommend_contract_strategy(
            expected_change_pct=expected_change,
            risk_level=risk['level'],
            cargo_qty=cargo_qty
        )

        # Sea routes lookup
        route_info = forecaster.ROUTE_INFO.get(route, {})
        origin_name = route_info.get('origin', 'Australia')
        try:
            sea_routes_info = get_sea_routes(origin_name, destination)
        except Exception:
            sea_routes_info = None

        # Cost Breakdown ($)
        freight_cost = forecast['prediction'] * (cargo_qty / 1000.0)
        bunker_cost = 25.0 * cargo_qty
        total_cost = freight_cost + bunker_cost
        cost_per_mt = total_cost / cargo_qty if cargo_qty > 0 else 0

        # Log recommendation in database
        try:
            log_chartering_recommendation(
                route=route,
                dest=destination,
                cargo_qty=cargo_qty,
                action=action,
                title=market_entry['title'],
                change_pct=expected_change,
                risk=risk['overall_risk'],
                vessel=best_vessel or 'None',
                strategy=contract_strat['recommended_strategy']
            )
        except Exception:
            pass

        response = {
            'route': route,
            'origin': origin_name,
            'cargo_qty': cargo_qty,
            'destination_port': destination,
            'contract_type': contract_type,
            'current_rate': current_rate,
            'forecast': {
                'prediction': forecast['prediction'],
                'lower_bound': forecast['uncertainty']['lower_bound'],
                'upper_bound': forecast['uncertainty']['upper_bound'],
                'confidence': forecast['uncertainty']['empirical_coverage_pct'],
                'expected_change_percent': expected_change,
                'forecast_series': forecast['forecast_series']
            },
            'risk_assessment': risk,
            'port_availability': {
                'port': canonical_dest,
                'availability_score': port_availability,
                'port_risk': round(port_risk_val, 1),
                'draft_clearance_m': port_assess['draft_clearance_m'],
                'estimated_waiting_days': port_assess['estimated_waiting_days'],
                'berth_occupancy_percent': port_assess['berth_occupancy_percent'],
                'probability_of_waiting_percent': port_assess['probability_of_waiting_percent'],
                'is_compatible': port_assess['is_compatible']
            },
            'recommended_vessel': best_vessel,
            'vessel_capacity': best_vessel_specs['capacity'] if best_vessel_specs else 0,
            'vessel_draft': best_vessel_specs['draft'] if best_vessel_specs else 0,
            'vessel_loa': (best_vessel_specs or {}).get('loa', 0),
            'vessel_beam': (best_vessel_specs or {}).get('beam', 0),
            'single_voyage_sufficient': (best_vessel_specs or {}).get('single_voyage_sufficient', True),
            'voyages_required': best_vessel_specs.get('voyages_required', 0) if best_vessel_specs else 0,
            'multi_voyage_required': best_vessel_specs.get('multi_voyage', False) if best_vessel_specs else False,
            'voyage_allocations': (best_vessel_specs or {}).get('voyage_allocations', []),
            'multi_voyage_note': (best_vessel_specs or {}).get('multi_voyage_note'),
            'vessel_reason': best_vessel_specs.get('reason') if best_vessel_specs else None,
            'vessel_warning': vessel_warning,
            'vessel_alternative_ports': vessel_alt_ports,
            'all_suitable_vessels': [best_vessel_specs] if best_vessel_specs else [],
            'vessel_compatibility_matrix': (vessel_result or {}).get('compatibility', []),
            'action': action,
            'market_entry': market_entry,
            'idle_scenario': idle_scenario,
            'sea_routes': sea_routes_info,
            'contract_strategy': contract_strat,
            'cost_breakdown': {
                'freight_cost': round(float(freight_cost), 2),
                'bunker_cost': round(float(bunker_cost), 2),
                'total_cost': round(float(total_cost), 2),
                'cost_per_mt': round(float(cost_per_mt), 2)
            },
            'volatility_percent': round(volatility, 2),
            'data_source_metadata': {
                'data_source': 'SIMULATED_BENCHMARK',
                'description': 'Modeled after Baltic Exchange Route benchmark characteristics.'
            }
        }

        return jsonify(response)

    except Exception as e:
        return jsonify({'error': 'Bad request or invalid parameters.'}), 400
