"""
FREIGHTWISE - Rule-Based Port Compatibility & Feasibility Engine
Provides physical verification and operational feasibility assessment for bulk vessels and destination ports.

Validates:
1. Vessel Draft vs Port Draft Limit, net of the Under-Keel Clearance (UKC) margin:
       available draft = port draft - UKC margin   (default margin 0.5 m)
       compatible only if vessel draft <= available draft
2. Vessel LOA (Length Overall) vs Port Max Berth LOA
3. Vessel Beam vs Port Channel/Berth Beam Restrictions
4. Cargo Quantity vs Vessel Capacity (calculating multi-voyage splitting)
5. Missing Data Handling: Explicit rejection when mandatory specifications are absent
6. Alternative Port Routing: Directs draft-restricted vessels to suitable deepwater ports
7. Queue & Congestion Analysis: genuine M/M/c (Erlang-C) queueing model on the port's berth count.
   Arrival rate is an ASSUMED baseline utilisation (no live AIS / port-call data), so waiting
   times are modelled estimates, not observations.

SCOPE: this is a SCREENING tool. The UKC test uses one fixed margin (data/port_specs.json ->
ukc_margin_m). It does not model squat, tide height, water density, swell/heave, trim or
channel-specific rules, and must not be used as a navigational safety certification.
Always verify against the port authority's current draft notices and pilotage rules.
"""

import json
import math
from pathlib import Path
from typing import Dict, List, Any, Optional

SPEC_FILE = Path(__file__).resolve().parent / 'data' / 'port_specs.json'


def load_spec_document(path: Path = SPEC_FILE) -> Dict[str, Any]:
    """Load the canonical port / vessel-class specification file."""
    with open(path, 'r', encoding='utf-8') as f:
        return json.load(f)


_SPEC_DOC = load_spec_document()

class PortConstraintEngine:
    """
    Transparent, rule-based port compatibility and operational feasibility engine.
    """
    
    # SINGLE SOURCE OF TRUTH: data/port_specs.json (ports + vessel classes).
    # Every other module, CSV, the README table and the frontend copy derive
    # from this file; tests/test_spec_consistency.py fails on any drift.
    PORT_SPECS = _SPEC_DOC['ports']
    VESSEL_SPECS = _SPEC_DOC['vessel_classes']

    # Minimum under-keel clearance (metres) that must remain between the laden
    # keel and the charted port depth. Subtracted from the port draft before
    # any vessel is compared against it.
    # Single source of truth: data/port_specs.json -> "ukc_margin_m".
    DEFAULT_UKC_MARGIN_M = float(_SPEC_DOC['ukc_margin_m'])
    UKC_BASIS_NOTE = (
        'Screening estimate: fixed UKC margin only. Excludes squat, tide height, water density, '
        'swell/heave and trim. Not a navigational safety certification; verify with the port authority.'
    )

    # Queue model assumptions (explicit, because no live berth-call data exists in this prototype).
    ASSUMED_BERTH_UTILISATION = 0.72          # rho = lambda / (c * mu): baseline offered load per berth
    DEEPWATER_TURNAROUND_DAYS = 2.2           # mean service time, ports with draft >= 12 m
    STANDARD_TURNAROUND_DAYS = 2.8            # mean service time, shallower ports
    _EPS = 1e-9  # float tolerance so e.g. 9.5 <= 10.0 - 0.5 is not lost to rounding

    @classmethod
    def available_draft(cls, port_draft: float, ukc_margin: Optional[float] = None) -> float:
        """Usable draft = port draft - UKC margin."""
        margin = cls.DEFAULT_UKC_MARGIN_M if ukc_margin is None else float(ukc_margin)
        return float(port_draft) - margin

    DESTINATION_ALIASES = {
        'vizag': 'Visakhapatnam',
        'visakhapatnam': 'Visakhapatnam',
        'paradip': 'Paradip',
        'dhamra': 'Dhamra',
        'gangavaram': 'Gangavaram',
        'gopalpur': 'Gopalpur',
        'sagar sandheads': 'Sagar-Sandheads',
        'sagar-sandheads': 'Sagar-Sandheads',
        'sandheads': 'Sagar-Sandheads',
        'haldia': 'Haldia'
    }

    @classmethod
    def get_canonical_destination(cls, port_name: Optional[str]) -> str:
        key = str(port_name or '').strip().lower()
        return cls.DESTINATION_ALIASES.get(key, port_name or 'Paradip')

    @classmethod
    def check_vessel_port_compatibility(
        cls,
        vessel_name_or_specs: Any,
        port_name_or_specs: Any,
        ukc_margin: float = DEFAULT_UKC_MARGIN_M
    ) -> Dict[str, Any]:
        """
        Verify physical berth compatibility: Draft, LOA, and Beam.

        The draft test is made against the *available* draft, i.e. the port's
        charted draft minus the required under-keel clearance (UKC) margin:

            available_draft = port_draft - ukc_margin
            draft_ok        = vessel_draft <= available_draft

        Rejects immediately if mandatory dimension information is missing or the
        UKC margin is not a finite, non-negative number.
        """
        try:
            ukc_margin = float(ukc_margin)
            if not math.isfinite(ukc_margin) or ukc_margin < 0:
                raise ValueError
        except (TypeError, ValueError):
            return {
                'compatible': False,
                'reasons': ['UKC margin must be a finite, non-negative number of metres.'],
                'error': 'Invalid UKC margin'
            }

        # Resolve vessel specifications
        if isinstance(vessel_name_or_specs, str):
            v_spec = cls.VESSEL_SPECS.get(vessel_name_or_specs)
            v_name = vessel_name_or_specs
        elif isinstance(vessel_name_or_specs, dict):
            v_spec = vessel_name_or_specs
            v_name = v_spec.get('name', v_spec.get('type', 'Custom Vessel'))
        else:
            return {
                'compatible': False,
                'reasons': ['Missing or invalid vessel specification data.'],
                'error': 'Missing vessel data'
            }

        # Resolve port specifications
        if isinstance(port_name_or_specs, str):
            c_port = cls.get_canonical_destination(port_name_or_specs)
            p_spec = cls.PORT_SPECS.get(c_port)
            p_name = c_port
        elif isinstance(port_name_or_specs, dict):
            p_spec = port_name_or_specs
            p_name = p_spec.get('port', 'Custom Port')
        else:
            return {
                'compatible': False,
                'reasons': ['Missing or invalid port constraint data.'],
                'error': 'Missing port data'
            }

        if not v_spec or not p_spec:
            return {
                'compatible': False,
                'reasons': ['Incomplete port or vessel profile; cannot certify safety.'],
                'error': 'Incomplete profile'
            }

        # Extract dimensions
        v_draft = v_spec.get('draft')
        v_loa = v_spec.get('loa')
        v_beam = v_spec.get('beam')

        p_draft = p_spec.get('draft')
        p_loa = p_spec.get('max_loa')
        p_beam = p_spec.get('max_beam')

        # Check for missing critical values
        missing = []
        if v_draft is None: missing.append('vessel draft')
        if v_loa is None: missing.append('vessel LOA')
        if v_beam is None: missing.append('vessel beam')
        if p_draft is None: missing.append('port max draft')
        if p_loa is None: missing.append('port max LOA')
        if p_beam is None: missing.append('port max beam')

        if missing:
            return {
                'compatible': False,
                'vessel': v_name,
                'port': p_name,
                'reasons': [f"Mandatory physical specifications missing: {', '.join(missing)}. Safety cannot be verified."],
                'draft_compatible': False,
                'loa_compatible': False,
                'beam_compatible': False,
                'error': 'Missing dimension values'
            }

        v_draft = float(v_draft)
        v_loa = float(v_loa)
        v_beam = float(v_beam)
        p_draft = float(p_draft)
        p_loa = float(p_loa)
        p_beam = float(p_beam)

        reasons = []
        # Draft verification: UKC margin is subtracted from the port draft first.
        available_draft = p_draft - ukc_margin
        required_draft = v_draft + ukc_margin
        gross_headroom = p_draft - v_draft            # physical clearance under the keel
        net_headroom = available_draft - v_draft      # clearance left after the UKC margin
        draft_ok = bool(v_draft <= available_draft + cls._EPS)
        if not draft_ok:
            shortfall = v_draft - available_draft
            if gross_headroom < -cls._EPS:
                hazard = 'grounding hazard'
            else:
                hazard = f'under-keel clearance below the required {ukc_margin:.1f}m'
            reasons.append(
                f"Vessel draft ({v_draft:.1f}m) exceeds {p_name} available draft "
                f"({available_draft:.1f}m = {p_draft:.1f}m port depth - {ukc_margin:.1f}m UKC margin) "
                f"by {shortfall:.1f}m ({hazard})."
            )

        # LOA verification
        loa_ok = bool(v_loa <= p_loa)
        if not loa_ok:
            diff = v_loa - p_loa
            reasons.append(f"Vessel LOA ({v_loa:.1f}m) exceeds {p_name} berth limit ({p_loa:.1f}m) by {diff:.1f}m (berth overhang risk).")

        # Beam verification
        beam_ok = bool(v_beam <= p_beam)
        if not beam_ok:
            diff = v_beam - p_beam
            reasons.append(f"Vessel beam ({v_beam:.1f}m) exceeds {p_name} basin limit ({p_beam:.1f}m) by {diff:.1f}m (crane clearance limit).")

        is_compatible = draft_ok and loa_ok and beam_ok

        return {
            'compatible': is_compatible,
            'vessel': v_name,
            'port': p_name,
            'vessel_draft': v_draft,
            'port_draft_limit': p_draft,
            'vessel_loa': v_loa,
            'port_max_loa': p_loa,
            'vessel_beam': v_beam,
            'port_max_beam': p_beam,
            'draft_compatible': draft_ok,
            'loa_compatible': loa_ok,
            'beam_compatible': beam_ok,
            'available_draft_m': round(available_draft, 2),
            'required_draft_m': round(required_draft, 2),
            'draft_headroom_m': round(gross_headroom, 2),       # port depth - vessel draft (actual UKC)
            'net_draft_headroom_m': round(net_headroom, 2),     # after UKC margin; < 0 means shortfall
            'under_keel_clearance_status': (
                'Compliant (Safe UKC)' if draft_ok
                else ('Non-Compliant (Grounding Hazard)' if gross_headroom < -cls._EPS
                      else 'Non-Compliant (UKC Below Required Margin)')
            ),
            'ukc_margin_evaluated_m': ukc_margin,
            'ukc_basis': cls.UKC_BASIS_NOTE,
            'reasons': reasons if not is_compatible else ['Vessel dimensions satisfy all physical draft, LOA, and beam constraints with safe under-keel clearance.']
        }

    @classmethod
    def get_alternative_ports_for_vessel(
        cls,
        vessel_draft: float,
        current_port: str,
        ukc_margin: float = DEFAULT_UKC_MARGIN_M
    ) -> List[Dict[str, Any]]:
        """Find candidate deepwater ports whose available draft (port draft - UKC margin) fits this vessel."""
        alternatives = []
        c_port = cls.get_canonical_destination(current_port)
        for name, spec in cls.PORT_SPECS.items():
            available = cls.available_draft(spec['draft'], ukc_margin)
            if name != c_port and vessel_draft <= available + cls._EPS:
                alternatives.append({
                    'port': name,
                    'draft_limit': spec['draft'],
                    'available_draft_m': round(available, 2),
                    'headroom_m': round(available - vessel_draft, 1),
                    'handling_type': spec['handling_type'],
                    'state': spec['state']
                })
        return sorted(alternatives, key=lambda x: x['draft_limit'], reverse=True)

    def get_suitable_vessels(
        self,
        destination: str,
        cargo_qty: float,
        route: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Evaluate full fleet feasibility for specified destination and cargo quantity.
        Determines single vs multi-voyage allocations, rejection reasons, and alternative ports.
        """
        c_dest = self.get_canonical_destination(destination)
        port_spec = self.PORT_SPECS.get(c_dest)
        
        if not port_spec:
            return {
                'vessel_type': None,
                'capacity': None,
                'draft': None,
                'error': f"Unknown destination port: '{destination}'",
                'compatible_vessels': [],
                'alternative_ports': []
            }

        try:
            cargo = float(cargo_qty)
            if cargo <= 0:
                return {
                    'vessel_type': None,
                    'error': 'Cargo quantity must be a positive numeric value.',
                    'compatible_vessels': [],
                    'alternative_ports': []
                }
        except (ValueError, TypeError):
            return {
                'vessel_type': None,
                'error': 'Invalid cargo quantity specified.',
                'compatible_vessels': [],
                'alternative_ports': []
            }

        # Check compatibility across all 4 vessel classes
        compatibility_matrix = []
        feasible_classes = []

        for v_class, v_spec in self.VESSEL_SPECS.items():
            check = self.check_vessel_port_compatibility(v_spec, port_spec)
            entry = {
                'vessel_type': v_class,
                'capacity': v_spec['capacity'],
                'dwt': v_spec['dwt'],
                'draft': v_spec['draft'],
                'loa': v_spec['loa'],
                'beam': v_spec['beam'],
                'port_draft_limit': port_spec['draft'],
                'port_max_loa': port_spec['max_loa'],
                'port_max_beam': port_spec['max_beam'],
                'compatible': check['compatible'],
                'draft_compatible': check['draft_compatible'],
                'loa_compatible': check['loa_compatible'],
                'beam_compatible': check['beam_compatible'],
                'reasons': check['reasons']
            }
            compatibility_matrix.append(entry)
            if check['compatible']:
                feasible_classes.append((v_class, v_spec))

        if not feasible_classes:
            # No vessel class can enter this port
            max_vessel = max(self.VESSEL_SPECS.items(), key=lambda x: x[1]['capacity'])
            alt_ports = self.get_alternative_ports_for_vessel(max_vessel[1]['draft'], c_dest)
            return {
                'vessel_type': None,
                'capacity': None,
                'draft': None,
                'suitability_score': 0.0,
                'error': f"No standard bulk vessel class can safely berth at {c_dest} (draft limit {port_spec['draft']}m, max LOA {port_spec['max_loa']}m).",
                'reasons': [f"{c_dest} physical constraints prohibit commercial bulk discharge without lightering."],
                'alternative_ports': [a['port'] for a in alt_ports],
                'alternative_port_details': alt_ports,
                'compatibility': compatibility_matrix,
                'single_voyage_sufficient': False,
                'voyages_required': 0,
                'voyage_allocations': []
            }

        # Check for single-voyage candidate (smallest feasible vessel that can carry the entire cargo)
        single_candidate = None
        for v_class, v_spec in sorted(feasible_classes, key=lambda x: x[1]['capacity']):
            if v_spec['capacity'] >= cargo:
                single_candidate = (v_class, v_spec)
                break

        if single_candidate:
            name, spec = single_candidate
            fit_ratio = cargo / spec['capacity']
            return {
                'vessel_type': name,
                'capacity': spec['capacity'],
                'draft': spec['draft'],
                'loa': spec['loa'],
                'beam': spec['beam'],
                'suitability_score': round(min(0.98, max(0.60, 0.65 + fit_ratio * 0.30)), 2),
                'single_voyage_sufficient': True,
                'voyages_required': 1,
                'multi_voyage': False,
                'voyage_allocations': [{'voyage': 1, 'cargo_mt': round(cargo, 0)}],
                'alternative_ports': [],
                'compatibility': compatibility_matrix,
                'reason': f"{name} ({spec['capacity']:,} MT capacity) can accommodate the entire {cargo:,.0f} MT shipment in 1 voyage within {c_dest} port dimensions.",
                'multi_voyage_note': f"Single voyage: SUFFICIENT ({cargo:,.0f} MT on 1 voyage)."
            }

        # Multiple voyages required: Select the largest feasible vessel class for this port
        largest_class, spec = max(feasible_classes, key=lambda x: x[1]['capacity'])
        v_cap = float(spec['capacity'])
        num_voyages = int(math.ceil(cargo / v_cap))

        allocations = []
        remaining = cargo
        for i in range(1, num_voyages + 1):
            voyage_cargo = min(remaining, v_cap)
            allocations.append({
                'voyage': i,
                'cargo_mt': round(voyage_cargo, 0),
                'vessel_class': largest_class,
                'capacity_utilization_pct': round((voyage_cargo / v_cap) * 100.0, 1)
            })
            remaining -= voyage_cargo

        alloc_desc = ', '.join([f"Voyage {a['voyage']}: {a['cargo_mt']:,.0f} MT" for a in allocations])
        
        # Offer alternative ports only when a Capesize (which cannot enter this port) could carry the
        # cargo in fewer voyages than the largest vessel that can.
        alt_ports = []
        capesize_spec = self.VESSEL_SPECS['Capesize']
        capesize_voyages = int(math.ceil(cargo / float(capesize_spec['capacity'])))
        if not any(v[0] == 'Capesize' for v in feasible_classes) and capesize_voyages < num_voyages:
            alt_ports = [a['port'] for a in self.get_alternative_ports_for_vessel(capesize_spec['draft'], c_dest)]

        return {
            'vessel_type': largest_class,
            'capacity': spec['capacity'],
            'draft': spec['draft'],
            'loa': spec['loa'],
            'beam': spec['beam'],
            'suitability_score': round(min(0.95, max(0.55, 0.60 + (cargo / (v_cap * num_voyages)) * 0.32)), 2),
            'single_voyage_sufficient': False,
            'voyages_required': num_voyages,
            'multi_voyage': True,
            'voyage_allocations': allocations,
            'error': None,
            'alternative_ports': alt_ports,
            'compatibility': compatibility_matrix,
            'reason': (
                f"{largest_class} is the maximum dimension vessel permissible at {c_dest} (draft limit {port_spec['draft']}m). "
                f"Cargo volume ({cargo:,.0f} MT) exceeds single-vessel capacity ({v_cap:,.0f} MT); {num_voyages} consecutive voyages are planned."
            ),
            'multi_voyage_note': f"Single voyage: NOT SUFFICIENT. Recommended: {num_voyages} voyages ({alloc_desc})."
        }

    @staticmethod
    def erlang_c(servers: int, offered_load: float) -> float:
        """
        Erlang-C: probability that an arriving vessel must wait in an M/M/c queue.
        servers = c berths, offered_load = a = lambda / mu (in Erlangs); requires a < c.
        """
        c = int(servers)
        a = float(offered_load)
        if c < 1 or a < 0 or a >= c:
            raise ValueError('Erlang-C requires servers >= 1 and 0 <= offered load < servers.')
        if a == 0:
            return 0.0
        term = 1.0          # a^k / k!
        series = 1.0        # sum_{k=0}^{c-1} a^k / k!
        for k in range(1, c):
            term *= a / k
            series += term
        top = term * a / c  # a^c / c!
        top = top * c / (c - a)
        return top / (series + top)

    @classmethod
    def availability_score(cls, assessment: Dict[str, Any]) -> float:
        """
        Shared 5-95 'port availability' score used by every API route: the modelled probability (%)
        that an arriving vessel finds a free berth without queueing (100 x (1 - Erlang-C)).
        Incompatible vessel/port pairs score 10.
        """
        if not assessment.get('is_compatible'):
            return 10.0
        raw = 100.0 - assessment['probability_of_waiting_percent']
        return round(max(5.0, min(95.0, raw)), 1)

    @classmethod
    def get_port_operational_assessment(cls, port_name: str, vessel_type: str = 'Panamax') -> Dict[str, Any]:
        """
        Berth congestion estimate from an M/M/c queue (Erlang-C) on the port's real berth count.

        Assumptions (explicit, overridable constants on this class):
          * c        = berth_count from data/port_specs.json
          * 1/mu     = mean berth turnaround (2.2 d at >=12 m draft ports, else 2.8 d)
          * rho      = ASSUMED_BERTH_UTILISATION (0.72) -> lambda = rho * c * mu
        No live arrival data exists, so results are MODELLED estimates, not observations.
        Raises ValueError for an unknown port or vessel class (no silent fallback).
        """
        c_port = cls.get_canonical_destination(port_name)
        p_spec = cls.PORT_SPECS.get(c_port)
        if p_spec is None:
            raise ValueError(f"Unknown port: '{port_name}'. Known ports: {', '.join(cls.PORT_SPECS)}.")
        v_spec = cls.VESSEL_SPECS.get(vessel_type)
        if v_spec is None:
            raise ValueError(f"Unknown vessel class: '{vessel_type}'. Known classes: {', '.join(cls.VESSEL_SPECS)}.")

        c = int(p_spec['berth_count'])
        draft_clearance = round(p_spec['draft'] - v_spec['draft'], 2)
        comp = cls.check_vessel_port_compatibility(v_spec, p_spec)

        service_days = cls.DEEPWATER_TURNAROUND_DAYS if p_spec['draft'] >= 12.0 else cls.STANDARD_TURNAROUND_DAYS
        rho = cls.ASSUMED_BERTH_UTILISATION
        mu = 1.0 / service_days                      # vessels per berth per day
        lam = rho * c * mu                           # arrivals per day
        offered_load = lam / mu                      # = rho * c Erlangs
        p_wait = cls.erlang_c(c, offered_load)
        wq_days = p_wait * service_days / (c * (1.0 - rho))    # mean wait of an arriving vessel
        wait_if_queued_days = service_days / (c * (1.0 - rho))  # mean wait given it must queue

        berth_occupancy_pct = round(rho * 100.0, 1)
        occupied = int(round(rho * c))

        p_wait_pct = round(p_wait * 100.0, 1)
        congestion_level = 'LOW' if p_wait < 0.25 else ('MEDIUM' if p_wait < 0.45 else 'HIGH')
        if not comp['compatible']:
            congestion_level = 'CRITICAL (INCOMPATIBLE)'

        return {
            'port': c_port,
            'vessel_type': vessel_type,
            'is_compatible': comp['compatible'],
            'draft_clearance_m': draft_clearance,
            'net_draft_clearance_m': comp.get('net_draft_headroom_m'),
            'berths_total': c,
            'berths_occupied': occupied,
            'berth_occupancy_percent': berth_occupancy_pct,
            'probability_of_waiting_percent': p_wait_pct,
            'estimated_waiting_days': round(wq_days, 2),
            'estimated_waiting_days_if_queued': round(wait_if_queued_days, 2),
            'congestion_level': congestion_level,
            'tidal_window_dependent': p_spec.get('tidal_restriction', False),
            'handling_facility': p_spec['handling_type'],
            'restrictions': p_spec['restrictions_note'],
            'rejection_reasons': comp['reasons'] if not comp['compatible'] else [],
            'queue_model': {
                'type': 'M/M/c (Erlang-C)',
                'servers_c': c,
                'mean_service_days': service_days,
                'assumed_utilisation_rho': rho,
                'arrival_rate_per_day': round(lam, 3),
                'offered_load_erlangs': round(offered_load, 2),
            },
            'methodology': (
                'M/M/c (Erlang-C) berth queue on the port\'s berth count with an ASSUMED 72% baseline '
                'utilisation and fixed mean turnaround; modelled estimate, not live port-call data.'
            ),
        }
