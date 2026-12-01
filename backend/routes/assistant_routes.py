"""
FREIGHTWISE - Maritime Operations Assistant Routes
"""

from flask import Blueprint, jsonify, request
from maritime_assistant import answer_maritime_query

assistant_bp = Blueprint('assistant_bp', __name__)

@assistant_bp.route('/api/chat', methods=['POST'])
def chat():
    """Maritime domain operations reasoning assistant (rule-based expert engine)."""
    try:
        data = request.get_json(silent=True) or {}
        msg = data.get('message', '')
        context = data.get('context', {})
        result = answer_maritime_query(msg, context=context)
        return jsonify(result)
    except Exception as e:
        return jsonify({'error': 'Bad request or invalid parameters.'}), 400
