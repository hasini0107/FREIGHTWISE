"""
Tests for the M/M/c (Erlang-C) berth queue model and its error handling.
"""
import pytest
from app import create_app
from config import TestingConfig
from port_constraint_engine import PortConstraintEngine as E


@pytest.fixture
def client():
    app = create_app(TestingConfig)
    with app.test_client() as client:
        yield client


def test_erlang_c_matches_closed_form_values():
    """M/M/1: P(wait) = rho. M/M/2 with a=1 Erlang: 1/3. Known Erlang-C table value for c=5, a=4: 0.5541."""
    assert abs(E.erlang_c(1, 0.5) - 0.5) < 1e-12
    assert abs(E.erlang_c(2, 1.0) - 1.0 / 3.0) < 1e-12
    assert abs(E.erlang_c(5, 4.0) - 0.5541) < 5e-4


def test_erlang_c_rejects_unstable_or_invalid_queues():
    with pytest.raises(ValueError):
        E.erlang_c(4, 4.0)      # rho = 1: queue never stabilises
    with pytest.raises(ValueError):
        E.erlang_c(0, 0.5)
    with pytest.raises(ValueError):
        E.erlang_c(3, -1.0)


def test_waiting_time_follows_the_mmc_formula():
    """Wq = P(wait) * S / (c * (1 - rho)); recompute independently from the reported queue_model."""
    a = E.get_port_operational_assessment('Gopalpur', 'Supramax')
    q = a['queue_model']
    c, s, rho = q['servers_c'], q['mean_service_days'], q['assumed_utilisation_rho']
    p_wait = E.erlang_c(c, rho * c)
    assert abs(a['probability_of_waiting_percent'] - round(p_wait * 100, 1)) < 1e-9
    assert abs(a['estimated_waiting_days'] - round(p_wait * s / (c * (1 - rho)), 2)) < 1e-9


def test_more_berths_at_equal_utilisation_means_less_queueing():
    """Pooling effect: Sagar-Sandheads (12 berths) queues less than Gopalpur (4 berths) at the same utilisation."""
    many = E.get_port_operational_assessment('Sagar-Sandheads', 'Supramax')
    few = E.get_port_operational_assessment('Gopalpur', 'Supramax')
    assert many['probability_of_waiting_percent'] < few['probability_of_waiting_percent']
    assert many['estimated_waiting_days'] < few['estimated_waiting_days']


def test_methodology_is_honest_about_assumptions():
    a = E.get_port_operational_assessment('Paradip', 'Supramax')
    text = a['methodology'].lower()
    assert 'erlang-c' in text and 'assumed' in text and 'not live' in text
    assert 'deterministic' not in text


def test_availability_score_range_and_incompatibility():
    ok = E.availability_score(E.get_port_operational_assessment('Paradip', 'Supramax'))
    assert 5.0 <= ok <= 95.0
    bad = E.get_port_operational_assessment('Paradip', 'Capesize')
    assert bad['is_compatible'] is False
    assert E.availability_score(bad) == 10.0


def test_unknown_port_or_vessel_raises_instead_of_silent_fallback():
    with pytest.raises(ValueError):
        E.get_port_operational_assessment('Atlantis', 'Supramax')
    with pytest.raises(ValueError):
        E.get_port_operational_assessment('Paradip', 'Tugboat')


def test_port_availability_api_rejects_unknown_port_and_exposes_queue_model(client):
    bad = client.get('/api/port-availability?port=Atlantis')
    assert bad.status_code == 400
    assert 'Unknown port' in bad.get_json()['error']
    good = client.get('/api/port-availability?port=Paradip&vessel_type=Supramax')
    assert good.status_code == 200
    body = good.get_json()
    assert body['queue_model']['type'] == 'M/M/c (Erlang-C)'
    assert 'probability_of_waiting_percent' in body
