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


class StressDataGenerator:
    """
    A deliberately HARDER simulated market, used to stress-test the decision pipeline.

    Compared with FreightDataGenerator (trend + season + i.i.d. noise) this adds the features that make real
    freight markets hard to time:
      * regime shifts   - a 3-state Markov chain (bear / neutral / bull) moves the whole rate level
      * autocorrelation - AR(1) shocks (shocks persist for weeks, not one day)
      * vol clustering  - quiet and turbulent periods (GARCH-like)
      * a common factor - all routes co-move, as real dry-bulk routes do
    It is still SIMULATED. Its purpose is to check that results do not depend on the easy noise structure.
    """

    ROUTE_CONFIGS = {
        'C18': {'base': 120, 'trend': 0.02, 'seasonality': 30},
        'P9': {'base': 85, 'trend': 0.015, 'seasonality': 25},
        'P10': {'base': 90, 'trend': 0.018, 'seasonality': 28},
        'S11': {'base': 65, 'trend': 0.01, 'seasonality': 20},
        'P12': {'base': 80, 'trend': 0.016, 'seasonality': 24},
        'R15': {'base': 92, 'trend': 0.014, 'seasonality': 22},
    }
    REGIME_LEVELS = np.array([-0.18, 0.0, 0.22])          # log level shift in bear / neutral / bull

    def __init__(self, days=1000, seed=11, start='2023-01-01'):
        self.days = days
        self.seed = seed
        self.dates = pd.date_range(start=start, periods=days, freq='D')

    def _regime_path(self, rng, switch_prob=1 / 110.0):
        state = 1
        out = np.zeros(self.days)
        for d in range(self.days):
            if rng.random() < switch_prob:
                state = int(np.clip(state + rng.choice([-1, 1]), 0, 2))
            out[d] = self.REGIME_LEVELS[state]
        # smooth the jumps over ~2 weeks so regimes ramp rather than teleport
        return pd.Series(out).ewm(span=12).mean().values

    def _ar_vol(self, rng, phi=0.93, base_sd=0.022):
        """AR(1) shocks whose innovation volatility follows a GARCH(1,1) (stationary: 0.85 + 0.08 < 1)."""
        omega = (1.0 - 0.85 - 0.08) * base_sd ** 2
        e = np.zeros(self.days)
        var = base_sd ** 2
        z_prev = 0.0
        for d in range(1, self.days):
            var = omega + 0.85 * var + 0.08 * z_prev ** 2
            z = rng.normal(0, np.sqrt(var))
            e[d] = phi * e[d - 1] + z
            z_prev = z
        return e

    def generate_freight_data(self) -> pd.DataFrame:
        rng = np.random.default_rng(self.seed)
        common = self._ar_vol(rng, phi=0.95, base_sd=0.015)
        common_regime = self._regime_path(rng)
        day = np.arange(self.days)
        rows = []
        bdi_noise = rng.normal(0, 90, self.days)
        for route, cfg in self.ROUTE_CONFIGS.items():
            own_regime = self._regime_path(rng)
            own_ar = self._ar_vol(rng)
            struct = cfg['base'] + cfg['trend'] * day + cfg['seasonality'] * np.sin(2 * np.pi * day / 365.25)
            log_shift = 0.6 * common_regime + 0.4 * own_regime + 0.6 * common + 0.4 * own_ar
            rate = struct * np.exp(log_shift) * (1 + rng.normal(0, 0.03, self.days))
            bunker = 400 + 150 * np.sin(2 * np.pi * day / 365.25) + 120 * common + rng.normal(0, 40, self.days)
            bdi = 1000 + 300 * np.sin(2 * np.pi * day / 365.25) + 1500 * common + bdi_noise
            commodity = 800 + 200 * np.cos(2 * np.pi * day / 365.25) + rng.normal(0, 80, self.days)
            for i in range(self.days):
                rows.append((self.dates[i].strftime('%Y-%m-%d'), route, round(float(max(rate[i], 5.0)), 2),
                             round(float(bunker[i]), 2), round(float(bdi[i]), 2), round(float(commodity[i]), 2)))
        df = pd.DataFrame(rows, columns=['date', 'route', 'freight_rate', 'bunker_price', 'bdi_index', 'commodity_price'])
        return df.sort_values(['route', 'date']).reset_index(drop=True)

