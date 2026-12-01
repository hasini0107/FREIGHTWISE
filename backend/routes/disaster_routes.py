"""
FREIGHTWISE - Maritime Disaster & Emergency Response Routes
"""

from flask import Blueprint, jsonify, request
from disaster_engine import DISASTER_SCENARIOS, simulate_disaster_scenario

disaster_bp = Blueprint('disaster_bp', __name__)

@disaster_bp.route('/api/disaster-scenarios', methods=['GET'])
def get_scenarios():
    """Retrieve catalog of contingency disaster and chokepoint disruption scenarios."""
    return jsonify(DISASTER_SCENARIOS)

@disaster_bp.route('/api/disaster-simulation', methods=['POST'])
def run_simulation():
    """Simulate contingency detour economics and demurrage avoidance.

    Accepts `scenario_id` (or the legacy `disaster_id` sent by the UI), plus
    origin, destination, cargo_qty, vessel_type and current_freight_rate
    (or legacy `current_rate`). Unknown scenario / vessel / port -> HTTP 400.
    """
    data = request.get_json(silent=True) or {}
    try:
        scenario_id = data.get('scenario_id') or data.get('disaster_id') or 'cyclone_bay_of_bengal'
        origin = data.get('origin', 'Australia')
        destination = data.get('destination', 'Paradip')
        cargo_qty = float(data.get('cargo_qty', 100000))
        vessel_type = data.get('vessel_type', 'Capesize')
        current_rate = float(data.get('current_freight_rate', data.get('current_rate', 85.0)))

        result = simulate_disaster_scenario(
            disaster_id=scenario_id,
            origin=origin,
            destination=destination,
            cargo_qty=cargo_qty,
            vessel_type=vessel_type,
            current_freight_rate=current_rate
        )
        return jsonify(result)
    except (ValueError, TypeError) as e:
        return jsonify({'error': 'Bad request or invalid parameters.'}), 400
    except Exception as e:  # pragma: no cover - unexpected failure is a server error, not a client one
        return jsonify({'error': f'Simulation failed: {e}'}), 500
