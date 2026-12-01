"""
Tests for Rule-Based Port Compatibility and Physical Constraints.
"""

import pytest
from port_constraint_engine import PortConstraintEngine

@pytest.fixture
def engine():
    return PortConstraintEngine()

def test_draft_compatibility_passes_for_supramax_at_gopalpur(engine):
    """Supramax draft (9.5m) is within Gopalpur draft limit (10.0m)."""
    check = engine.check_vessel_port_compatibility('Supramax', 'Gopalpur')
    assert check['compatible'] is True
    assert check['draft_compatible'] is True
    assert check['draft_headroom_m'] >= 0.5

def test_draft_incompatibility_fails_for_capesize_at_paradip(engine):
    """Capesize draft (12.5m) exceeds Paradip draft limit (10.5m) by 2.0m."""
    check = engine.check_vessel_port_compatibility('Capesize', 'Paradip')
    assert check['compatible'] is False
    assert check['draft_compatible'] is False
    assert any('draft' in r.lower() for r in check['reasons'])

def test_loa_incompatibility_fails_for_capesize_at_gopalpur(engine):
    """Capesize LOA (292m) exceeds Gopalpur berth limit (225m)."""
    check = engine.check_vessel_port_compatibility('Capesize', 'Gopalpur')
    assert check['compatible'] is False
    assert check['loa_compatible'] is False
    assert any('loa' in r.lower() for r in check['reasons'])

def test_beam_incompatibility_fails_for_capesize_at_haldia(engine):
    """Capesize beam (45m) exceeds Haldia lock basin limit (32.5m)."""
    check = engine.check_vessel_port_compatibility('Capesize', 'Haldia')
    assert check['compatible'] is False
    assert check['beam_compatible'] is False

def test_deepwater_ports_accommodate_capesize(engine):
    """Gangavaram (14.0m) and Sagar-Sandheads (15.0m) can safely dock Capesize."""
    ganga = engine.check_vessel_port_compatibility('Capesize', 'Gangavaram')
    sagar = engine.check_vessel_port_compatibility('Capesize', 'Sagar-Sandheads')
    assert ganga['compatible'] is True
    assert sagar['compatible'] is True

def test_missing_specifications_rejected_explicitly(engine):
    """Missing or None dimensions must be rejected immediately with explicit explanation."""
    invalid_vessel = {'name': 'Ghost Ship', 'draft': None, 'loa': 200.0, 'beam': 30.0}
    check = engine.check_vessel_port_compatibility(invalid_vessel, 'Paradip')
    assert check['compatible'] is False
    assert any('missing' in r.lower() for r in check['reasons'])

def test_under_keel_clearance_reporting(engine):
    """Verify that under-keel clearance (UKC) status is explicitly reported."""
    check_safe = engine.check_vessel_port_compatibility('Supramax', 'Paradip')
    assert check_safe['compatible'] is True
    assert 'Compliant' in check_safe['under_keel_clearance_status']
    assert check_safe['draft_headroom_m'] >= 1.0

    check_danger = engine.check_vessel_port_compatibility('Capesize', 'Paradip')
    assert check_danger['compatible'] is False
    assert 'Non-Compliant' in check_danger['under_keel_clearance_status']


# --- UKC margin is subtracted from port draft: available = port draft - margin ---

def test_ukc_margin_is_subtracted_from_port_draft(engine):
    """Supramax (9.5m) fits Haldia's 9.5m depth only on paper; with the 0.5m margin it is rejected."""
    check = engine.check_vessel_port_compatibility('Supramax', 'Haldia')
    assert check['available_draft_m'] == 9.0
    assert check['draft_compatible'] is False
    assert check['compatible'] is False
    assert check['draft_headroom_m'] == 0.0          # gross clearance is zero
    assert check['net_draft_headroom_m'] == -0.5     # shortfall once the margin is applied
    assert 'UKC Below Required Margin' in check['under_keel_clearance_status']
    assert any('ukc margin' in r.lower() for r in check['reasons'])


def test_ukc_boundary_exactly_at_available_draft_is_accepted(engine):
    """Supramax 9.5m vs Gopalpur 10.0m - 0.5m = 9.5m available: exactly on the limit is allowed."""
    check = engine.check_vessel_port_compatibility('Supramax', 'Gopalpur')
    assert check['available_draft_m'] == 9.5
    assert check['net_draft_headroom_m'] == 0.0
    assert check['draft_compatible'] is True


def test_ukc_margin_parameter_changes_the_outcome(engine):
    """Same vessel and port: zero margin passes, the default 0.5m margin fails, a 1.0m margin fails harder."""
    assert engine.check_vessel_port_compatibility('Supramax', 'Haldia', ukc_margin=0.0)['draft_compatible'] is True
    assert engine.check_vessel_port_compatibility('Supramax', 'Haldia')['draft_compatible'] is False
    # Supramax at Paradip: 10.5 - 1.0 = 9.5 passes, 10.5 - 1.01 does not.
    assert engine.check_vessel_port_compatibility('Supramax', 'Paradip', ukc_margin=1.0)['draft_compatible'] is True
    assert engine.check_vessel_port_compatibility('Supramax', 'Paradip', ukc_margin=1.01)['draft_compatible'] is False


def test_invalid_ukc_margin_is_rejected(engine):
    for bad in (-0.1, float('nan'), float('inf'), 'abc', None):
        check = engine.check_vessel_port_compatibility('Supramax', 'Paradip', ukc_margin=bad)
        assert check['compatible'] is False, bad
        assert check['error'] == 'Invalid UKC margin'


def test_alternative_ports_respect_ukc_margin(engine):
    """A 13.6m vessel fits Gangavaram's 14.0m depth on paper (13.5m available with margin), so only Sagar-Sandheads qualifies."""
    names = [a['port'] for a in engine.get_alternative_ports_for_vessel(13.6, 'Paradip')]
    assert names == ['Sagar-Sandheads']
    names_12_5 = [a['port'] for a in engine.get_alternative_ports_for_vessel(12.5, 'Paradip')]
    assert 'Gangavaram' in names_12_5 and 'Sagar-Sandheads' in names_12_5


def test_vessel_registry_applies_same_ukc_rule_as_engine(engine):
    """The fleet registry must not use a looser draft test than the port engine."""
    from vessel_registry import evaluate_port_compatibility
    vessel = {'draft': 9.5, 'loa': 195.0, 'beam': 32.2}
    for port in engine.PORT_SPECS:
        reg = evaluate_port_compatibility(vessel, port)
        eng = engine.check_vessel_port_compatibility(vessel, port)
        assert reg['compatible'] == eng['compatible'], port
