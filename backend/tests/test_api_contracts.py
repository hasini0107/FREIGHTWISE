"""
Tests for the REST API contracts.
"""

import pytest
from app import create_app
from config import TestingConfig


@pytest.fixture
def client():
    app = create_app(TestingConfig)
    with app.test_client() as client:
        yield client

def test_health_endpoint(client):
    res = client.get('/health')
    assert res.status_code == 200
    data = res.get_json()
    assert data['status'] == 'healthy'
    assert data['models_loaded'] == 6

def test_forecast_api_validation(client):
    # Invalid route
    res = client.post('/api/forecast', json={'route': 'INVALID_ROUTE'})
    assert res.status_code == 400
    
    # Valid route
    res = client.post('/api/forecast', json={'route': 'C18', 'days_ahead': 30})
    assert res.status_code == 200
    d = res.get_json()
    assert 'prediction' in d
    assert 'uncertainty' in d
    assert d['forecast_horizon_days'] == 30

def test_chartering_recommendation_api(client):
    payload = {
        'route': 'C18',
        'cargo_qty': 100000,
        'destination': 'Paradip',
        'contract_duration': 'short_term'
    }
    res = client.post('/api/chartering-recommendation', json=payload)
    assert res.status_code == 200
    d = res.get_json()
    assert 'action' in d
    assert 'market_entry' in d
    assert 'voyages_required' in d
    assert 'cost_breakdown' in d

def test_optimization_api(client):
    payload = {
        'origin': 'Australia',
        'destination': 'Paradip',
        'cargo_qty': 120000,
        'priority': 'BALANCED'
    }
    res = client.post('/api/optimize-shipment', json=payload)
    assert res.status_code == 200
    d = res.get_json()
    assert d['status'] == 'OPTIMAL'
    assert 'optimal_plan' in d

def test_export_report_csv_api(client):
    res = client.get('/api/export-report?format=csv&destination=Paradip&route=C18')
    assert res.status_code == 200
    assert 'text/csv' in res.content_type
    assert b'FREIGHTWISE MARITIME PROCUREMENT' in res.data

def test_port_availability_api_get_and_post(client):
    res_get = client.get('/api/port-availability?port=Paradip&vessel=Panamax')
    assert res_get.status_code == 200
    d_get = res_get.get_json()
    assert 'Paradip' in d_get['port']
    assert 'availability_score' in d_get

    res_post = client.post('/api/port-availability', json={'port': 'Paradip', 'vessel_type': 'Capesize'})
    assert res_post.status_code == 200
    d_post = res_post.get_json()
    assert d_post['is_compatible'] is False

def test_vessel_availability_api(client):
    res = client.get('/api/vessel-availability?destination_port=Paradip')
    assert res.status_code == 200
    d = res.get_json()
    assert 'vessels' in d
    assert d['data_provenance'] == 'PROTOTYPE_DEMO_FLEET'
