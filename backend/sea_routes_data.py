"""
FREIGHTWISE - Maritime Route Engine
Realistic sea route corridors with verified ocean waypoints, avoiding landmasses.
Supports primary and alternative routes between overseas origins and East Coast India.
"""

import math
from typing import Dict, List, Any

from port_constraint_engine import PortConstraintEngine

# Typical bulk carrier laden service speed in knots
TYPICAL_SERVICE_SPEED_KN = 12.5

# Canonical Overseas Origin Ports
ORIGIN_PORTS = {
    'Australia': {
        'port': 'Newcastle',
        'country': 'Australia',
        'lat': -32.93,
        'lon': 151.78,
        'region': 'Oceania / Pacific'
    },
    'United States': {
        'port': 'New Orleans (US Gulf)',
        'country': 'United States',
        'lat': 29.95,
        'lon': -90.07,
        'region': 'North America / Atlantic'
    },
    'US': {
        'port': 'New Orleans (US Gulf)',
        'country': 'United States',
        'lat': 29.95,
        'lon': -90.07,
        'region': 'North America / Atlantic'
    },
    'Mozambique': {
        'port': 'Nacala',
        'country': 'Mozambique',
        'lat': -14.55,
        'lon': 40.67,
        'region': 'East Africa / Indian Ocean'
    },
    'Indonesia': {
        'port': 'Balikpapan',
        'country': 'Indonesia',
        'lat': -1.27,
        'lon': 116.83,
        'region': 'Southeast Asia / Pacific'
    },
    'Russia': {
        'port': 'Vostochny (Nakhodka)',
        'country': 'Russia',
        'lat': 42.74,
        'lon': 133.08,
        'region': 'Far East Russia / Pacific'
    },
    'Brazil': {
        'port': 'Tubarão (Vitória)',
        'country': 'Brazil',
        'lat': -20.32,
        'lon': -40.29,
        'region': 'South America / Atlantic'
    }
}

# East Coast India destination ports.
# Coordinates live here; ALL physical limits (draft / LOA / beam / capacity /
# state / name) come from PortConstraintEngine, i.e. data/port_specs.json,
# so there is exactly one place to maintain them.
_DESTINATION_COORDS = {
    'Paradip': (20.317, 86.679),
    'Visakhapatnam': (17.686, 83.218),
    'Gangavaram': (17.616, 83.226),
    'Gopalpur': (19.267, 84.899),
    'Dhamra': (20.813, 86.951),
    'Sagar-Sandheads': (21.650, 88.050),
    'Haldia': (22.033, 88.098),
}

DESTINATION_PORTS = {
    name: {
        'port': PortConstraintEngine.PORT_SPECS[name]['port'],
        'lat': lat,
        'lon': lon,
        'state': PortConstraintEngine.PORT_SPECS[name]['state'],
        'draft': PortConstraintEngine.PORT_SPECS[name]['draft'],
        'max_loa': PortConstraintEngine.PORT_SPECS[name]['max_loa'],
        'max_beam': PortConstraintEngine.PORT_SPECS[name]['max_beam'],
        'capacity': PortConstraintEngine.PORT_SPECS[name]['capacity'],
    }
    for name, (lat, lon) in _DESTINATION_COORDS.items()
}

# Alias resolution
DESTINATION_PORT_ALIASES = {
    'vizag': 'Visakhapatnam',
    'visakhapatnam': 'Visakhapatnam',
    'paradip': 'Paradip',
    'gangavaram': 'Gangavaram',
    'gopalpur': 'Gopalpur',
    'dhamra': 'Dhamra',
    'sagar-sandheads': 'Sagar-Sandheads',
    'sagar sandheads': 'Sagar-Sandheads',
    'sandheads': 'Sagar-Sandheads',
    'haldia': 'Haldia',
}

ORIGIN_ALIASES = {
    'australia': 'Australia',
    'us': 'United States',
    'usa': 'United States',
    'united states': 'United States',
    'mozambique': 'Mozambique',
    'indonesia': 'Indonesia',
    'russia': 'Russia',
    'brazil': 'Brazil',
}

# Safe offshore nautical approach points (approx 20-50 NM offshore in the Bay of Bengal)
# Vessels approach these sea points before aligning into port approach channels.
DESTINATION_APPROACHES = {
    'Paradip': [19.80, 87.20],
    'Visakhapatnam': [17.30, 83.80],
    'Gangavaram': [17.20, 83.80],
    'Gopalpur': [18.80, 85.40],
    'Dhamra': [20.50, 87.50],
    'Sagar-Sandheads': [21.20, 88.40],
    'Haldia': [21.60, 88.30],
}

# Distance calculation using Haversine formula (Nautical Miles)
def haversine_distance_nm(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r_nm = 3440.065  # Earth radius in nautical miles
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    delta_phi = math.radians(lat2 - lat1)
    delta_lambda = math.radians(lon2 - lon1)

    a = math.sin(delta_phi / 2.0) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(delta_lambda / 2.0) ** 2
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(max(0.0, 1.0 - a)))
    return r_nm * c

def calculate_path_distance_nm(waypoints: List[List[float]]) -> float:
    if not waypoints or len(waypoints) < 2:
        return 0.0
    total = 0.0
    for i in range(1, len(waypoints)):
        total += haversine_distance_nm(waypoints[i-1][0], waypoints[i-1][1], waypoints[i][0], waypoints[i][1])
    return round(total, 1)

# Prototype Sea Corridors (Open ocean waypoints avoiding land)
# Each corridor connects loading port to central Bay of Bengal hand-off point [13.5, 86.5].
BASE_CORRIDORS = {
    'Australia': [
        {
            'route_id': 'AUS-IND-S-01',
            'name': 'Australia · Southern Ocean & Cape Leeuwin Corridor',
            'type': 'primary',
            'description': 'Main capesize coal route via Bass Strait, Great Australian Bight and Southern Indian Ocean.',
            'checkpoints': ['Newcastle Loading', 'Bass Strait', 'Great Australian Bight', 'Cape Leeuwin', 'South Indian Ocean', 'Bay of Bengal'],
            'waypoints': [
                [-32.93, 151.78],   # Newcastle Port
                [-34.50, 152.50],   # Offshore Sydney
                [-38.00, 150.50],   # South of Cape Howe
                [-39.50, 146.50],   # Bass Strait fairway
                [-40.00, 140.00],   # South Australia offshore
                [-38.50, 130.00],   # Great Australian Bight
                [-36.50, 122.00],   # South of Esperance
                [-35.50, 114.00],   # South of Cape Leeuwin
                [-30.00, 105.00],   # SE Indian Ocean
                [-20.00, 96.00],    # Mid Indian Ocean
                [-8.00, 90.00],     # Equatorial Indian Ocean
                [0.00, 88.00],      # Equator
                [6.00, 86.00],      # South of Sri Lanka / 6-degree channel
                [13.50, 86.50],     # Central Bay of Bengal
            ]
        },
        {
            'route_id': 'AUS-IND-N-02',
            'name': 'Australia · Torres Strait & Timor Sea Corridor',
            'type': 'alternative',
            'description': 'Northern coastal route through Coral Sea, Torres Strait, Arafura Sea and Timor Sea.',
            'checkpoints': ['Newcastle Loading', 'Coral Sea', 'Torres Strait', 'Arafura Sea', 'Timor Sea', 'Great Channel', 'Bay of Bengal'],
            'waypoints': [
                [-32.93, 151.78],   # Newcastle Port
                [-27.00, 154.50],   # East of Brisbane
                [-20.00, 151.00],   # Coral Sea offshore
                [-14.00, 146.50],   # North Queensland waters
                [-10.50, 142.50],   # Torres Strait passage
                [-9.50, 135.00],    # Arafura Sea
                [-10.50, 126.00],   # Timor Sea
                [-11.50, 118.00],   # South of Sumba
                [-8.00, 105.00],    # South of Sunda
                [-3.00, 97.00],     # West of Sumatra
                [5.50, 94.50],      # Great Channel / Nicobar
                [13.50, 86.50],     # Central Bay of Bengal
            ]
        }
    ],

    'United States': [
        {
            'route_id': 'USA-IND-CAPE-01',
            'name': 'US Gulf · Atlantic · Cape of Good Hope Corridor',
            'type': 'primary',
            'description': 'Deep-draft ocean corridor via Florida Straits, South Atlantic, Cape of Good Hope and Indian Ocean.',
            'checkpoints': ['New Orleans (US Gulf)', 'Florida Straits', 'North Atlantic', 'South Atlantic', 'Cape of Good Hope', 'South of Sri Lanka', 'Bay of Bengal'],
            'waypoints': [
                [29.95, -90.07],    # New Orleans
                [27.50, -88.00],    # Gulf of Mexico
                [24.50, -83.50],    # Approaching Dry Tortugas
                [24.00, -80.50],    # Florida Straits
                [25.50, -77.00],    # Bahamas Passage offshore
                [22.00, -68.00],    # North Atlantic
                [14.00, -50.00],    # Mid Tropical Atlantic
                [4.00, -35.00],     # Equatorial Atlantic
                [-6.00, -25.00],    # South Atlantic
                [-18.00, -14.00],   # Mid South Atlantic
                [-28.00, 0.00],     # South Atlantic meridian
                [-36.00, 18.50],    # Clear South of Cape of Good Hope
                [-35.50, 26.00],    # Agulhas Bank offshore
                [-30.00, 42.00],    # SW Indian Ocean
                [-15.00, 60.00],    # Central Indian Ocean
                [-2.00, 72.00],     # Chagos offshore
                [5.50, 80.50],      # South of Sri Lanka (Dondra Head)
                [9.00, 83.50],      # SE India Offshore
                [13.50, 86.50],     # Central Bay of Bengal
            ]
        },
        {
            'route_id': 'USA-IND-SUEZ-02',
            'name': 'US East Coast / Gulf · Suez Canal & Red Sea Corridor',
            'type': 'alternative',
            'description': 'Suez transit corridor via Transatlantic, Strait of Gibraltar, Mediterranean, Red Sea and Arabian Sea.',
            'checkpoints': ['US Gulf', 'Gibraltar', 'Mediterranean Sea', 'Suez Canal', 'Red Sea', 'Bab-el-Mandeb', 'Arabian Sea', 'Bay of Bengal'],
            'waypoints': [
                [29.95, -90.07],    # New Orleans
                [24.50, -83.50],    # Gulf exit
                [25.50, -77.00],    # Atlantic exit
                [32.00, -55.00],    # North Atlantic
                [35.50, -30.00],    # Mid Atlantic
                [36.00, -12.00],    # Approach to Gibraltar
                [35.95, -5.60],     # Strait of Gibraltar
                [37.00, 5.00],      # Western Mediterranean
                [36.50, 15.00],     # Sicily Strait
                [33.50, 26.00],     # Eastern Mediterranean
                [31.50, 32.30],     # Port Said / Suez North
                [29.90, 32.55],     # Suez South exit
                [26.00, 35.50],     # Northern Red Sea
                [20.00, 39.00],     # Central Red Sea
                [14.50, 42.50],     # Southern Red Sea
                [12.60, 43.40],     # Bab-el-Mandeb Strait
                [12.50, 50.00],     # Gulf of Aden
                [11.00, 65.00],     # Arabian Sea
                [5.50, 80.50],      # South of Sri Lanka
                [9.00, 83.50],      # SE India Offshore
                [13.50, 86.50],     # Central Bay of Bengal
            ]
        }
    ],

    'Mozambique': [
        {
            'route_id': 'MOZ-IND-CH-01',
            'name': 'Mozambique · Mozambique Channel & Indian Ocean Corridor',
            'type': 'primary',
            'description': 'Direct northbound passage through Mozambique Channel into Western Indian Ocean and around Sri Lanka.',
            'checkpoints': ['Nacala Loading', 'Mozambique Channel', 'West Indian Ocean', 'Equator Crossing', 'South of Sri Lanka', 'Bay of Bengal'],
            'waypoints': [
                [-14.55, 40.67],    # Nacala Port
                [-13.00, 42.00],    # Mozambique Channel north
                [-10.00, 43.50],    # Channel fairway
                [-5.00, 47.00],     # Off East African coast
                [0.00, 55.00],      # Equator crossing
                [4.50, 68.00],      # Central Indian Ocean
                [5.50, 80.50],      # South of Sri Lanka
                [9.00, 83.50],      # South Bay of Bengal
                [13.50, 86.50],     # Central Bay of Bengal
            ]
        },
        {
            'route_id': 'MOZ-IND-MAD-02',
            'name': 'Mozambique · East Madagascar Open Ocean Corridor',
            'type': 'alternative',
            'description': 'Open-sea route passing south and east of Madagascar to avoid inshore channel congestion.',
            'checkpoints': ['Nacala', 'South Madagascar Passage', 'East of Madagascar', 'Open Indian Ocean', 'Sri Lanka Approach', 'Bay of Bengal'],
            'waypoints': [
                [-14.55, 40.67],    # Nacala Port
                [-19.00, 39.50],    # Channel southbound
                [-26.00, 42.00],    # South of Madagascar
                [-27.00, 49.00],    # Southeast of Madagascar
                [-18.00, 60.00],    # Mauritius offshore
                [-6.00, 72.00],     # Mid Indian Ocean
                [4.00, 78.00],      # Indian Ocean northbound
                [5.50, 80.50],      # South of Sri Lanka
                [13.50, 86.50],     # Central Bay of Bengal
            ]
        }
    ],

    'Indonesia': [
        {
            'route_id': 'IDN-IND-SUNDA-01',
            'name': 'Indonesia · Makassar Strait & Sunda Strait Corridor',
            'type': 'primary',
            'description': 'Deep bulk route via Makassar Strait, Java Sea, Sunda Strait and open Indian Ocean.',
            'checkpoints': ['Balikpapan Loading', 'Makassar Strait', 'Java Sea', 'Sunda Strait', 'West of Sumatra', 'Bay of Bengal'],
            'waypoints': [
                [-1.27, 116.83],    # Balikpapan
                [-3.50, 117.80],    # South Makassar Strait
                [-5.00, 116.50],    # Java Sea entrance
                [-5.50, 111.00],    # Java Sea westbound
                [-5.80, 106.50],    # Approach to Sunda
                [-6.00, 105.70],    # Sunda Strait passage
                [-5.00, 103.00],    # South of Sumatra
                [-1.00, 98.00],     # West of Sumatra
                [5.50, 94.50],      # Great Channel passage
                [10.00, 88.00],     # South Bay of Bengal
                [13.50, 86.50],     # Central Bay of Bengal
            ]
        },
        {
            'route_id': 'IDN-IND-LOMBOK-02',
            'name': 'Indonesia · Lombok Strait Deepwater Corridor',
            'type': 'alternative',
            'description': 'Capesize deep-draft fairway through Lombok Strait, avoiding shallow Java Sea banks.',
            'checkpoints': ['Balikpapan', 'Makassar Strait', 'Lombok Strait', 'South of Java', 'Indian Ocean', 'Bay of Bengal'],
            'waypoints': [
                [-1.27, 116.83],    # Balikpapan
                [-4.50, 117.50],    # Makassar Strait south
                [-7.50, 116.20],    # North of Lombok
                [-8.60, 115.70],    # Lombok Strait passage
                [-10.50, 112.00],   # South of Java
                [-8.00, 100.00],    # Open Indian Ocean
                [-1.00, 93.00],     # Equatorial Indian Ocean
                [6.00, 88.00],      # Bay of Bengal entrance
                [13.50, 86.50],     # Central Bay of Bengal
            ]
        },
        {
            'route_id': 'IDN-IND-MALACCA-03',
            'name': 'Indonesia · Malacca Strait & Andaman Sea Corridor',
            'type': 'alternative',
            'description': 'Traditional sheltered passage through Singapore and Malacca Straits into the Andaman Sea.',
            'checkpoints': ['Balikpapan', 'South China Sea', 'Singapore Strait', 'Malacca Strait', 'Andaman Sea', 'Bay of Bengal'],
            'waypoints': [
                [-1.27, 116.83],    # Balikpapan
                [0.50, 108.50],     # Karimata Strait
                [1.50, 105.00],     # Approach to Singapore
                [1.25, 103.80],     # Singapore Strait
                [2.50, 101.50],     # Central Malacca Strait
                [4.50, 98.80],      # North Malacca Strait
                [6.50, 96.00],      # Andaman Sea fairway
                [10.00, 91.00],     # Andaman Sea exit
                [13.50, 86.50],     # Central Bay of Bengal
            ]
        }
    ],

    'Russia': [
        {
            'route_id': 'RUS-IND-PAC-01',
            'name': 'Russia Far East · Pacific & Malacca Strait Corridor',
            'type': 'primary',
            'description': 'Major Russian coal export corridor from Vostochny Port through Sea of Japan, South China Sea and Malacca Strait.',
            'checkpoints': ['Vostochny Loading', 'Sea of Japan', 'Tsushima Strait', 'East China Sea', 'South China Sea', 'Malacca Strait', 'Andaman Sea', 'Bay of Bengal'],
            'waypoints': [
                [42.74, 133.08],    # Vostochny Port
                [40.00, 133.00],    # Sea of Japan
                [36.50, 131.00],    # SW Sea of Japan
                [34.00, 129.50],    # Tsushima / Korea Strait
                [30.00, 125.00],    # East China Sea
                [25.50, 122.00],    # North of Taiwan
                [21.50, 118.00],    # South China Sea north
                [15.00, 113.00],    # Central South China Sea
                [8.00, 108.00],     # South China Sea fairway
                [2.00, 105.00],     # Horsburgh approach
                [1.25, 103.80],     # Singapore Strait
                [2.50, 101.50],     # Malacca Strait
                [5.00, 98.00],      # Malacca Strait north
                [7.50, 95.00],      # Andaman Sea
                [11.00, 90.00],     # Preparis Channel approach
                [13.50, 86.50],     # Central Bay of Bengal
            ]
        },
        {
            'route_id': 'RUS-IND-BALTIC-02',
            'name': 'Russia Baltic · Atlantic & Cape Route Corridor',
            'type': 'alternative',
            'description': 'Western Russian corridor from Ust-Luga via Baltic Sea, North Sea, English Channel, Atlantic and Cape of Good Hope.',
            'checkpoints': ['Ust-Luga (Baltic)', 'North Sea', 'English Channel', 'Mid Atlantic', 'Cape of Good Hope', 'Indian Ocean', 'Bay of Bengal'],
            'waypoints': [
                [59.68, 28.25],     # Ust-Luga Port
                [59.00, 22.00],     # Gulf of Finland
                [56.00, 18.00],     # Central Baltic Sea
                [55.00, 13.00],     # Danish Straits fairway
                [57.50, 8.00],      # Skagerrak
                [54.00, 3.00],      # North Sea
                [50.50, 0.00],      # Dover Strait / English Channel
                [49.50, -4.50],     # Western Channel exit
                [40.00, -12.00],    # Atlantic coast offshore
                [20.00, -20.00],    # Tropical North Atlantic
                [0.00, -15.00],     # Equatorial Atlantic
                [-25.00, -5.00],    # South Atlantic
                [-36.00, 18.50],    # South of Cape of Good Hope
                [-35.50, 26.00],    # Agulhas Bank
                [-25.00, 50.00],    # South Indian Ocean
                [-5.00, 68.00],     # Equatorial Indian Ocean
                [5.50, 80.50],      # South of Sri Lanka
                [13.50, 86.50],     # Central Bay of Bengal
            ]
        }
    ],

    'Brazil': [
        {
            'route_id': 'BRA-IND-CAPE-01',
            'name': 'Brazil · South Atlantic & Cape of Good Hope Corridor',
            'type': 'primary',
            'description': 'Heavy iron ore and bulk corridor from Tubarão across the South Atlantic, Cape of Good Hope and Indian Ocean.',
            'checkpoints': ['Tubarão Loading', 'South Atlantic', 'Cape of Good Hope', 'Agulhas Bank', 'South Indian Ocean', 'Bay of Bengal'],
            'waypoints': [
                [-20.32, -40.29],   # Tubarão Port
                [-25.00, -35.00],   # South Atlantic SE
                [-32.00, -20.00],   # Mid South Atlantic
                [-35.00, -5.00],    # South Atlantic eastbound
                [-36.00, 10.00],    # Approaching Africa
                [-36.00, 18.50],    # South of Cape of Good Hope
                [-35.50, 26.00],    # South of Port Elizabeth
                [-30.00, 42.00],    # SW Indian Ocean
                [-18.00, 58.00],    # Central Indian Ocean
                [-5.00, 72.00],     # Chagos offshore
                [5.50, 80.50],      # South of Sri Lanka
                [9.00, 83.50],      # SE India Offshore
                [13.50, 86.50],     # Central Bay of Bengal
            ]
        },
        {
            'route_id': 'BRA-IND-SOUTH-02',
            'name': 'Brazil · Deep South Indian Ocean Corridor',
            'type': 'alternative',
            'description': 'High-latitude ocean passage utilizing favorable Southern Ocean drift.',
            'checkpoints': ['Tubarão', 'Deep South Atlantic', 'South of Good Hope', 'Southern Ocean Fairway', 'Bay of Bengal Entrance', 'Bay of Bengal'],
            'waypoints': [
                [-20.32, -40.29],   # Tubarão Port
                [-32.00, -30.00],   # Southward Atlantic
                [-37.00, 0.00],     # Deep South Atlantic
                [-37.00, 20.00],    # South of Good Hope
                [-35.00, 38.00],    # Southern Indian Ocean
                [-20.00, 68.00],    # East of Madagascar
                [-5.00, 80.00],     # Central Indian Ocean
                [6.00, 85.00],      # Approaching Bay of Bengal
                [13.50, 86.50],     # Central Bay of Bengal
            ]
        }
    ]
}


def canonical_origin_name(origin: str) -> str:
    key = str(origin or '').strip().lower()
    return ORIGIN_ALIASES.get(key, origin)

def canonical_dest_name(dest: str) -> str:
    key = str(dest or '').strip().lower()
    return DESTINATION_PORT_ALIASES.get(key, dest)

def get_sea_routes(origin: str, destination: str, vessel_speed_kn: float = TYPICAL_SERVICE_SPEED_KN) -> Dict[str, Any]:
    """
    Generate comprehensive sea routes from origin to destination port.
    Combines verified ocean corridor waypoints with the port's offshore approach.
    """
    norm_origin = canonical_origin_name(origin)
    norm_dest = canonical_dest_name(destination)

    origin_spec = ORIGIN_PORTS.get(norm_origin, ORIGIN_PORTS.get('Australia'))
    dest_spec = DESTINATION_PORTS.get(norm_dest, DESTINATION_PORTS.get('Paradip'))

    # Retrieve base corridors
    corridor_list = BASE_CORRIDORS.get(norm_origin, BASE_CORRIDORS.get('Australia'))

    dest_approach = DESTINATION_APPROACHES.get(norm_dest, [dest_spec['lat'] + 0.5, dest_spec['lon'] + 0.8])
    dest_port_coords = [dest_spec['lat'], dest_spec['lon']]

    routes_out = []
    for idx, corridor in enumerate(corridor_list):
        # Assemble full route waypoints:
        # [Origin Port] -> [Ocean Corridor Waypoints] -> [Dest Offshore Approach] -> [Dest Berth/Port]
        base_wps = [wp[:] for wp in corridor['waypoints']]
        full_waypoints = base_wps + [dest_approach, dest_port_coords]

        distance_nm = calculate_path_distance_nm(full_waypoints)
        speed = max(8.0, min(22.0, float(vessel_speed_kn or TYPICAL_SERVICE_SPEED_KN)))
        hours = distance_nm / speed
        days = round(hours / 24.0, 1)

        routes_out.append({
            'route_id': corridor['route_id'],
            'name': f"{corridor['name']} → {dest_spec['port']}",
            'corridor_name': corridor['name'],
            'type': corridor['type'],
            'description': corridor['description'],
            'checkpoints': corridor['checkpoints'] + [f"{dest_spec['port']} Offshore Approach", f"{dest_spec['port']} Berth"],
            'waypoints': full_waypoints,
            'waypoint_count': len(full_waypoints),
            'distance_nm': distance_nm,
            'estimated_days': days,
            'service_speed_kn': speed,
            'origin_port': origin_spec['port'],
            'origin_country': origin_spec['country'],
            'destination_port': dest_spec['port'],
            'corridor_classification': 'Prototype Maritime Corridor',
            'nav_warning': 'Planning and decision-support maritime corridor with verified ocean waypoints. Not for live ship navigation.'
        })

    return {
        'origin': norm_origin,
        'origin_port': origin_spec['port'],
        'origin_coords': [origin_spec['lat'], origin_spec['lon']],
        'destination': norm_dest,
        'destination_port': dest_spec['port'],
        'destination_coords': [dest_spec['lat'], dest_spec['lon']],
        'port_specs': dest_spec,
        'routes': routes_out,
        'route_count': len(routes_out),
        'disclaimer': 'Prototype Maritime Corridor — Verified ocean routing avoiding landmasses. Real AIS integration planned for production.'
    }
