"""
FREIGHTWISE - Vessel & Port Selection Optimization Engine
Multi-Criteria Decision Analysis (MCDA) and Constraint Satisfaction for Dry Bulk Procurement.

Evaluates:
1. Physical Feasibility: Strict draft, LOA, and beam constraint boundaries.
2. Voyage Economics: Ocean distance, steaming days, bunker consumption, port dues, total landed cost.
3. Multi-Voyage Planning: Parcel capacity allocation and consecutive turnaround cycles.
4. Operational Risk: Port congestion queue, draft safety headroom, weather sensitivity.
5. Configurable Priorities:
   - BALANCED (45% Cost, 30% Duration, 25% Risk)
   - LOWEST_COST (70% Cost, 15% Duration, 15% Risk)
   - SHORTEST_DURATION (20% Cost, 60% Duration, 20% Risk)
   - LOWEST_RISK (20% Cost, 20% Duration, 60% Risk)

Never recommends physically incompatible combinations.
Produces transparent, explainable trade-off comparisons without fabricated metrics.
"""

import math
from typing import Dict, Any
from port_constraint_engine import PortConstraintEngine
from sea_routes_data import (
    DESTINATION_PORTS,
    BASE_CORRIDORS,
    calculate_path_distance_nm,
    canonical_origin_name,
    canonical_dest_name,
)

class FreightOptimizer:
    """
    Maritime bulk logistics optimizer for vessel allocation and port routing.
    """

    PRIORITY_WEIGHTS = {
        'BALANCED': {'cost': 0.45, 'time': 0.30, 'risk': 0.25},
        'LOWEST_COST': {'cost': 0.70, 'time': 0.15, 'risk': 0.15},
        'SHORTEST_DURATION': {'cost': 0.20, 'time': 0.60, 'risk': 0.20},
        'LOWEST_RISK': {'cost': 0.20, 'time': 0.20, 'risk': 0.60}
    }

    # Port tariff and handling cost estimate ($ per metric tonne)
    PORT_TARIFF_PER_MT = {
        'Paradip': 3.20,
        'Visakhapatnam': 3.50,
        'Gangavaram': 3.80,
        'Gopalpur': 2.90,
        'Dhamra': 3.60,
        'Sagar-Sandheads': 4.20, # Higher due to offshore lightering STS barges
        'Haldia': 3.40
    }

    # Benchmark freight rate factors by vessel class (ratio relative to Panamax benchmark)
    CLASS_RATE_FACTORS = {
        'Capesize': 0.88,   # High volume economy of scale
        'Panamax': 1.00,    # Benchmark index
        'Supramax': 1.14,   # Geared premium
        'Handysize': 1.28   # Small parcel premium
    }

    @classmethod
    def get_route_distance(cls, origin: str, destination: str) -> float:
        """Calculate nautical mile transit distance between origin and destination."""
        norm_orig = canonical_origin_name(origin)
        norm_dest = canonical_dest_name(destination)

        corridors = BASE_CORRIDORS.get(norm_orig, BASE_CORRIDORS.get('Australia'))
        dest_spec = DESTINATION_PORTS.get(norm_dest, DESTINATION_PORTS.get('Paradip'))

        primary = corridors[0]
        waypoints = [wp[:] for wp in primary['waypoints']] + [[dest_spec['lat'], dest_spec['lon']]]
        return calculate_path_distance_nm(waypoints)

    @classmethod
    def optimize_shipment(
        cls,
        origin: str,
        destination: str,
        cargo_qty: float,
        cargo_type: str = 'Coking Coal',
        priority: str = 'BALANCED',
        benchmark_freight_rate: float = 24.50,
        bunker_price_usd: float = 620.0,
        allow_alternative_ports: bool = True
    ) -> Dict[str, Any]:
        """
        Run multi-criteria optimization across all vessel classes and destination ports.
        """
        norm_orig = canonical_origin_name(origin)
        target_dest = canonical_dest_name(destination)
        cargo = max(1000.0, float(cargo_qty))
        priority_key = priority.upper() if priority and priority.upper() in cls.PRIORITY_WEIGHTS else 'BALANCED'
        weights = cls.PRIORITY_WEIGHTS[priority_key]

        ports_to_evaluate = [target_dest]
        if allow_alternative_ports:
            for p in PortConstraintEngine.PORT_SPECS.keys():
                if p != target_dest and p not in ports_to_evaluate:
                    ports_to_evaluate.append(p)

        candidates = []
        rejected_options = []

        for p_name in ports_to_evaluate:
            p_spec = PortConstraintEngine.PORT_SPECS[p_name]
            dist_nm = cls.get_route_distance(norm_orig, p_name)

            for v_name, v_spec in PortConstraintEngine.VESSEL_SPECS.items():
                comp = PortConstraintEngine.check_vessel_port_compatibility(v_spec, p_spec)
                
                if not comp['compatible']:
                    rejected_options.append({
                        'port': p_name,
                        'vessel_type': v_name,
                        'is_target_port': (p_name == target_dest),
                        'reasons': comp['reasons']
                    })
                    continue

                # Feasible Candidate: Calculate economics and logistics
                v_cap = float(v_spec['capacity'])
                speed = float(v_spec['speed'])
                daily_fuel = float(v_spec['daily_fuel'])
                
                # Number of voyages required
                voyages = int(math.ceil(cargo / v_cap))
                
                # Transit timing
                sea_hours = dist_nm / max(speed, 8.0)
                sea_days_one_way = sea_hours / 24.0
                
                # Port turnaround & queuing
                queue_assessment = PortConstraintEngine.get_port_operational_assessment(p_name, v_name)
                port_days = 2.0 + queue_assessment['estimated_waiting_days']
                
                # Ballast return leg days (for consecutive voyages)
                single_cycle_days = (sea_days_one_way * 1.95) + port_days + 1.5
                total_duration_days = single_cycle_days * voyages

                # Economic calculation
                class_rate_adj = benchmark_freight_rate * cls.CLASS_RATE_FACTORS.get(v_name, 1.0)
                base_freight_usd = class_rate_adj * cargo
                
                # Bunker cost for laden and ballast steaming
                total_steaming_days = (sea_days_one_way * 1.95) * voyages
                total_bunker_tonnes = total_steaming_days * daily_fuel
                bunker_cost_usd = total_bunker_tonnes * bunker_price_usd
                
                # Port tariffs and terminal handling
                port_cost_usd = cls.PORT_TARIFF_PER_MT.get(p_name, 3.50) * cargo
                
                # Demurrage risk contingency
                demurrage_risk_usd = queue_assessment['estimated_waiting_days'] * 22000.0 * voyages
                
                total_landed_cost_usd = base_freight_usd + bunker_cost_usd + port_cost_usd + demurrage_risk_usd
                cost_per_tonne_usd = total_landed_cost_usd / cargo

                # Operational risk score (0 - 100)
                # Net headroom = what is left AFTER the UKC margin is subtracted from port draft.
                draft_headroom = comp['net_draft_headroom_m']
                draft_risk = max(0.0, 30.0 - (draft_headroom * 10.0))
                congestion_risk = queue_assessment['probability_of_waiting_percent'] * 0.60  # Erlang-C P(wait)
                multi_voyage_risk = (voyages - 1) * 8.0
                composite_risk = min(95.0, max(10.0, draft_risk + congestion_risk + multi_voyage_risk))

                candidate = {
                    'port': p_name,
                    'is_target_port': (p_name == target_dest),
                    'vessel_type': v_name,
                    'vessel_capacity': v_cap,
                    'voyages_required': voyages,
                    'distance_nm': round(dist_nm, 0),
                    'sea_days_one_way': round(sea_days_one_way, 1),
                    'total_duration_days': round(total_duration_days, 1),
                    'freight_rate_per_mt': round(class_rate_adj, 2),
                    'base_freight_cost_usd': round(base_freight_usd, 0),
                    'bunker_cost_usd': round(bunker_cost_usd, 0),
                    'port_cost_usd': round(port_cost_usd, 0),
                    'demurrage_risk_usd': round(demurrage_risk_usd, 0),
                    'total_landed_cost_usd': round(total_landed_cost_usd, 0),
                    'cost_per_tonne_usd': round(cost_per_tonne_usd, 2),
                    'draft_headroom_m': comp['draft_headroom_m'],
                    'net_draft_headroom_m': draft_headroom,
                    'queue_waiting_days': queue_assessment['estimated_waiting_days'],
                    'operational_risk_score': round(composite_risk, 1),
                    'draft_clearance_status': 'Deep Clearance' if draft_headroom >= 1.5 else ('Adequate' if draft_headroom >= 0.3 else 'Tight Under-Keel')
                }
                candidates.append(candidate)

        if not candidates:
            return {
                'status': 'INFEASIBLE',
                'optimal_plan': None,
                'ranked_candidates': [],
                'rejected_options': rejected_options,
                'message': 'No physically feasible vessel-port configuration exists for the specified shipment parameters.'
            }

        # Multi-Criteria Scoring
        # Find min and max for normalization
        min_cost = min(c['total_landed_cost_usd'] for c in candidates)
        max_cost = max(c['total_landed_cost_usd'] for c in candidates)
        cost_range = max(max_cost - min_cost, 1.0)

        min_time = min(c['total_duration_days'] for c in candidates)
        max_time = max(c['total_duration_days'] for c in candidates)
        time_range = max(max_time - min_time, 1.0)

        min_risk = min(c['operational_risk_score'] for c in candidates)
        max_risk = max(c['operational_risk_score'] for c in candidates)
        risk_range = max(max_risk - min_risk, 1.0)

        for c in candidates:
            # Scaled between 0 and 100 (where 100 = best / lowest cost, lowest time, lowest risk)
            score_cost = 100.0 * (1.0 - (c['total_landed_cost_usd'] - min_cost) / cost_range)
            score_time = 100.0 * (1.0 - (c['total_duration_days'] - min_time) / time_range)
            score_risk = 100.0 * (1.0 - (c['operational_risk_score'] - min_risk) / risk_range)

            # Preference bonus for keeping the user's requested target port (+5 points)
            port_match_bonus = 5.0 if c['is_target_port'] else 0.0

            overall_score = (
                (weights['cost'] * score_cost) +
                (weights['time'] * score_time) +
                (weights['risk'] * score_risk) +
                port_match_bonus
            )

            c['scores'] = {
                'cost_efficiency': round(score_cost, 1),
                'transit_speed': round(score_time, 1),
                'safety_profile': round(score_risk, 1),
                'composite_score': round(min(100.0, overall_score), 1)
            }

        # Sort by composite score descending
        ranked = sorted(candidates, key=lambda x: x['scores']['composite_score'], reverse=True)
        winner = ranked[0]

        # Generate transparent trade-off explanation
        why_selected = []
        if winner['is_target_port']:
            why_selected.append(f"Direct delivery to requested port ({winner['port']}), avoiding transshipment.")
        else:
            why_selected.append(f"Routing to deeper port ({winner['port']}) accommodates larger tonnage, reducing voyage count.")

        if winner['voyages_required'] == 1:
            why_selected.append(f"Complete cargo ({cargo:,.0f} MT) lifted in a single voyage on {winner['vessel_type']}.")
        else:
            why_selected.append(f"Requires {winner['voyages_required']} consecutive voyages on {winner['vessel_type']}.")

        why_selected.append(
            f"Delivered landed cost: ${winner['cost_per_tonne_usd']:.2f}/MT (${winner['total_landed_cost_usd']:,.0f} total) "
            f"with {winner['net_draft_headroom_m']:.1f}m net draft headroom after the {PortConstraintEngine.DEFAULT_UKC_MARGIN_M:.1f}m UKC margin."
        )

        return {
            'status': 'OPTIMAL',
            'origin': norm_orig,
            'target_destination': target_dest,
            'cargo_quantity_mt': cargo,
            'cargo_type': cargo_type,
            'priority': priority_key,
            'priority_weights': weights,
            'optimal_plan': {
                'recommended_vessel': winner['vessel_type'],
                'discharge_port': winner['port'],
                'is_target_port': winner['is_target_port'],
                'voyages_required': winner['voyages_required'],
                'cost_per_tonne_usd': winner['cost_per_tonne_usd'],
                'total_landed_cost_usd': winner['total_landed_cost_usd'],
                'total_duration_days': winner['total_duration_days'],
                'operational_risk_score': winner['operational_risk_score'],
                'composite_score': winner['scores']['composite_score'],
                'draft_headroom_m': winner['draft_headroom_m'],
                'net_draft_headroom_m': winner['net_draft_headroom_m'],
                'explanation': '; '.join(why_selected)
            },
            'top_recommendations': ranked[:4],
            'ranked_candidates_count': len(ranked),
            'disqualified_combinations_count': len(rejected_options),
            'methodology': 'Weighted Multi-Criteria Decision Analysis (MCDA) with Hard Physical Constraints'
        }
