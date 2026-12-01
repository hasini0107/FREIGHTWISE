"""
Tests for Multi-Criteria Vessel and Port Selection Optimization Engine.
"""

import pytest
from optimization_engine import FreightOptimizer

def test_optimization_selects_feasible_vessel_only():
    """
    Optimization engine must never recommend an incompatible vessel (e.g. Capesize at Gopalpur).
    """
    res = FreightOptimizer.optimize_shipment(
        origin='Australia',
        destination='Gopalpur',
        cargo_qty=50000,
        allow_alternative_ports=False
    )
    
    plan = res['optimal_plan']
    assert plan is not None
    # Capesize draft (12.5m) exceeds Gopalpur (10.0m). Only Handysize or Supramax feasible.
    assert plan['recommended_vessel'] in ['Handysize', 'Supramax']
    assert plan['recommended_vessel'] != 'Capesize'

def test_optimization_diversion_to_deepwater_saves_voyages():
    """
    160,000 MT at Paradip requires 3 voyages on Supramax.
    If alternative deepwater ports are enabled, it should recommend Capesize at Sagar-Sandheads/Gangavaram in 1 voyage.
    """
    res = FreightOptimizer.optimize_shipment(
        origin='Australia',
        destination='Paradip',
        cargo_qty=160000,
        priority='LOWEST_COST',
        allow_alternative_ports=True
    )
    
    plan = res['optimal_plan']
    assert plan['recommended_vessel'] == 'Capesize'
    assert plan['discharge_port'] in ['Sagar-Sandheads', 'Gangavaram']
    assert plan['voyages_required'] == 1

def test_priority_weights_change_scoring():
    """
    Changing priority from LOWEST_COST to SHORTEST_DURATION should reflect in priority weights.
    """
    res_cost = FreightOptimizer.optimize_shipment(
        origin='Australia',
        destination='Visakhapatnam',
        cargo_qty=80000,
        priority='LOWEST_COST'
    )
    res_speed = FreightOptimizer.optimize_shipment(
        origin='Australia',
        destination='Visakhapatnam',
        cargo_qty=80000,
        priority='SHORTEST_DURATION'
    )
    
    assert res_cost['priority_weights']['cost'] == 0.70
    assert res_speed['priority_weights']['time'] == 0.60
