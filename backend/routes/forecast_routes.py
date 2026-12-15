"""
FREIGHTWISE - Freight Forecasting & Market Analysis Routes
"""

import data_source
from flask import Blueprint, jsonify, request
import pandas as pd
from pathlib import Path
from ml_engine import FreightForecaster
from database.db import log_forecast_audit

forecast_bp = Blueprint('forecast_bp', __name__)

DATA_PATH = Path(__file__).resolve().parent.parent / 'data' / 'freight_data.csv'
MODEL_DIR = Path(__file__).resolve().parent.parent / 'models'

# Global forecaster instance
forecaster = FreightForecaster(model_dir=MODEL_DIR)
forecaster.load_all()

def load_data():
    if DATA_PATH.exists():
        return pd.read_csv(DATA_PATH)
    return pd.DataFrame()

DESTINATION_MARKET_FACTORS = {
    'Paradip': 1.00,
    'Visakhapatnam': 1.04,
    'Gangavaram': 1.06,
    'Gopalpur': 0.97,
    'Dhamra': 1.02,
    'Sagar-Sandheads': 1.08,
    'Haldia': 0.95,
}

@forecast_bp.route('/api/forecast', methods=['POST'])
def get_forecast():
    """Generate horizon-aware freight rate forecast."""
    try:
        req = request.get_json(silent=True) or {}
        route = req.get('route', 'C18')

        raw_days = req.get('days_ahead', 30)
        try:
            days_ahead = int(raw_days)
        except (TypeError, ValueError):
            return jsonify({'error': f"'days_ahead' must be an integer, got: {repr(raw_days)}"}), 400

        if route not in forecaster.ROUTES:
            return jsonify({'error': f"Invalid route: {route}. Supported: {forecaster.ROUTES}"}), 400

        data = load_data()
        if data.empty:
            return jsonify({'error': 'Freight dataset not available'}), 500

        result = forecaster.predict(data, route, days_ahead=days_ahead)
        if not result:
            return jsonify({'error': f"Model prediction failed for route {route}"}), 500

        # Log forecast in database audit
        try:
            log_forecast_audit(
                route=route,
                as_of_date=result['as_of_date'],
                horizon_days=days_ahead,
                current_rate=result['current_rate'],
                pred=result['prediction'],
                lower=result['uncertainty']['lower_bound'],
                upper=result['uncertainty']['upper_bound']
            )
        except Exception:
            pass

        # Backwards compatible top-level fields for existing frontend
        result['confidence'] = result['uncertainty']['empirical_coverage_pct']
        result['lower_bound'] = result['uncertainty']['lower_bound']
        result['upper_bound'] = result['uncertainty']['upper_bound']
        result['individual_predictions'] = result['model_ensemble']

        return jsonify(result)
    except Exception:
        return jsonify({'error': 'Forecast request failed. Check route and parameters.'}), 500

@forecast_bp.route('/api/model-evaluation', methods=['GET'])
def get_model_evaluation():
    """Retrieve single-holdout evaluation metrics and naive baseline comparisons across horizons.
    
    Note: This uses a single chronological train/test split with a purge gap, NOT walk-forward
    cross-validation. The docstring previously said walk-forward; that was incorrect.
    A trend+seasonality calendar baseline is included for honest comparison.
    """
    try:
        route = request.args.get('route')
        horizon = request.args.get('horizon')
        
        if route:
            if route not in forecaster.ROUTES:
                return jsonify({'error': f"Invalid route: {route}"}), 400
            eval_data = forecaster.evaluation_results.get(route, {})
            
            if horizon:
                try:
                    h_int = int(horizon)
                    by_h = eval_data.get('by_horizon', {})
                    if h_int in by_h:
                        return jsonify({
                            'route': route,
                            'horizon_days': h_int,
                            'evaluation': by_h[h_int],
                            'methodology': 'Chronological Train/Test Split with Purge Gap & Naive Baseline Comparison'
                        })
                except ValueError:
                    pass
                    
            return jsonify({
                'route': route,
                'evaluation': eval_data,
                'supported_horizons': forecaster.HORIZONS,
                'methodology': 'Dedicated Multi-Horizon Models (7d, 15d, 30d) with Chronological Purge Gaps vs Naive Persistence Baseline'
            })

        return jsonify({
            'routes': forecaster.evaluation_results,
            'supported_horizons': forecaster.HORIZONS,
            'ensemble_weights': forecaster.ENSEMBLE_WEIGHTS,
            'feature_count': len(forecaster.FEATURE_COLS),
            'methodology': 'Dedicated Multi-Horizon Models (7d, 15d, 30d) with Chronological Purge Gaps vs Naive Persistence Baseline',
            'data_source': data_source.provenance()
        })
    except Exception as e:
        return jsonify({'error': 'Model evaluation unavailable.'}), 500

@forecast_bp.route('/api/market-analysis', methods=['GET'])
def get_market_analysis():
    """Summary overview across all 6 shipping routes."""
    try:
        data = load_data()
        if data.empty:
            return jsonify({'error': 'Dataset not available'}), 500

        summary = {}
        for r in forecaster.ROUTES:
            r_data = data[data['route'] == r].sort_values('date')
            if not r_data.empty:
                rates = r_data['freight_rate'].values
                cur = float(rates[-1])
                prev = float(rates[-8] if len(rates) >= 8 else rates[0])
                delta_pct = ((cur - prev) / prev) * 100.0
                volatility = float(r_data['freight_rate'].pct_change().tail(30).std() * 100.0)

                summary[r] = {
                    'current_rate': round(cur, 2),
                    'previous_rate_7d': round(prev, 2),
                    'change_7d_pct': round(delta_pct, 2),
                    'volatility_30d': round(volatility, 2),
                    'origin': forecaster.ROUTE_INFO[r]['origin'],
                    'vessel_class': forecaster.ROUTE_INFO[r]['vessel'],
                    'trend': 'UP' if delta_pct > 1.0 else ('DOWN' if delta_pct < -1.0 else 'FLAT')
                }

        return jsonify({
            'routes': summary,
            'latest_date': str(data['date'].max()),
            'data_provenance': data_source.provenance()
        })
    except Exception:
        return jsonify({'error': 'Market analysis unavailable.'}), 500

@forecast_bp.route('/api/historical-rates', methods=['GET'])
def get_historical_rates():
    """Retrieve historical daily freight rates for a route."""
    try:
        route = request.args.get('route', 'C18')
        raw_days = request.args.get('days', 90)
        try:
            days = int(raw_days)
        except (TypeError, ValueError):
            return jsonify({'error': "'days' must be an integer"}), 400

        data = load_data()
        if data.empty:
            return jsonify({'error': 'Dataset not available'}), 500

        r_data = data[data['route'] == route].sort_values('date').tail(days)
        
        series = []
        for _, row in r_data.iterrows():
            series.append({
                'date': str(row['date']),
                'rate': round(float(row['freight_rate']), 2),
                'bunker': round(float(row['bunker_price']), 2),
                'bdi': round(float(row['bdi_index']), 2),
                'commodity': round(float(row['commodity_price']), 2)
            })

        return jsonify({
            'route': route,
            'count': len(series),
            'series': series,
            'data_provenance': data_source.provenance()
        })
    except Exception:
        return jsonify({'error': 'Historical rates unavailable.'}), 500

@forecast_bp.route('/api/market-series', methods=['GET'])
def get_market_series():
    """Generate multi-route comparative series for the Market Board."""
    try:
        data = load_data()
        if data.empty:
            return jsonify({'series': []})

        route = request.args.get('route', 'C18')
        dest = request.args.get('destination', 'Paradip')
        factor = DESTINATION_MARKET_FACTORS.get(dest, 1.0)

        r_data = data[data['route'] == route].sort_values('date').tail(60)
        series = []
        for _, row in r_data.iterrows():
            base = float(row['freight_rate'])
            series.append({
                'date': str(row['date']),
                'benchmark_rate': round(base, 2),
                'destination_adjusted_rate': round(base * factor, 2),
                'bdi': round(float(row['bdi_index']), 2),
                'bunker': round(float(row['bunker_price']), 2)
            })

        return jsonify({
            'route': route,
            'destination': dest,
            'destination_factor': factor,
            'series': series
        })
    except Exception:
        return jsonify({'error': 'Market series unavailable.'}), 500

@forecast_bp.route('/api/historical-rates-all', methods=['GET'])
def get_historical_rates_all():
    """Matrix of rates for all routes across the last N days."""
    try:
        raw_days = request.args.get('days', 30)
        try:
            days = int(raw_days)
        except (TypeError, ValueError):
            return jsonify({'error': "'days' must be an integer"}), 400
        data = load_data()
        if data.empty:
            return jsonify({'dates': [], 'routes': {}})

        routes_dict = {}
        dates_list = []
        for r in forecaster.ROUTES:
            r_data = data[data['route'] == r].sort_values('date').tail(days)
            routes_dict[r] = [round(float(v), 2) for v in r_data['freight_rate']]
            if not dates_list:
                dates_list = [str(d) for d in r_data['date']]

        return jsonify({
            'dates': dates_list,
            'routes': routes_dict
        })
    except Exception:
        return jsonify({'error': 'Historical rates unavailable.'}), 500
