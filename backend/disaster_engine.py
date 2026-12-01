"""
FREIGHTWISE - Maritime Disaster & Emergency Contingency Response Engine
Simulates sudden maritime emergencies (cyclones, chokepoint closures, fuel shocks, port strikes)
and computes emergency rerouting, demurrage avoidance, and contingency economics.
"""

from typing import Dict, Any, List, Tuple

from port_constraint_engine import PortConstraintEngine
from sea_routes_data import canonical_origin_name, ORIGIN_PORTS
from optimization_engine import FreightOptimizer

# Baseline marine fuel price (USD / MT VLSFO) used when a scenario does not set
# its own. Matches FreightOptimizer default bunker price.
DEFAULT_VLSFO_USD_PER_MT = 620.0

DISASTER_SCENARIOS = {
    'cyclone_bay_of_bengal': {
        'id': 'cyclone_bay_of_bengal',
        'title': 'Bay of Bengal Severe Tropical Cyclone (Category 4)',
        'category': 'Natural Disaster / Severe Weather',
        'affected_ports': ['Paradip', 'Dhamra', 'Gopalpur'],
        'port_status': 'SUSPENDED_EMERGENCY_SHUTDOWN',
        'expected_closure_days': 6,
        'safe_alternate_ports': ['Gangavaram', 'Visakhapatnam', 'Sagar-Sandheads'],
        'default_alternate_port': 'Gangavaram',
        'added_distance_nm': 185,   # modelled extra distance to divert to the alternate port
        'risk_level': 'CRITICAL',
        'daily_demurrage_usd': 28000,
        'description': (
            'Severe tropical cyclone warning issued by IMD for North Bay of Bengal and Odisha coastline. '
            'Gale winds 110-130 km/h, storm surge 2.5m. Port operations, pilots and cargo discharge suspended. '
            'Vessels at anchor ordered to sea to prevent grounding.'
        ),
        'reroute_action': 'DIVERT_TO_DEEPWATER_BASIN',
        'legal_notice': 'Invoke Force Majeure (BIMCO / GENCON Clause 33) & Weather Working Days (WWD) suspension.',
        'checklist': [
            'Notify Port Authority of berth evacuation / ETA cancellation',
            'Declare Force Majeure to charterer and receiver under Charter Party',
            'Divert vessel south of 18°N toward Gangavaram natural deepwater basin',
            'Coordinate revised customs clearance & railway rake allocation at Gangavaram',
            'Monitor IMD coastal radar bulletins every 3 hours'
        ]
    },
    'red_sea_chokepoint': {
        'id': 'red_sea_chokepoint',
        'title': 'Red Sea / Bab-el-Mandeb Chokepoint Crisis',
        'category': 'Geopolitical / Chokepoint Blockade',
        'affected_routes': ['US Gulf → India (via Suez)', 'Brazil → India (via Suez)'],
        'affected_origins': ['United States', 'Brazil'],
        'safe_alternate_corridor': 'South Atlantic & Cape of Good Hope Deepwater Corridor',
        'added_distance_nm': 3350,
        'added_transit_days': 11.2,
        'risk_level': 'HIGH',
        'daily_demurrage_usd': 22000,
        'description': (
            'Armed conflict escalation / missile attacks in southern Red Sea and Bab-el-Mandeb. '
            'War-risk insurance premiums surged 300%. Maritime security advisory urges commercial bulkers '
            'to avoid Suez transit.'
        ),
        'reroute_action': 'REVISE_CORRIDOR_VIA_CAPE',
        'legal_notice': 'Invoke BIMCO Conwartime 2013 / Voywar 2013 for safe route detour.',
        'checklist': [
            'Switch navigation plan to Cape of Good Hope corridor south of South Africa',
            'Re-calculate bunker stem at Durban or Port Louis, Mauritius',
            'Issue revised laycan notice to receivers reflecting the added transit days',
            'Claim War Risk Insurance premium waiver via Cape routing'
        ]
    },
    'malacca_strait_closure': {
        'id': 'malacca_strait_closure',
        'title': 'Malacca Strait Tanker Collision & Channel Closure',
        'category': 'Maritime Accident / Navigation Blockade',
        'affected_routes': ['Russia Vostochny → India', 'Indonesia → India (Malacca)', 'Australia → India (Torres/Malacca)'],
        'affected_origins': ['Russia', 'Indonesia', 'Australia'],
        'safe_alternate_corridor': 'Lombok Strait Deepwater Corridor & Sunda Passage',
        'added_distance_nm': 480,
        'added_transit_days': 1.6,
        'risk_level': 'HIGH',
        'daily_demurrage_usd': 24000,
        'description': (
            'Ultra Large Crude Carrier collision in Phillip Channel (Singapore Strait) blocks main eastbound '
            'and westbound fairways. Salvage operations estimated at 5 to 7 days.'
        ),
        'reroute_action': 'DIVERT_VIA_LOMBOK_SUNDA',
        'legal_notice': 'Notify shipper of unavoidable maritime deviation under Hague-Visby Rules Art. IV(4).',
        'checklist': [
            'Reroute vessel southward into Makassar Strait and through Lombok Strait fairway',
            'Update vessel arrival notice at destination port with the revised ETA',
            'Inform P&I Club of course alteration',
            'Maintain safe clearance from Java shoal waters'
        ]
    },
    'bunker_fuel_shock': {
        'id': 'bunker_fuel_shock',
        'title': 'Global VLSFO Bunker Fuel Price Shock (+40% Spike)',
        'category': 'Macroeconomic / Energy Crisis',
        'affected_all_routes': True,
        'expected_closure_days': 0,      # no port closure: this is a price shock
        'slow_steam_speed_kn': 11.0,     # Super-Eco speed used for the slow-steaming comparison
        'bunker_spike_pct': 40,
        'old_vlsfo_usd': 620,
        'new_vlsfo_usd': 868,
        'risk_level': 'MEDIUM',
        'daily_demurrage_usd': 20000,
        'description': (
            'OPEC+ surprise production cut and refinery outages cause marine VLSFO bunker prices to surge from '
            '$620/MT to $868/MT within 72 hours, drastically increasing voyage operating costs.'
        ),
        'reroute_action': 'ECONOMIC_SLOW_STEAMING',
        'legal_notice': 'Execute BIMCO Slow Steaming Clause for Time and Voyage Charters.',
        'checklist': [
            'Reduce service speed to Super-Eco mode (see simulation for vessel-specific speed and burn)',
            'Voyage fuel expense falls despite the higher unit price (cubic speed-consumption law)',
            'Negotiate extended discharge laycan with receiver'
        ]
    },
    'berth_crane_breakdown': {
        'id': 'berth_crane_breakdown',
        'title': 'Major Unloader Failure & Gridlock at Haldia / Paradip',
        'category': 'Port Terminal / Mechanical Disaster',
        'affected_ports': ['Haldia', 'Paradip'],
        'port_status': 'SEVERE_BERTH_CONGESTION',
        'waiting_time_surge_days': 9,
        'default_alternate_port': 'Sagar-Sandheads',
        'risk_level': 'CRITICAL',
        'daily_demurrage_usd': 26000,
        'description': (
            'Structural failure of primary mobile continuous ship unloader at mechanized bulk berth. '
            'Vessel queue builds up to 14 bulkers. Pre-berthing waiting time exceeds 10 days.'
        ),
        'reroute_action': 'SAGAR_SANDHEADS_STS_LIGHTERING',
        'legal_notice': 'Exercise Right of Alternative Discharge Port under charter party laytime provisions.',
        'checklist': [
            'Direct vessel to Sagar Island / Sandheads deepwater anchorage (15.0m draft)',
            'Engage 2 twin-crane daughter barges for STS (Ship-to-Ship) lightering',
            'Offload part of the cargo at anchorage to reduce vessel draft for the river transit',
            'Vessel sails into river dock without waiting in main anchorage queue',
            'Avoids the pre-berthing queue delay (see demurrage figure in the simulation)'
        ]
    }
}


def _resolve_scope(scenario: Dict[str, Any], origin: str, destination: str) -> Tuple[bool, str]:
    """
    Decide whether the selected destination / origin route is hit by the scenario.
    Never defaults to True: a scenario only affects a voyage if it explicitly
    covers the selected port, the selected origin's route, or all routes.
    """
    title = scenario['title']
    if scenario.get('affected_all_routes'):
        return True, f'{title} applies to all routes.'

    checks: List[str] = []
    if 'affected_ports' in scenario:
        if destination in scenario['affected_ports']:
            return True, f"{destination} is one of the ports affected by this scenario."
        checks.append(f"{destination} is not among the affected ports ({', '.join(scenario['affected_ports'])})")

    if 'affected_origins' in scenario:
        if origin in scenario['affected_origins']:
            return True, f"The {origin} to India route passes through the affected corridor."
        checks.append(f"the {origin} route does not use the affected corridor ({', '.join(scenario['affected_origins'])} routes do)")

    if not checks:
        return False, 'Scenario defines no affected ports or routes.'
    return False, 'Not affected: ' + '; '.join(checks) + '.'


def simulate_disaster_scenario(
    disaster_id: str,
    origin: str = 'Australia',
    destination: str = 'Paradip',
    cargo_qty: float = 100000,
    vessel_type: str = 'Capesize',
    current_freight_rate: float = 85.0
) -> Dict[str, Any]:
    """
    Computes financial and routing impact of an emergency disaster scenario for the
    SELECTED vessel class, origin and destination.

    - is_affected is True only when the scenario really covers the selected
      destination port / origin route (or all routes).
    - Fuel cost comes from the selected vessel's speed and daily consumption
      (PortConstraintEngine.VESSEL_SPECS) and the scenario's bunker price.
    Raises ValueError for unknown scenario, vessel, origin or destination.
    """
    if disaster_id not in DISASTER_SCENARIOS:
        raise ValueError(f"Unknown disaster scenario '{disaster_id}'. Valid: {', '.join(DISASTER_SCENARIOS)}")
    scenario = DISASTER_SCENARIOS[disaster_id]

    vessel_spec = PortConstraintEngine.VESSEL_SPECS.get(vessel_type)
    if not vessel_spec:
        raise ValueError(f"Unknown vessel type '{vessel_type}'. Valid: {', '.join(PortConstraintEngine.VESSEL_SPECS)}")

    canon_dest = PortConstraintEngine.get_canonical_destination(destination)
    if canon_dest not in PortConstraintEngine.PORT_SPECS:
        raise ValueError(f"Unknown destination port '{destination}'.")
    canon_origin = canonical_origin_name(origin)
    if canon_origin not in ORIGIN_PORTS:
        raise ValueError(f"Unknown origin '{origin}'.")

    speed_kn = float(vessel_spec['speed'])
    daily_fuel_mt = float(vessel_spec['daily_fuel'])
    bunker_price = float(scenario.get('new_vlsfo_usd', DEFAULT_VLSFO_USD_PER_MT))

    is_affected, impact_reason = _resolve_scope(scenario, canon_origin, canon_dest)
    alt_port = scenario.get('default_alternate_port', canon_dest)

    base = {
        'scenario': scenario,
        'is_affected': is_affected,
        'impact_reason': impact_reason,
        'origin': origin,
        'current_destination': canon_dest,
        'cargo_qty': cargo_qty,
        'vessel_type': vessel_type,
        'vessel_speed_kn': speed_kn,
        'vessel_daily_fuel_mt': daily_fuel_mt,
        'bunker_price_usd_per_mt': bunker_price,
        'data_provenance': 'SCENARIO_SIMULATION',
    }

    if not is_affected:
        base.update({
            'recommended_alternate_port': canon_dest,
            'closure_or_delay_days': 0,
            'demurrage_risk_usd': 0.0,
            'detour_additional_nm': 0.0,
            'detour_additional_days': 0.0,
            'detour_cost_usd': 0.0,
            'net_benefit_usd': 0.0,
            'is_economically_favorable': False,
            'recommended_action': 'NO_ACTION_REQUIRED',
            'legal_notice': None,
            'checklist': [],
            'assumptions_note': 'Selected voyage is outside the scenario scope; no disruption cost applied.',
        })
        return base

    daily_demurrage = scenario.get('daily_demurrage_usd', 25000)
    closure_days = scenario.get('expected_closure_days', scenario.get('waiting_time_surge_days', 4))
    demurrage_risk_usd = round(closure_days * daily_demurrage, 2)

    checklist = list(scenario.get('checklist', []))

    if 'slow_steam_speed_kn' in scenario:
        # Fuel-price shock: compare normal vs slow steaming on the selected route.
        # Burn scales with speed^3 (standard displacement-hull approximation).
        target_kn = float(scenario['slow_steam_speed_kn'])
        dist_nm = FreightOptimizer.get_route_distance(canon_origin, canon_dest)
        base_days = dist_nm / (speed_kn * 24.0)
        slow_days = dist_nm / (target_kn * 24.0)
        slow_burn_mt = daily_fuel_mt * (target_kn / speed_kn) ** 3
        normal_cost = base_days * daily_fuel_mt * bunker_price
        slow_cost = slow_days * slow_burn_mt * bunker_price
        added_nm = 0.0
        added_days = round(slow_days - base_days, 1)
        detour_fuel_cost = round(slow_cost - normal_cost, 2)   # negative = fuel saved
        saved = normal_cost - slow_cost
        checklist = [
            f"Reduce service speed from {speed_kn:.1f} knots to {target_kn:.1f} knots (Super-Eco mode)",
            f"Daily fuel consumption drops from {daily_fuel_mt:.0f} MT/day to {slow_burn_mt:.0f} MT/day "
            f"({(slow_burn_mt / daily_fuel_mt - 1) * 100:.0f}%)",
            f"Voyage fuel expense on {dist_nm:,.0f} NM changes by -${saved:,.0f} at ${bunker_price:,.0f}/MT "
            f"(+{added_days} sailing days)",
            'Negotiate extended discharge laycan with receiver',
        ]
        assumptions = (f"Slow-steaming comparison for {vessel_type}: {speed_kn:.1f} kn / {daily_fuel_mt:.0f} MT/day "
                       f"vs {target_kn:.1f} kn (cubic law) at ${bunker_price:,.0f}/MT. Extra hire cost of the added "
                       f"sailing days is not included.")
    else:
        # Detour: extra distance at the selected vessel's own speed and fuel burn.
        added_nm = float(scenario.get('added_distance_nm', 0.0))
        added_days = round(added_nm / (speed_kn * 24.0), 1) if added_nm > 0 else 0.0
        detour_fuel_cost = round((added_nm / (speed_kn * 24.0)) * daily_fuel_mt * bunker_price, 2)
        assumptions = (f"Detour fuel = {added_nm:,.0f} NM / ({speed_kn:.1f} kn x 24) days x {daily_fuel_mt:.0f} MT/day "
                       f"x ${bunker_price:,.0f}/MT for a {vessel_type}.")

    net_savings_usd = round(demurrage_risk_usd - detour_fuel_cost, 2)

    alt_check = PortConstraintEngine.check_vessel_port_compatibility(vessel_type, alt_port)

    base.update({
        'recommended_alternate_port': alt_port,
        'alternate_port_compatible': bool(alt_check.get('compatible')),
        'alternate_port_notes': alt_check.get('reasons', []),
        'closure_or_delay_days': closure_days,
        'demurrage_risk_usd': demurrage_risk_usd,
        'detour_additional_nm': added_nm,
        'detour_additional_days': added_days,
        'detour_cost_usd': detour_fuel_cost,
        'net_benefit_usd': net_savings_usd,
        'is_economically_favorable': bool(net_savings_usd > 0),
        'recommended_action': scenario.get('reroute_action'),
        'legal_notice': scenario.get('legal_notice'),
        'checklist': checklist,
        'assumptions_note': assumptions,
    })
    return base
