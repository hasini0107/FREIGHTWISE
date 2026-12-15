"""
Tests for Cargo Quantity Validation & Multi-Voyage Splitting Mathematics.
"""

import pytest
from port_constraint_engine import PortConstraintEngine

@pytest.fixture
def engine():
    return PortConstraintEngine()

def test_single_voyage_sufficient_when_cargo_fits(engine):
    """50,000 MT at Visakhapatnam fits in a single Supramax or Panamax voyage."""
    result = engine.get_suitable_vessels('Visakhapatnam', 50000)
    assert result['single_voyage_sufficient'] is True
    assert result['voyages_required'] == 1
    assert result['vessel_type'] in ['Supramax', 'Panamax']

def test_multi_voyage_calculation_at_draft_constrained_port(engine):
    """
    150,000 MT at Paradip (draft 10.5m limit):
    Panamax (11.0m draft) and Capesize (12.5m draft) are prohibited.
    Largest feasible class is Supramax (58,000 MT).
    150,000 / 58,000 = ceil(2.58) = 3 voyages.
    """
    result = engine.get_suitable_vessels('Paradip', 150000)
    assert result['vessel_type'] == 'Supramax'
    assert result['single_voyage_sufficient'] is False
    assert result['voyages_required'] == 3
    assert len(result['voyage_allocations']) == 3
    
    total_lifted = sum(a['cargo_mt'] for a in result['voyage_allocations'])
    assert total_lifted == 150000

def test_deepwater_single_voyage_capesize(engine):
    """160,000 MT at Gangavaram (draft 14.0m) fits in a single Capesize voyage."""
    result = engine.get_suitable_vessels('Gangavaram', 160000)
    assert result['vessel_type'] == 'Capesize'
    assert result['single_voyage_sufficient'] is True
    assert result['voyages_required'] == 1

def test_invalid_negative_or_zero_cargo_rejected(engine):
    """Zero or negative cargo quantity must return an error and zero voyages."""
    res_zero = engine.get_suitable_vessels('Paradip', 0)
    res_neg = engine.get_suitable_vessels('Paradip', -5000)
    
    assert res_zero['vessel_type'] is None
    assert 'error' in res_zero
    assert res_neg['vessel_type'] is None
    assert 'error' in res_neg


def test_alternative_ports_offered_only_when_capesize_needs_fewer_voyages(engine):
    """60,000 MT at Paradip = 2 Supramax voyages vs 1 Capesize voyage -> deepwater alternatives are offered."""
    result = engine.get_suitable_vessels('Paradip', 60000)
    assert result['voyages_required'] == 2
    assert set(result['alternative_ports']) == {'Gangavaram', 'Sagar-Sandheads'}


def test_no_alternative_ports_when_capesize_is_already_feasible(engine):
    """Gangavaram takes Capesize, so a large parcel there never suggests another port."""
    result = engine.get_suitable_vessels('Gangavaram', 150000)
    assert result['vessel_type'] == 'Capesize'
    assert result['alternative_ports'] == []
