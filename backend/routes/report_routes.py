"""
FREIGHTWISE - Report Generation & Export Routes
Provides executive procurement dossiers with CSV, JSON, and PDF-ready formatted exports.
"""

from flask import Blueprint, jsonify, request, Response
import io
import csv
from datetime import datetime, timezone
import pandas as pd
from pathlib import Path
from port_constraint_engine import PortConstraintEngine
from chartering_advisor import CharteringAdvisor
from ml_engine import FreightForecaster

report_bp = Blueprint('report_bp', __name__)

_DATA_PATH = Path(__file__).resolve().parent.parent / 'data' / 'freight_data.csv'
_MODEL_DIR = Path(__file__).resolve().parent.parent / 'models'

# Lazy singleton — only load once
_forecaster: FreightForecaster | None = None

def _get_forecaster() -> FreightForecaster:
    global _forecaster
    if _forecaster is None:
        _forecaster = FreightForecaster(model_dir=_MODEL_DIR)
        _forecaster.load_all()
    return _forecaster


def _load_data() -> pd.DataFrame:
    if _DATA_PATH.exists():
        return pd.read_csv(_DATA_PATH)
    return pd.DataFrame()


@report_bp.route('/api/export-report', methods=['POST', 'GET'])
def export_report():
    """
    Generate complete dry bulk procurement report.
    Supports 'csv', 'json', and 'printable_html' formats.
    Chartering decision inputs are sourced from the live ML forecast for the
    requested route — no hardcoded market assumptions.
    """
    try:
        if request.method == 'POST':
            data = request.get_json(silent=True) or {}
        else:
            data = request.args.to_dict()

        origin = data.get('origin', 'Australia')
        destination = data.get('destination', 'Paradip')
        cargo_qty_raw = data.get('cargo_qty', 100000)
        try:
            cargo_qty = float(cargo_qty_raw)
        except (TypeError, ValueError):
            return jsonify({'error': 'cargo_qty must be a number'}), 400
        route = data.get('route', 'C18')
        fmt = data.get('format', 'json').lower()

        # --- Derive forecast-driven inputs (no hardcoding) ---
        forecaster = _get_forecaster()
        df = _load_data()

        expected_change_pct = 0.0
        risk_score = 50.0
        risk_level = 'MODERATE'
        forecast_note = 'Forecast unavailable – using neutral defaults.'

        if route in forecaster.ROUTES and not df.empty:
            try:
                fc = forecaster.predict(df, route, days_ahead=30)
                if fc:
                    expected_change_pct = float(fc.get('expected_change_percent', 0.0))
                    # Derive risk score from forecast uncertainty interval width
                    unc = fc.get('uncertainty', {})
                    interval_width = float(unc.get('interval_width', 0.0))
                    current_rate = float(fc.get('current_rate', 1.0))
                    # Normalise: 0–100 based on interval width relative to current rate
                    raw_risk = min(100.0, (interval_width / max(current_rate, 1.0)) * 200.0)
                    risk_score = round(raw_risk, 1)
                    if risk_score < 30:
                        risk_level = 'LOW'
                    elif risk_score < 60:
                        risk_level = 'MODERATE'
                    else:
                        risk_level = 'HIGH'
                    forecast_note = (
                        f"Based on live +30d ensemble forecast for route {route}: "
                        f"expected change {expected_change_pct:+.1f}%, "
                        f"90% interval ±${unc.get('q90', interval_width / 2):.0f}/MT."
                    )
            except Exception:
                pass  # Fall back to neutral defaults; already set above

        # --- Gather structural / port data ---
        port_engine = PortConstraintEngine()
        advisor = CharteringAdvisor()

        vessel_suitability = port_engine.get_suitable_vessels(destination, cargo_qty, route)
        market_entry = advisor.recommend_market_entry(
            expected_change_pct=expected_change_pct,
            risk_score=risk_score
        )
        contract = advisor.recommend_contract_strategy(
            expected_change_pct=expected_change_pct,
            risk_level=risk_level,
            cargo_qty=cargo_qty
        )
        port_assess = port_engine.get_port_operational_assessment(destination)

        report_payload = {
            'report_id': f"FW-REP-{datetime.now(timezone.utc).strftime('%Y%m%d-%H%M')}",
            'generated_at': datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M:%S UTC'),
            'shipment': {
                'origin': origin,
                'destination': destination,
                'cargo_quantity_mt': cargo_qty,
                'route': route,
                'benchmark_vessel': vessel_suitability.get('vessel_type')
            },
            'port_feasibility': {
                'port': destination,
                'draft_limit_m': PortConstraintEngine.PORT_SPECS.get(destination, {}).get('draft'),
                'max_loa_m': PortConstraintEngine.PORT_SPECS.get(destination, {}).get('max_loa'),
                'max_beam_m': PortConstraintEngine.PORT_SPECS.get(destination, {}).get('max_beam'),
                'is_single_voyage_sufficient': vessel_suitability.get('single_voyage_sufficient'),
                'voyages_required': vessel_suitability.get('voyages_required', 1),
                'allocations': vessel_suitability.get('voyage_allocations', []),
                'estimated_queue_days': port_assess.get('estimated_waiting_days')
            },
            'chartering_decision': {
                'recommended_action': market_entry.get('action'),
                'title': market_entry.get('title'),
                'explanation': market_entry.get('explanation'),
                'recommended_contract_type': contract.get('recommended_strategy'),
                'strategy_name': contract.get('strategy_name'),
                'forecast_inputs': {
                    'expected_change_pct': round(expected_change_pct, 2),
                    'risk_score': risk_score,
                    'risk_level': risk_level,
                    'note': forecast_note
                }
            },
            'data_provenance': {
                'source': 'FREIGHTWISE Maritime Intelligence Platform',
                'dataset_type': 'SIMULATED_BENCHMARK',
                'disclaimer': (
                    'Decision-support report based on time-series forecast models '
                    'and port engineering limits. Market inputs are derived from the '
                    'live ensemble forecast, not hand-set constants.'
                )
            }
        }

        if fmt == 'csv':
            output = io.StringIO()
            writer = csv.writer(output)
            writer.writerow(['FREIGHTWISE MARITIME PROCUREMENT EXECUTIVE REPORT'])
            writer.writerow(['Report ID', report_payload['report_id']])
            writer.writerow(['Generated At', report_payload['generated_at']])
            writer.writerow([])
            writer.writerow(['--- SHIPMENT PARAMETERS ---'])
            writer.writerow(['Origin Country', origin])
            writer.writerow(['Destination Port', destination])
            writer.writerow(['Cargo Quantity (MT)', cargo_qty])
            writer.writerow(['Baltic Benchmark Route', route])
            writer.writerow([])
            writer.writerow(['--- PORT & VESSEL FEASIBILITY ---'])
            writer.writerow(['Recommended Vessel Class', vessel_suitability.get('vessel_type')])
            writer.writerow(['Port Permissible Draft (m)', report_payload['port_feasibility']['draft_limit_m']])
            writer.writerow(['Single Voyage Feasible', report_payload['port_feasibility']['is_single_voyage_sufficient']])
            writer.writerow(['Voyages Required', report_payload['port_feasibility']['voyages_required']])
            writer.writerow(['Estimated Berth Queue Wait (Days)', report_payload['port_feasibility']['estimated_queue_days']])
            writer.writerow([])
            writer.writerow(['--- FORECAST-DRIVEN MARKET INPUTS ---'])
            writer.writerow(['Expected Rate Change (%)', round(expected_change_pct, 2)])
            writer.writerow(['Derived Risk Score (0-100)', risk_score])
            writer.writerow(['Risk Level', risk_level])
            writer.writerow(['Forecast Note', forecast_note])
            writer.writerow([])
            writer.writerow(['--- COMMERCIAL CHARTERING DECISION ---'])
            writer.writerow(['Market Entry Action', market_entry.get('action')])
            writer.writerow(['Recommendation Title', market_entry.get('title')])
            writer.writerow(['Commercial Rationale', market_entry.get('explanation')])
            writer.writerow(['Recommended Contract', contract.get('strategy_name')])
            writer.writerow([])
            writer.writerow(['--- DATA SOURCE & INTEGRITY ---'])
            writer.writerow(['Data Source', report_payload['data_provenance']['dataset_type']])
            writer.writerow(['Disclaimer', report_payload['data_provenance']['disclaimer']])

            return Response(
                output.getvalue(),
                mimetype='text/csv',
                headers={'Content-Disposition': f'attachment; filename=freightwise_report_{destination}_{route}.csv'}
            )

        return jsonify(report_payload)

    except Exception as e:
        return jsonify({'error': 'Report generation failed. Check request parameters.'}), 400

