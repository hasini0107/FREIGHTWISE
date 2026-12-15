"""
FREIGHTWISE - Model monitoring endpoint.

Exposes feedback.monitoring_summary(): data freshness, live accuracy of logged recommendations once their horizon
has elapsed, and feature drift against the training distribution. GET /api/monitoring.

Note: the call first resolves any PENDING recommendations whose horizon has now elapsed (an idempotent database
update), so it is safe to call repeatedly.
"""
import logging
from pathlib import Path

import pandas as pd
from flask import Blueprint, jsonify

import data_source
import feedback
from decision_service import get_decision_model

monitoring_bp = Blueprint('monitoring_bp', __name__)
logger = logging.getLogger('freightwise.monitoring')

_DATA_PATH = Path(__file__).resolve().parent.parent / 'data' / 'freight_data.csv'


@monitoring_bp.route('/api/monitoring', methods=['GET'])
def monitoring():
    try:
        if not _DATA_PATH.exists():
            return jsonify({'error': 'No freight data available for monitoring.'}), 503
        df = pd.read_csv(_DATA_PATH)
        summary = feedback.monitoring_summary(df, get_decision_model())
        summary['data_provenance'] = data_source.provenance()
        return jsonify(summary)
    except Exception:   # noqa: BLE001
        logger.exception('monitoring summary failed')
        return jsonify({'error': 'Internal server error.'}), 500
