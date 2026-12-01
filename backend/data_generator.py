"""
FREIGHTWISE - Data Generator
Generates synthetic freight data for 5 major global shipping routes
Python 3.12+ Compatible
"""

import pandas as pd
import numpy as np


class FreightDataGenerator:
    """Generate SIMULATED daily freight data for all routes (trend + annual seasonality + i.i.d. noise)."""
    
    def __init__(self, days=638, noise_level=0.15, seed=42):
        self.days = days
        self.noise_level = noise_level
        self.dates = pd.date_range(start='2025-01-01', periods=days, freq='D')
        self.routes = ['C18', 'P9', 'P10', 'S11', 'P12', 'R15']
        np.random.seed(seed)
        
    def generate_freight_data(self):
        """Generate ~21 months (Jan 2025 - Sep 2026) of realistic freight rate data."""
        
        route_configs = {
            'C18': {'base': 120, 'trend': 0.02, 'seasonality': 30},
            'P9': {'base': 85, 'trend': 0.015, 'seasonality': 25},
            'P10': {'base': 90, 'trend': 0.018, 'seasonality': 28},
            'S11': {'base': 65, 'trend': 0.01, 'seasonality': 20},
            'P12': {'base': 80, 'trend': 0.016, 'seasonality': 24},
            'R15': {'base': 92, 'trend': 0.014, 'seasonality': 22}
        }
        
        data = []
        
        for route in self.routes:
            config = route_configs[route]
            trend = config['trend']
            seasonality = config['seasonality']
            base = config['base']
            
            for day in range(self.days):
                # Trend component
                trend_component = trend * day
                
                # Seasonal component (yearly pattern)
                seasonal_component = seasonality * np.sin(2 * np.pi * day / 365)
                
                # i.i.d. Gaussian noise (not a random walk)
                random_component = np.random.normal(0, base * self.noise_level)
                
                # Bunker prices: share the same annual cycle as rates, plus independent noise
                bunker = 400 + 150 * np.sin(2 * np.pi * day / 365) + np.random.normal(0, 50)
                
                # BDI Index (Baltic Dry Index)
                bdi = 1000 + 300 * np.sin(2 * np.pi * day / 365) + np.random.normal(0, 150)
                
                # Commodity prices
                commodity = 800 + 200 * np.cos(2 * np.pi * day / 365) + np.random.normal(0, 100)
                
                # Calculate rate
                rate = base + trend_component + seasonal_component + random_component
                rate = max(rate, 1.0)  # floor; never triggers for these parameters
                
                data.append({
                    'date': self.dates[day],
                    'route': route,
                    'freight_rate': rate,
                    'bunker_price': max(200, bunker),
                    'bdi_index': max(500, bdi),
                    'commodity_price': max(400, commodity)
                })
        
        return pd.DataFrame(data)
    
    def generate_port_constraints(self):
        """Port constraint table, derived from the canonical data/port_specs.json."""
        from port_constraint_engine import PortConstraintEngine
        rows = []
        for name, spec in PortConstraintEngine.PORT_SPECS.items():
            rows.append({
                'port': name,
                'draft': spec['draft'],
                'max_loa': spec['max_loa'],
                'max_beam': spec['max_beam'],
                'capacity': spec['capacity'],
                'state': spec['state'],
                'berth_count': spec['berth_count'],
                'max_vessels_at_port': spec['max_vessels_at_port'],
            })
        return pd.DataFrame(rows)

    def generate_vessel_specs(self):
        """Vessel-class table, derived from the canonical data/port_specs.json."""
        from port_constraint_engine import PortConstraintEngine
        rows = []
        for name, spec in PortConstraintEngine.VESSEL_SPECS.items():
            rows.append({
                'vessel_type': name,
                'draft': spec['draft'],
                'loa': spec['loa'],
                'beam': spec['beam'],
                'capacity': spec['capacity'],
                'dwt': spec['dwt'],
                'speed': spec['speed'],
                'daily_fuel': spec['daily_fuel'],
            })
        return pd.DataFrame(rows)


def generate_freight_data(days=638, noise_level=0.15):
    """Function wrapper for freight data generation."""
    generator = FreightDataGenerator(days, noise_level)
    return generator.generate_freight_data()


def generate_port_constraints():
    """Function wrapper for port constraints."""
    generator = FreightDataGenerator()
    return generator.generate_port_constraints()


def generate_vessel_specs():
    """Function wrapper for vessel specs."""
    generator = FreightDataGenerator()
    return generator.generate_vessel_specs()


if __name__ == '__main__':
    from bootstrap import ensure_data
    print('Generating simulated datasets into backend/data/ ...')
    ensure_data(force=True, verbose=True)
