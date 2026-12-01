"""
FREIGHTWISE - Vessel Registry & Fleet Feasibility Routes
"""

from flask import Blueprint, jsonify, request
from port_constraint_engine import PortConstraintEngine
from vessel_registry import search_and_evaluate_fleet

vessel_bp = Blueprint('vessel_bp', __name__)
engine = PortConstraintEngine()

@vessel_bp.route('/api/vessel-specs', methods=['GET'])
def get_vessel_specs():
    """Retrieve technical specifications for standard bulk vessel classes."""
    try:
        vessel_class = request.args.get('vessel')
        if vessel_class:
            spec = PortConstraintEngine.VESSEL_SPECS.get(vessel_class)
            if not spec:
                return jsonify({'error': f"Unknown vessel class: {vessel_class}"}), 404
            return jsonify({'vessel': vessel_class, 'specs': spec})

        return jsonify({'vessel_classes': PortConstraintEngine.VESSEL_SPECS})
    except Exception as e:
        return jsonify({'error': 'Internal server error.'}), 500

@vessel_bp.route('/api/vessel-availability', methods=['GET'])
def get_vessel_availability():
    """
    Search prototype fleet registry with port physical constraint validation.
    Labeled transparently as demonstration registry data.
    """
    try:
        dest_port = request.args.get('destination_port', request.args.get('destination', 'Paradip'))
        vessel_type = request.args.get('vessel_type')
        date_from = request.args.get('date_from', request.args.get('date', '2026-09-15'))
        date_to = request.args.get('date_to')
        date_str = date_from
        vessel_query = request.args.get('query') or request.args.get('vessel_query')
        cargo_qty = float(request.args.get('cargo_qty', 0)) if request.args.get('cargo_qty') else None

        fleet_result = search_and_evaluate_fleet(
            target_date_str=date_str,
            vessel_query=vessel_query,
            vessel_type=vessel_type,
            destination=dest_port,
            cargo_qty=cargo_qty
        )

        return jsonify({
            'destination_port': dest_port,
            'filters': {'vessel_type': vessel_type, 'date_from': date_from, 'date_to': date_to},
            'summary': fleet_result.get('summary', {}),
            'vessels': fleet_result.get('vessels', []),
            'data_provenance': 'PROTOTYPE_DEMO_FLEET',
            'disclaimer': 'Fleet specifications reflect real-world naval architecture standards; positions are representative demonstration schedules.'
        })
    except Exception as e:
        return jsonify({'error': 'Internal server error.'}), 500

@vessel_bp.route('/api/vessel-recommendation', methods=['POST'])
def recommend_vessel():
    """Recommend vessel class based on cargo volume and destination port constraints."""
    try:
        req = request.get_json(silent=True) or {}
        dest = req.get('destination', 'Paradip')
        cargo_qty = req.get('cargo_qty', 100000)
        route = req.get('route', 'C18')

        result = engine.get_suitable_vessels(destination=dest, cargo_qty=cargo_qty, route=route)
        return jsonify(result)
    except Exception as e:
        return jsonify({'error': 'Internal server error.'}), 500
