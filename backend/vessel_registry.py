"""
FREIGHTWISE - Prototype Vessel Registry & Availability Engine
Tracks individual bulk vessels with detailed technical specifications:
DWT, capacity, draft, LOA, beam, home region, and availability schedules.
Evaluates physical port compatibility and date availability.
"""

from typing import Dict, Any, Optional
import math
import pandas as pd
from sea_routes_data import DESTINATION_PORTS, canonical_dest_name
from port_constraint_engine import PortConstraintEngine

# Prototype Vessel Registry (24 realistic bulk carriers across all 4 standard classes)
PROTOTYPE_VESSEL_FLEET = [
    # Capesize (DWT 170,000 - 185,000 MT, Draft 12.5 - 14.5m, LOA ~290 - 300m, Beam ~45m)
    {
        "name": "MV Pacific Trader",
        "imo": "9891023",
        "type": "Capesize",
        "dwt": 182000,
        "capacity": 180000,
        "draft": 12.5,
        "loa": 292.0,
        "beam": 45.0,
        "speed_knots": 13.0,
        "current_region": "Australia / Pacific",
        "current_port": "Newcastle",
        "available_from": "2026-09-10",
        "available_until": "2026-10-15",
        "status": "Available"
    },
    {
        "name": "MV Eastern Horizon",
        "imo": "9804418",
        "type": "Capesize",
        "dwt": 180000,
        "capacity": 178000,
        "draft": 12.5,
        "loa": 289.0,
        "beam": 45.0,
        "speed_knots": 12.8,
        "current_region": "Australia / Pacific",
        "current_port": "Gladstone",
        "available_from": "2026-09-01",
        "available_until": "2026-09-25",
        "status": "Available"
    },
    {
        "name": "MV Southern Cross",
        "imo": "9798814",
        "type": "Capesize",
        "dwt": 185000,
        "capacity": 182000,
        "draft": 13.0,
        "loa": 295.0,
        "beam": 45.0,
        "speed_knots": 13.2,
        "current_region": "Australia / Pacific",
        "current_port": "Brisbane",
        "available_from": "2026-10-01",
        "available_until": "2026-11-10",
        "status": "Available"
    },
    {
        "name": "MV Iron Pioneer",
        "imo": "9852341",
        "type": "Capesize",
        "dwt": 180000,
        "capacity": 175000,
        "draft": 12.5,
        "loa": 290.0,
        "beam": 45.0,
        "speed_knots": 12.5,
        "current_region": "South Atlantic",
        "current_port": "Tubarão",
        "available_from": "2026-09-15",
        "available_until": "2026-10-20",
        "status": "Available"
    },
    {
        "name": "MV Cape Endurance",
        "imo": "9781190",
        "type": "Capesize",
        "dwt": 178000,
        "capacity": 175000,
        "draft": 12.8,
        "loa": 292.0,
        "beam": 45.0,
        "speed_knots": 13.0,
        "current_region": "Far East Russia",
        "current_port": "Vostochny",
        "available_from": "2026-09-05",
        "available_until": "2026-09-28",
        "status": "Available"
    },
    {
        "name": "MV Titan Bulk",
        "imo": "9845520",
        "type": "Capesize",
        "dwt": 182000,
        "capacity": 180000,
        "draft": 13.2,
        "loa": 295.0,
        "beam": 45.0,
        "speed_knots": 12.7,
        "current_region": "Singapore Fairway",
        "current_port": "Singapore",
        "available_from": "2026-08-20",
        "available_until": "2026-09-18",
        "status": "On Charter"
    },

    # Panamax / Kamsarmax (DWT 75,000 - 82,000 MT, Draft 11.0 - 11.5m, LOA ~225 - 230m, Beam ~32.2m)
    {
        "name": "MV Eastern Pearl",
        "imo": "9812456",
        "type": "Panamax",
        "dwt": 82000,
        "capacity": 80000,
        "draft": 11.0,
        "loa": 229.0,
        "beam": 32.2,
        "speed_knots": 13.5,
        "current_region": "Indian Ocean",
        "current_port": "Kochi",
        "available_from": "2026-09-15",
        "available_until": "2026-10-30",
        "status": "Available"
    },
    {
        "name": "MV Coral Dawn",
        "imo": "9754421",
        "type": "Panamax",
        "dwt": 80000,
        "capacity": 78000,
        "draft": 11.0,
        "loa": 225.0,
        "beam": 32.2,
        "speed_knots": 13.0,
        "current_region": "Southeast Asia",
        "current_port": "Jakarta",
        "available_from": "2026-09-08",
        "available_until": "2026-09-29",
        "status": "Available"
    },
    {
        "name": "MV Ocean Falcon",
        "imo": "9864102",
        "type": "Panamax",
        "dwt": 82000,
        "capacity": 80000,
        "draft": 11.0,
        "loa": 229.0,
        "beam": 32.2,
        "speed_knots": 13.4,
        "current_region": "Southeast Asia",
        "current_port": "Singapore",
        "available_from": "2026-09-12",
        "available_until": "2026-10-18",
        "status": "Available"
    },
    {
        "name": "MV Baltic Ambition",
        "imo": "9794401",
        "type": "Panamax",
        "dwt": 79000,
        "capacity": 77000,
        "draft": 11.2,
        "loa": 225.0,
        "beam": 32.2,
        "speed_knots": 12.8,
        "current_region": "Far East Russia",
        "current_port": "Vostochny",
        "available_from": "2026-09-18",
        "available_until": "2026-10-25",
        "status": "Available"
    },
    {
        "name": "MV Gulf Trader",
        "imo": "9832290",
        "type": "Panamax",
        "dwt": 81000,
        "capacity": 80000,
        "draft": 11.0,
        "loa": 228.0,
        "beam": 32.2,
        "speed_knots": 13.2,
        "current_region": "US Gulf",
        "current_port": "New Orleans",
        "available_from": "2026-09-10",
        "available_until": "2026-10-15",
        "status": "Available"
    },
    {
        "name": "MV Atlantic Voyager",
        "imo": "9773120",
        "type": "Panamax",
        "dwt": 80000,
        "capacity": 78000,
        "draft": 11.0,
        "loa": 225.0,
        "beam": 32.2,
        "speed_knots": 13.0,
        "current_region": "US Gulf",
        "current_port": "Mobile",
        "available_from": "2026-09-01",
        "available_until": "2026-09-20",
        "status": "Under Maintenance"
    },

    # Supramax / Ultramax (DWT 55,000 - 64,000 MT, Draft 9.5 - 10.2m, LOA ~190 - 200m, Beam ~32.2m)
    {
        "name": "MV Ocean Star",
        "imo": "9876543",
        "type": "Supramax",
        "dwt": 60000,
        "capacity": 58000,
        "draft": 9.5,
        "loa": 199.0,
        "beam": 32.2,
        "speed_knots": 13.0,
        "current_region": "Southeast Asia",
        "current_port": "Singapore",
        "available_from": "2026-09-14",
        "available_until": "2026-10-25",
        "status": "Available"
    },
    {
        "name": "MV Meridian Bulk",
        "imo": "9837710",
        "type": "Supramax",
        "dwt": 58000,
        "capacity": 56000,
        "draft": 9.5,
        "loa": 190.0,
        "beam": 32.2,
        "speed_knots": 12.6,
        "current_region": "East Africa",
        "current_port": "Maputo",
        "available_from": "2026-09-10",
        "available_until": "2026-10-10",
        "status": "Available"
    },
    {
        "name": "MV Delta Trader",
        "imo": "9826501",
        "type": "Supramax",
        "dwt": 60000,
        "capacity": 58000,
        "draft": 9.5,
        "loa": 198.0,
        "beam": 32.2,
        "speed_knots": 12.8,
        "current_region": "South Africa",
        "current_port": "Durban",
        "available_from": "2026-09-16",
        "available_until": "2026-10-31",
        "status": "Available"
    },
    {
        "name": "MV Nacala Breeze",
        "imo": "9841103",
        "type": "Supramax",
        "dwt": 57000,
        "capacity": 55000,
        "draft": 9.5,
        "loa": 190.0,
        "beam": 32.2,
        "speed_knots": 12.5,
        "current_region": "East Africa",
        "current_port": "Nacala",
        "available_from": "2026-09-12",
        "available_until": "2026-10-05",
        "status": "Available"
    },
    {
        "name": "MV Java Explorer",
        "imo": "9792248",
        "type": "Supramax",
        "dwt": 59000,
        "capacity": 57000,
        "draft": 9.6,
        "loa": 195.0,
        "beam": 32.2,
        "speed_knots": 13.0,
        "current_region": "Indonesia",
        "current_port": "Balikpapan",
        "available_from": "2026-09-15",
        "available_until": "2026-10-20",
        "status": "Available"
    },
    {
        "name": "MV Samarinda Glory",
        "imo": "9768819",
        "type": "Supramax",
        "dwt": 58000,
        "capacity": 56000,
        "draft": 9.5,
        "loa": 190.0,
        "beam": 32.2,
        "speed_knots": 12.5,
        "current_region": "Indonesia",
        "current_port": "Samarinda",
        "available_from": "2026-08-25",
        "available_until": "2026-09-18",
        "status": "On Charter"
    },

    # Handysize (DWT 32,000 - 38,000 MT, Draft 8.5 - 9.0m, LOA ~175 - 185m, Beam ~28 - 30m)
    {
        "name": "MV Bay Runner",
        "imo": "9765312",
        "type": "Handysize",
        "dwt": 37000,
        "capacity": 35000,
        "draft": 8.5,
        "loa": 180.0,
        "beam": 28.5,
        "speed_knots": 12.5,
        "current_region": "South Asia",
        "current_port": "Colombo",
        "available_from": "2026-09-05",
        "available_until": "2026-10-15",
        "status": "Available"
    },
    {
        "name": "MV Bay Express",
        "imo": "9742215",
        "type": "Handysize",
        "dwt": 36000,
        "capacity": 34000,
        "draft": 8.5,
        "loa": 178.0,
        "beam": 28.0,
        "speed_knots": 12.2,
        "current_region": "East Coast India",
        "current_port": "Chennai",
        "available_from": "2026-09-10",
        "available_until": "2026-10-05",
        "status": "Available"
    },
    {
        "name": "MV Coastal Grace",
        "imo": "9713308",
        "type": "Handysize",
        "dwt": 35000,
        "capacity": 33000,
        "draft": 8.5,
        "loa": 175.0,
        "beam": 28.0,
        "speed_knots": 12.0,
        "current_region": "East Coast India",
        "current_port": "Visakhapatnam",
        "available_from": "2026-09-18",
        "available_until": "2026-10-28",
        "status": "Available"
    },
    {
        "name": "MV Andaman Wave",
        "imo": "9734491",
        "type": "Handysize",
        "dwt": 37000,
        "capacity": 35000,
        "draft": 8.5,
        "loa": 180.0,
        "beam": 28.5,
        "speed_knots": 12.4,
        "current_region": "Andaman Sea",
        "current_port": "Port Blair",
        "available_from": "2026-09-12",
        "available_until": "2026-10-20",
        "status": "Available"
    },
    {
        "name": "MV Bengal Spirit",
        "imo": "9758832",
        "type": "Handysize",
        "dwt": 36000,
        "capacity": 34000,
        "draft": 8.5,
        "loa": 177.0,
        "beam": 28.0,
        "speed_knots": 12.0,
        "current_region": "East Coast India",
        "current_port": "Paradip",
        "available_from": "2026-09-08",
        "available_until": "2026-09-30",
        "status": "Available"
    },
    {
        "name": "MV Sunda Navigator",
        "imo": "9721155",
        "type": "Handysize",
        "dwt": 35000,
        "capacity": 33000,
        "draft": 8.5,
        "loa": 175.0,
        "beam": 28.0,
        "speed_knots": 12.2,
        "current_region": "Indonesia",
        "current_port": "Jakarta",
        "available_from": "2026-09-01",
        "available_until": "2026-09-22",
        "status": "Under Maintenance"
    }
]


def check_vessel_schedule(vessel: Dict[str, Any], target_date: pd.Timestamp) -> Dict[str, Any]:
    """
    Determines date-specific availability for a vessel based on its defined window
    and deterministic 14-day voyage rotation.
    """
    avail_from = pd.Timestamp(vessel['available_from']).normalize()
    avail_until = pd.Timestamp(vessel['available_until']).normalize()

    # Outside the booking window
    if target_date < avail_from or target_date > avail_until:
        return {
            'is_available': False,
            'status': 'Window Closed',
            'reason': f"Selected date {target_date.strftime('%Y-%m-%d')} is outside availability window ({vessel['available_from']} to {vessel['available_until']})."
        }

    # If static status is maintenance or on charter
    if vessel.get('status') == 'Under Maintenance':
        return {
            'is_available': False,
            'status': 'Under Maintenance',
            'reason': 'Vessel is currently undergoing scheduled drydock maintenance.'
        }

    # Deterministic rotational schedule (e.g. 14-day charter cycle)
    seed = sum(ord(c) for c in vessel['imo'])
    cycle_day = (target_date.dayofyear + target_date.year * 3 + seed) % 14
    if cycle_day in (0, 1):
        return {
            'is_available': False,
            'status': 'Under Maintenance',
            'reason': 'Vessel is scheduled for routine port maintenance on this date.'
        }
    if cycle_day in (2, 3, 4, 5):
        return {
            'is_available': False,
            'status': 'On Charter',
            'reason': 'Vessel is committed on active time charter on this date.'
        }

    return {
        'is_available': True,
        'status': 'Available',
        'reason': f"Vessel is open and ready for charter at {vessel['current_port']}."
    }


def evaluate_port_compatibility(vessel: Dict[str, Any], destination_key: Optional[str]) -> Dict[str, Any]:
    """
    Evaluates physical compatibility of the vessel with the destination port:
    Loaded draft vs port allowable draft, LOA vs berth length, Beam vs port limits.
    """
    if not destination_key:
        return {
            'compatible': True,
            'destination': None,
            'reason': 'No destination specified; general compatibility assumed.'
        }

    dest_norm = canonical_dest_name(destination_key)
    dest_spec = DESTINATION_PORTS.get(dest_norm)

    if not dest_spec:
        return {
            'compatible': True,
            'destination': destination_key,
            'reason': 'Port specifications unavailable.'
        }

    port_draft = float(dest_spec.get('draft', 12.5))
    port_max_loa = float(dest_spec.get('max_loa', 300.0))
    port_max_beam = float(dest_spec.get('max_beam', 45.0))

    vessel_draft = float(vessel.get('draft', 10.0))
    vessel_loa = float(vessel.get('loa', 200.0))
    vessel_beam = float(vessel.get('beam', 32.0))

    reasons = []
    is_compatible = True

    # Same rule as PortConstraintEngine: the UKC margin is subtracted from the port draft.
    ukc_margin = PortConstraintEngine.DEFAULT_UKC_MARGIN_M
    available_draft = port_draft - ukc_margin
    if vessel_draft > available_draft + PortConstraintEngine._EPS:
        is_compatible = False
        reasons.append(
            f"Vessel draft ({vessel_draft:.1f}m) exceeds {dest_spec['port']} available draft "
            f"({available_draft:.1f}m = {port_draft:.1f}m maximum permissible draft - {ukc_margin:.1f}m UKC margin)."
        )

    if vessel_loa > port_max_loa:
        is_compatible = False
        reasons.append(f"Vessel LOA ({vessel_loa:.1f}m) exceeds {dest_spec['port']} maximum berth length ({port_max_loa:.1f}m).")

    if vessel_beam > port_max_beam:
        is_compatible = False
        reasons.append(f"Vessel beam ({vessel_beam:.1f}m) exceeds {dest_spec['port']} fairway/beam limit ({port_max_beam:.1f}m).")

    return {
        'compatible': is_compatible,
        'destination': dest_norm,
        'port_name': dest_spec['port'],
        'port_draft_limit': port_draft,
        'port_max_loa': port_max_loa,
        'port_max_beam': port_max_beam,
        'vessel_draft': vessel_draft,
        'vessel_loa': vessel_loa,
        'vessel_beam': vessel_beam,
        'available_draft_m': round(available_draft, 2),
        'ukc_margin_evaluated_m': ukc_margin,
        'draft_headroom_m': round(port_draft - vessel_draft, 2),
        'net_draft_headroom_m': round(available_draft - vessel_draft, 2),
        'reason': '; '.join(reasons) if reasons else f"Physically compatible with {dest_spec['port']} (draft headroom: {port_draft - vessel_draft:.1f}m)."
    }


def search_and_evaluate_fleet(
    target_date_str: str,
    vessel_query: Optional[str] = None,
    vessel_type: Optional[str] = None,
    destination: Optional[str] = None,
    cargo_qty: Optional[float] = None
) -> Dict[str, Any]:
    """
    Complete vessel availability and compatibility search.
    Handles particular vessel search (Name/IMO) and full date-based fleet querying.
    Distinguishes the 5 distinct evaluation outcomes (A, B, C, D, E).
    """
    try:
        target_date = pd.Timestamp(target_date_str).normalize()
    except Exception:
        target_date = pd.Timestamp.today().normalize()

    q = str(vessel_query or '').strip().lower()

    # Search for specific vessel
    found_vessels = []
    if q:
        for v in PROTOTYPE_VESSEL_FLEET:
            if q == v['imo'].lower() or q == v['name'].lower() or q in v['name'].lower():
                found_vessels.append(v)

    # Process all vessels for the date list
    all_evaluated = []
    for v in PROTOTYPE_VESSEL_FLEET:
        # Type filter
        if vessel_type and v['type'].lower() != str(vessel_type).strip().lower():
            continue

        sched = check_vessel_schedule(v, target_date)
        compat = evaluate_port_compatibility(v, destination)

        # Multi-voyage calculation for this vessel against requested cargo
        voyages = 1
        multi_voyage = False
        voyage_allocations = []
        if cargo_qty and cargo_qty > 0:
            v_cap = float(v['capacity'])
            if cargo_qty > v_cap:
                multi_voyage = True
                voyages = int(math.ceil(cargo_qty / v_cap))
                rem = cargo_qty
                for voy_num in range(1, voyages + 1):
                    alloc = min(v_cap, rem)
                    voyage_allocations.append({'voyage': voy_num, 'cargo_mt': round(alloc, 0)})
                    rem -= alloc
            else:
                voyage_allocations = [{'voyage': 1, 'cargo_mt': round(cargo_qty, 0)}]

        record = {
            'name': v['name'],
            'imo': v['imo'],
            'type': v['type'],
            'dwt': v['dwt'],
            'capacity': v['capacity'],
            'draft': v['draft'],
            'loa': v['loa'],
            'beam': v['beam'],
            'speed_knots': v['speed_knots'],
            'current_region': v['current_region'],
            'current_port': v['current_port'],
            'available_from': v['available_from'],
            'available_until': v['available_until'],
            'status': sched['status'],
            'is_available': sched['is_available'],
            'availability_reason': sched['reason'],
            'port_compatible': compat['compatible'],
            'compatibility_reason': compat['reason'],
            'draft_headroom_m': compat.get('draft_headroom_m', 0),
            'eligible': sched['is_available'] and compat['compatible'],
            'voyages_required': voyages,
            'multi_voyage': multi_voyage,
            'voyage_allocations': voyage_allocations,
        }
        all_evaluated.append(record)

    # Particular vessel verdict (Outcomes A, B, C, D, E)
    particular_verdict = None
    if q:
        if not found_vessels:
            # Outcome C: Vessel NOT found
            particular_verdict = {
                'outcome_code': 'C',
                'title': 'NOT FOUND',
                'badge': 'NOT_FOUND',
                'tone': 'coral',
                'vessel_found': False,
                'is_available': False,
                'is_compatible': False,
                'message': f"No vessel matching '{vessel_query}' exists in the prototype registry.",
                'detail': "Please verify the vessel name or 7-digit IMO number, or browse the available fleet below."
            }
        else:
            best_v = found_vessels[0]
            sched = check_vessel_schedule(best_v, target_date)
            compat = evaluate_port_compatibility(best_v, destination)

            is_avail = sched['is_available']
            is_comp = compat['compatible']

            if not is_avail:
                # Outcome B: Found + NOT available on selected date
                particular_verdict = {
                    'outcome_code': 'B',
                    'title': 'FOUND · NOT AVAILABLE ON SELECTED DATE',
                    'badge': 'NOT_AVAILABLE',
                    'tone': 'amber',
                    'vessel_found': True,
                    'is_available': False,
                    'is_compatible': is_comp,
                    'vessel': best_v,
                    'booking_date': target_date.strftime('%Y-%m-%d'),
                    'message': f"{best_v['name']} (IMO {best_v['imo']}) was found, but is NOT available on {target_date.strftime('%d %b %Y')}.",
                    'reason': sched['reason'],
                    'detail': f"Operating status: {sched['status']}. Available window: {best_v['available_from']} to {best_v['available_until']}."
                }
            elif is_avail and not is_comp:
                # Outcome D: Available but NOT compatible with port
                particular_verdict = {
                    'outcome_code': 'D',
                    'title': 'AVAILABLE BUT INCOMPATIBLE WITH PORT',
                    'badge': 'INCOMPATIBLE',
                    'tone': 'coral',
                    'vessel_found': True,
                    'is_available': True,
                    'is_compatible': False,
                    'vessel': best_v,
                    'booking_date': target_date.strftime('%Y-%m-%d'),
                    'message': f"{best_v['name']} is AVAILABLE on {target_date.strftime('%d %b %Y')}, but INCOMPATIBLE with destination port {compat['destination']}.",
                    'reason': compat['reason'],
                    'detail': f"Vessel draft {best_v['draft']}m exceeds port limit of {compat.get('port_draft_limit')}m. Recommend lightering or alternative discharge port."
                }
            else:
                # Outcome E / A: Found, Available AND Compatible
                particular_verdict = {
                    'outcome_code': 'E',
                    'title': 'FOUND · AVAILABLE AND COMPATIBLE',
                    'badge': 'AVAILABLE_COMPATIBLE',
                    'tone': 'cyan',
                    'vessel_found': True,
                    'is_available': True,
                    'is_compatible': True,
                    'vessel': best_v,
                    'booking_date': target_date.strftime('%Y-%m-%d'),
                    'message': f"FOUND & AVAILABLE: {best_v['name']} (IMO {best_v['imo']}, {best_v['type']}) is available on {target_date.strftime('%d %b %Y')} and 100% physically compatible with {compat['destination']}.",
                    'reason': f"Open at {best_v['current_port']}. {compat['reason']}",
                    'detail': f"Capacity: {best_v['capacity']:,} MT · Draft: {best_v['draft']}m · LOA: {best_v['loa']}m."
                }

    available_vessels = [v for v in all_evaluated if v['is_available']]
    eligible_vessels = [v for v in all_evaluated if v['eligible']]

    return {
        'booking_date': target_date.strftime('%Y-%m-%d'),
        'booking_date_display': target_date.strftime('%d %b %Y'),
        'destination': canonical_dest_name(destination) if destination else None,
        'cargo_qty': cargo_qty,
        'total_fleet_count': len(PROTOTYPE_VESSEL_FLEET),
        'queried_count': len(all_evaluated),
        'available_count': len(available_vessels),
        'eligible_count': len(eligible_vessels),
        'particular_verdict': particular_verdict,
        'vessels': all_evaluated,
        'available_vessels': available_vessels,
        'eligible_vessels': eligible_vessels,
        'registry_classification': 'Prototype Vessel Registry',
        'disclaimer': 'Prototype Vessel Registry — Structured vessel records with deterministic schedules. Replace with live AIS/broker feed for commercial operations.'
    }
