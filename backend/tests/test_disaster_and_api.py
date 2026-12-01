"""
Tests for Disaster Economics and REST API Contracts.
"""

import pytest
from app import create_app
from config import TestingConfig
from disaster_engine import simulate_disaster_scenario

@pytest.fixture
def client():
    app = create_app(TestingConfig)
    with app.test_client() as client:
        yield client

def test_disaster_simulation_truthful_net_benefit():
    """
    Verify disaster detour calculation: net benefit = demurrage risk - detour fuel cost.
    No artificial 45,000 floor.
    """
    res = simulate_disaster_scenario(
        disaster_id='cyclone_bay_of_bengal',
        destination='Paradip',
        cargo_qty=100000
    )
    expected_net = round(res['demurrage_risk_usd'] - res['detour_cost_usd'], 2)
    assert res['net_benefit_usd'] == expected_net
    assert 'is_economically_favorable' in res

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


# --------------------------------------------------------------------------
# Scope check (is_affected) and vessel-based fuel cost
# --------------------------------------------------------------------------
from port_constraint_engine import PortConstraintEngine  # noqa: E402


def test_port_scenario_not_affected_when_destination_differs():
    res = simulate_disaster_scenario('cyclone_bay_of_bengal', destination='Visakhapatnam')
    assert res['is_affected'] is False
    assert res['demurrage_risk_usd'] == 0
    assert res['detour_cost_usd'] == 0
    assert res['net_benefit_usd'] == 0
    assert res['recommended_action'] == 'NO_ACTION_REQUIRED'
    assert res['recommended_alternate_port'] == 'Visakhapatnam'


def test_port_scenario_affected_when_destination_listed():
    for port in ('Paradip', 'Dhamra', 'Gopalpur'):
        assert simulate_disaster_scenario('cyclone_bay_of_bengal', destination=port)['is_affected'] is True


def test_corridor_scenario_depends_on_origin():
    assert simulate_disaster_scenario('red_sea_chokepoint', origin='US')['is_affected'] is True
    assert simulate_disaster_scenario('red_sea_chokepoint', origin='Brazil')['is_affected'] is True
    assert simulate_disaster_scenario('red_sea_chokepoint', origin='Australia')['is_affected'] is False
    assert simulate_disaster_scenario('malacca_strait_closure', origin='Indonesia')['is_affected'] is True
    assert simulate_disaster_scenario('malacca_strait_closure', origin='Brazil')['is_affected'] is False


def test_all_routes_scenario_always_affected():
    for origin in ('Australia', 'US', 'Brazil'):
        assert simulate_disaster_scenario('bunker_fuel_shock', origin=origin)['is_affected'] is True


def test_detour_fuel_uses_selected_vessel():
    """Same scenario, different vessel -> different fuel cost, derived from that vessel's spec."""
    cape = simulate_disaster_scenario('red_sea_chokepoint', origin='US', vessel_type='Capesize')
    handy = simulate_disaster_scenario('red_sea_chokepoint', origin='US', vessel_type='Handysize')
    assert cape['detour_cost_usd'] != handy['detour_cost_usd']
    for res, vessel in ((cape, 'Capesize'), (handy, 'Handysize')):
        spec = PortConstraintEngine.VESSEL_SPECS[vessel]
        expected = round(3350 / (spec['speed'] * 24.0) * spec['daily_fuel'] * 620.0, 2)
        assert res['detour_cost_usd'] == expected
        assert res['vessel_daily_fuel_mt'] == spec['daily_fuel']
        assert res['net_benefit_usd'] == round(res['demurrage_risk_usd'] - res['detour_cost_usd'], 2)


def test_slow_steaming_saves_fuel_for_every_vessel():
    for vessel in PortConstraintEngine.VESSEL_SPECS:
        res = simulate_disaster_scenario('bunker_fuel_shock', origin='Australia', vessel_type=vessel)
        assert res['detour_cost_usd'] < 0, vessel   # negative = fuel saved
        assert res['net_benefit_usd'] > 0, vessel


def test_unknown_inputs_raise_instead_of_silent_defaults():
    import pytest as _pytest
    with _pytest.raises(ValueError):
        simulate_disaster_scenario('no_such_scenario')
    with _pytest.raises(ValueError):
        simulate_disaster_scenario('cyclone_bay_of_bengal', vessel_type='Tugboat')
    with _pytest.raises(ValueError):
        simulate_disaster_scenario('cyclone_bay_of_bengal', destination='Atlantis')


def test_disaster_api_accepts_ui_payload_keys(client):
    """UI sends disaster_id / current_rate; the API must honour the chosen scenario."""
    res = client.post('/api/disaster-simulation', json={
        'disaster_id': 'red_sea_chokepoint', 'origin': 'US', 'destination': 'Paradip',
        'vessel_type': 'Panamax', 'current_rate': 85.0})
    assert res.status_code == 200
    d = res.get_json()
    assert d['scenario']['id'] == 'red_sea_chokepoint'
    assert d['vessel_type'] == 'Panamax'


def test_disaster_api_rejects_unknown_scenario(client):
    res = client.post('/api/disaster-simulation', json={'scenario_id': 'nope'})
    assert res.status_code == 400
