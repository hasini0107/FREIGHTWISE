"""
FREIGHTWISE - Maritime Freight Forecasting & Decision-Support REST API
Flask application factory with modular blueprints.
Python 3.12+ Compatible.
"""

import os
import sys
from pathlib import Path
from flask import Flask, jsonify, send_from_directory, request
from flask_cors import CORS
import logging

# Ensure backend root is on sys.path
BASE_DIR = Path(__file__).resolve().parent
if str(BASE_DIR) not in sys.path:
    sys.path.insert(0, str(BASE_DIR))

from config import get_config
from bootstrap import ensure_artifacts

# A fresh clone has no generated data/models/DB; create them before routes load.
ensure_artifacts()

from database.db import seed_db_if_empty
from routes.forecast_routes import forecast_bp, forecaster
from routes.vessel_routes import vessel_bp
from routes.port_routes import port_bp
from routes.chartering_routes import chartering_bp
from decision_service import get_decision_model
from routes.optimization_routes import optimization_bp
from routes.report_routes import report_bp
from routes.monitoring_routes import monitoring_bp
from security import init_security

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s [%(levelname)s] %(name)s: %(message)s'
)
logger = logging.getLogger('freightwise')

def create_app(config_class=None):
    """Application factory for FREIGHTWISE backend."""
    app = Flask(__name__, static_folder=str(BASE_DIR.parent / 'frontend' / 'dist'))
    
    if config_class is None:
        config_class = get_config()
    app.config.from_object(config_class)

    # Configure CORS securely
    CORS(app, resources={r"/api/*": {"origins": app.config.get('CORS_ORIGINS', '*')}})

    init_security(app)

    # Initialize and seed database
    try:
        seed_db_if_empty()
        logger.info("Relational database initialized & verified.")
    except Exception as e:
        logger.warning(f"Database initialization warning: {e}")

    # Register Blueprints
    app.register_blueprint(forecast_bp)
    app.register_blueprint(vessel_bp)
    app.register_blueprint(port_bp)
    app.register_blueprint(chartering_bp)
    app.register_blueprint(optimization_bp)
    app.register_blueprint(report_bp)
    app.register_blueprint(monitoring_bp)

    # Health Check
    @app.route('/health', methods=['GET'])
    def health():
        models_loaded = len(forecaster.models)
        return jsonify({
            'status': 'healthy',
            'version': app.config.get('DATA_VERSION', '2.0-PRO-FINAL'),
            'models_loaded': models_loaded,
            'decision_model_loaded': get_decision_model().is_loaded,
            'routes_available': forecaster.ROUTES,
            'data_source': app.config.get('DATA_SOURCE_NAME'),
            'database': 'SQLite Portable Relational DB (Active)'
        })

    # Serve Built Frontend / Static Assets (opt-in via SERVE_FRONTEND=1 for single-server deploys)
    dist_dir = Path(app.static_folder)
    serve_static = os.environ.get('SERVE_FRONTEND', '0').lower() in ('1', 'true', 'yes')

    def _api_status_payload():
        return jsonify({
            'name': 'FREIGHTWISE API Service',
            'status': 'healthy',
            'version': app.config.get('DATA_VERSION', '2.0-PRO-FINAL'),
            'models_loaded': len(forecaster.models),
            'routes_available': forecaster.ROUTES,
            'database': 'SQLite Portable Relational DB (Active)',
            'health_endpoint': '/health',
            'endpoints': {
                'health': '/health',
                'forecast': '/api/forecast',
                'model_evaluation': '/api/model-evaluation',
                'vessel_specs': '/api/vessel-specs',
                'vessel_availability': '/api/vessel-availability',
                'port_info': '/api/port-info',
                'port_availability': '/api/port-availability',
                'chartering_recommendation': '/api/chartering-recommendation',
                'optimize_shipment': '/api/optimize-shipment',
                'export_report': '/api/export-report',
                'monitoring': '/api/monitoring'
            },
            'frontend': 'Run the React UI on http://localhost:3000 (or set SERVE_FRONTEND=1 to serve frontend/dist here).'
        })

    @app.route('/', defaults={'path': ''})
    @app.route('/<path:path>')
    def serve_frontend(path):
        if serve_static:
            if path and (dist_dir / path).exists():
                return send_from_directory(dist_dir, path)
            if (dist_dir / 'index.html').exists():
                return send_from_directory(dist_dir, 'index.html')
        if not path:
            return _api_status_payload()
        return jsonify({'error': 'Not Found', 'endpoint': f'/{path}', 'health_endpoint': '/health'}), 404

    # Error Handlers
    @app.errorhandler(400)
    def bad_request(e):
        return jsonify({'error': 'Bad Request', 'message': str(e)}), 400

    @app.errorhandler(404)
    def not_found(e):
        if request.path.startswith('/api/'):
            return jsonify({'error': 'Not Found', 'endpoint': request.path}), 404
        if serve_static and (dist_dir / 'index.html').exists():
            return send_from_directory(dist_dir, 'index.html')
        return jsonify({'error': 'Not Found', 'endpoint': request.path}), 404

    @app.errorhandler(500)
    def server_error(e):
        logger.error(f"Internal server error on {request.path}: {e}")
        return jsonify({'error': 'Internal Server Error'}), 500

    return app

app = create_app()

if __name__ == '__main__':
    cfg = get_config()
    logger.info(f"Starting FREIGHTWISE server on http://{cfg.HOST}:{cfg.PORT} (Debug={cfg.DEBUG})")
    app.run(host=cfg.HOST, port=cfg.PORT, debug=cfg.DEBUG)
