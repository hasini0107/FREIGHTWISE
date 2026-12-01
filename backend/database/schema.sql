-- ====================================================================
-- FREIGHTWISE Maritime Enterprise Relational Database Schema
-- Compatible with SQLite (Local Portable Demo) & PostgreSQL (Production)
-- ====================================================================

-- 1. Users and Role-Based Access Control
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username VARCHAR(64) UNIQUE NOT NULL,
    email VARCHAR(128) UNIQUE NOT NULL,
    password_hash VARCHAR(256) NOT NULL,
    role VARCHAR(32) DEFAULT 'CHARTERER', -- 'CHARTERER', 'PORT_OFFICER', 'LOGISTICS_MANAGER', 'ADMIN'
    organization VARCHAR(128) DEFAULT 'Commercial Dry Bulk Directorate',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. Port Engineering & Physical Berth Constraints
CREATE TABLE IF NOT EXISTS ports (
    port_name VARCHAR(64) PRIMARY KEY,
    state VARCHAR(64) NOT NULL,
    draft REAL NOT NULL,               -- Maximum permissible draft in meters (CD)
    max_loa REAL NOT NULL,             -- Maximum length overall in meters
    max_beam REAL NOT NULL,            -- Maximum beam in meters
    berth_count INTEGER NOT NULL,      -- Number of commercial bulk berths
    max_vessels_at_port INTEGER NOT NULL,
    capacity_mt REAL NOT NULL,         -- Terminal annual handling capacity (tonnes)
    tidal_restriction BOOLEAN DEFAULT 0,
    handling_type VARCHAR(128),
    restrictions_note TEXT,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 3. Vessel Registry & Physical Dimensions
CREATE TABLE IF NOT EXISTS vessels (
    imo VARCHAR(16) PRIMARY KEY,
    name VARCHAR(128) NOT NULL,
    type VARCHAR(32) NOT NULL,         -- 'Capesize', 'Panamax', 'Supramax', 'Handysize'
    dwt REAL NOT NULL,                 -- Deadweight tonnage (MT)
    capacity REAL NOT NULL,            -- Grain/bulk cargo capacity (MT)
    draft REAL NOT NULL,               -- Laden draft in meters
    loa REAL NOT NULL,                 -- Length overall in meters
    beam REAL NOT NULL,                -- Extreme breadth/beam in meters
    speed_knots REAL NOT NULL,
    current_port VARCHAR(64),
    current_region VARCHAR(64),
    available_from DATE,
    available_until DATE,
    status VARCHAR(32) DEFAULT 'Available', -- 'Available', 'Under Maintenance', 'On Voyage'
    data_provenance VARCHAR(64) DEFAULT 'PROTOTYPE_DEMO_FLEET',
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 4. Historical Freight Benchmark Rates (Baltic Modeled)
CREATE TABLE IF NOT EXISTS freight_rates (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date DATE NOT NULL,
    route VARCHAR(16) NOT NULL,        -- 'C18', 'P9', 'P10', 'S11', 'P12', 'R15'
    freight_rate REAL NOT NULL,        -- USD / MT
    bunker_price REAL NOT NULL,        -- USD / MT (VLSFO Singapore/Fujairah)
    bdi_index REAL NOT NULL,           -- Baltic Dry Index points
    commodity_price REAL NOT NULL,     -- Benchmark Coal/Ore FOB Price
    data_source VARCHAR(64) DEFAULT 'SIMULATED_BENCHMARK',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_route_date UNIQUE (route, date)
);

CREATE INDEX IF NOT EXISTS idx_freight_route_date ON freight_rates (route, date);

-- 5. Time-Series Forecast Audit Records
CREATE TABLE IF NOT EXISTS forecast_audit (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    route VARCHAR(16) NOT NULL,
    as_of_date DATE NOT NULL,
    horizon_days INTEGER NOT NULL,
    current_rate REAL NOT NULL,
    predicted_rate REAL NOT NULL,
    expected_change_pct REAL NOT NULL,
    lower_bound REAL NOT NULL,
    upper_bound REAL NOT NULL,
    uncertainty_method VARCHAR(64) DEFAULT 'HOLD_OUT_RESIDUAL_QUANTILE',
    model_name VARCHAR(64) DEFAULT 'WeightedEnsemble(GB+RF+Ridge)',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 6. Chartering Recommendations Log
CREATE TABLE IF NOT EXISTS chartering_recommendations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    route VARCHAR(16) NOT NULL,
    destination_port VARCHAR(64) NOT NULL,
    cargo_quantity_mt REAL NOT NULL,
    action VARCHAR(32) NOT NULL,       -- 'SECURE TONNAGE', 'WAIT', 'MONITOR'
    title VARCHAR(128) NOT NULL,
    expected_change_pct REAL NOT NULL,
    risk_score REAL NOT NULL,
    recommended_vessel VARCHAR(32),
    recommended_strategy VARCHAR(64),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 7. Shipment Optimization History
CREATE TABLE IF NOT EXISTS optimization_runs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    origin_country VARCHAR(64) NOT NULL,
    target_destination VARCHAR(64) NOT NULL,
    cargo_quantity_mt REAL NOT NULL,
    cargo_type VARCHAR(64) NOT NULL,
    priority VARCHAR(32) NOT NULL,
    recommended_vessel VARCHAR(32) NOT NULL,
    discharge_port VARCHAR(64) NOT NULL,
    voyages_required INTEGER NOT NULL,
    cost_per_tonne_usd REAL NOT NULL,
    total_landed_cost_usd REAL NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
