"""
FREIGHTWISE - Bulk Shipment Optimization Routes
"""

from flask import Blueprint, jsonify, request
from optimization_engine import FreightOptimizer
from database.db import get_connection

optimization_bp = Blueprint('optimization_bp', __name__)

@optimization_bp.route('/api/optimize-shipment', methods=['POST'])
def optimize_shipment():
    """
    Run multi-criteria vessel and port selection optimization.
    Evaluates physical constraints, transit duration, bunker economics, and landed unit cost.
    """
    try:
        data = request.get_json(silent=True) or {}
        origin = data.get('origin', 'Australia')
        destination = data.get('destination', 'Paradip')
        cargo_qty = float(data.get('cargo_qty', 100000))
        cargo_type = data.get('cargo_type', 'Coking Coal')
        priority = data.get('priority', 'BALANCED')
        allow_alt_ports = bool(data.get('allow_alternative_ports', True))
        benchmark_rate = float(data.get('benchmark_rate', 24.50))
        bunker_price = float(data.get('bunker_price', 620.0))

        if cargo_qty <= 0:
            return jsonify({'error': 'cargo_qty must be greater than zero.'}), 400

        result = FreightOptimizer.optimize_shipment(
            origin=origin,
            destination=destination,
            cargo_qty=cargo_qty,
            cargo_type=cargo_type,
            priority=priority,
            benchmark_freight_rate=benchmark_rate,
            bunker_price_usd=bunker_price,
            allow_alternative_ports=allow_alt_ports
        )

        # Log run in database
        try:
            conn = get_connection()
            plan = result.get('optimal_plan')
            if plan:
                conn.execute("""
                    INSERT INTO optimization_runs (origin_country, target_destination, cargo_quantity_mt, cargo_type, priority, recommended_vessel, discharge_port, voyages_required, cost_per_tonne_usd, total_landed_cost_usd)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """, (
                    origin, destination, cargo_qty, cargo_type, priority,
                    plan['recommended_vessel'], plan['discharge_port'], plan['voyages_required'],
                    plan['cost_per_tonne_usd'], plan['total_landed_cost_usd']
                ))
                conn.commit()
            conn.close()
        except Exception:
            pass

        return jsonify(result)
    except Exception as e:
        return jsonify({'error': 'Bad request or invalid parameters.'}), 400
