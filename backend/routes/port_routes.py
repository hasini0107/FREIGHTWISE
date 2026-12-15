"""
FREIGHTWISE - Port Constraints & Maritime Corridors Routes
"""

from flask import Blueprint, jsonify, request
from port_constraint_engine import PortConstraintEngine
from sea_routes_data import get_sea_routes, ORIGIN_PORTS

port_bp = Blueprint('port_bp', __name__)

@port_bp.route('/api/origin-ports', methods=['GET'])
def get_origin_ports():
    """Retrieve canonical global dry bulk origin loading hubs."""
    return jsonify({k: v for k, v in ORIGIN_PORTS.items() if k != 'US'})

@port_bp.route('/api/destination-ports', methods=['GET'])
def get_destination_ports():
    """Retrieve East Coast India bulk discharge ports and physical limits."""
    return jsonify(PortConstraintEngine.PORT_SPECS)

@port_bp.route('/api/port-info', methods=['GET'])
def get_port_info():
    """Get detailed technical profile for a destination port."""
    port_name = request.args.get('port', 'Paradip')
    c_port = PortConstraintEngine.get_canonical_destination(port_name)
    spec = PortConstraintEngine.PORT_SPECS.get(c_port)
    if not spec:
        return jsonify({'error': f"Port '{port_name}' not found"}), 404
    return jsonify({'port': c_port, 'specifications': spec})

@port_bp.route('/api/port-availability', methods=['GET', 'POST'])
def get_port_availability():
    """
    Transparent operational berth occupancy and queue assessment.
    Replaces synthetic formula with rule-based queuing and verified engineering parameters.
    """
    req = request.get_json(silent=True) if request.method == 'POST' else {}
    req = req or {}
    port = req.get('port') or req.get('port_name') or request.args.get('port', 'Paradip')
    vessel = req.get('vessel_type') or req.get('vessel') or request.args.get('vessel_type', request.args.get('vessel', 'Panamax'))
    date = req.get('date') or request.args.get('date')

    try:
        assessment = PortConstraintEngine.get_port_operational_assessment(port, vessel)
    except ValueError as exc:
        return jsonify({'error': str(exc)}), 400
    score = PortConstraintEngine.availability_score(assessment)
    level = 'High' if score >= 60 else ('Medium' if score >= 35 else 'Low')

    return jsonify({
        'port': assessment['port'],
        'vessel_type': vessel,
        'date': date or 'Current Operations',
        'availability_score': round(score, 1),
        'availability_level': level,
        'port_risk': round(100.0 - score, 1),
        'draft_clearance_m': assessment['draft_clearance_m'],
        'estimated_waiting_days': assessment['estimated_waiting_days'],
        'berth_occupancy_percent': assessment['berth_occupancy_percent'],
        'probability_of_waiting_percent': assessment['probability_of_waiting_percent'],
        'congestion_level': assessment['congestion_level'],
        'queue_model': assessment['queue_model'],
        'berths_total': assessment['berths_total'],
        'berths_occupied': assessment['berths_occupied'],
        'is_compatible': assessment['is_compatible'],
        'rejection_reasons': assessment['rejection_reasons'],
        'restrictions': assessment['restrictions'],
        'methodology': assessment['methodology']
    })

@port_bp.route('/api/sea-routes', methods=['GET'])
def get_sea_routes_api():
    """Retrieve verified ocean corridor waypoints for Global Route Explorer."""
    origin = request.args.get('origin', 'Australia')
    dest = request.args.get('destination', 'Paradip')
    speed = float(request.args.get('speed', 12.5))
    result = get_sea_routes(origin, dest, vessel_speed_kn=speed)
    return jsonify(result)
