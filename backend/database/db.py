"""
FREIGHTWISE - Database Layer & Portable SQL Engine
Provides zero-configuration relational persistence using SQLite.
Seeds ports, vessels, and benchmark freight data automatically if tables are unpopulated.
"""

import sqlite3
from pathlib import Path
import pandas as pd
from config import get_config

CONFIG = get_config()
DB_FILE = CONFIG.DB_PATH
SCHEMA_FILE = Path(__file__).resolve().parent / 'schema.sql'

def get_connection():
    """Return an active connection with Row factory enabled."""
    DB_FILE.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(DB_FILE))
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn

def init_db():
    """Initialize database tables from schema.sql."""
    conn = get_connection()
    try:
        with open(SCHEMA_FILE, 'r', encoding='utf-8') as f:
            schema_script = f.read()
        conn.executescript(schema_script)
        conn.commit()
    finally:
        conn.close()

def seed_db_if_empty():
    """Seed initial data from ports, vessels, and freight CSV if empty."""
    init_db()
    conn = get_connection()
    try:
        cursor = conn.cursor()
        
        # 1. Seed ports if empty
        cursor.execute("SELECT COUNT(*) AS count FROM ports")
        if cursor.fetchone()['count'] == 0:
            from port_constraint_engine import PortConstraintEngine
            for name, spec in PortConstraintEngine.PORT_SPECS.items():
                cursor.execute("""
                    INSERT INTO ports (port_name, state, draft, max_loa, max_beam, berth_count, max_vessels_at_port, capacity_mt, tidal_restriction, handling_type, restrictions_note)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """, (
                    name,
                    spec['state'],
                    spec['draft'],
                    spec['max_loa'],
                    spec['max_beam'],
                    spec['berth_count'],
                    spec['max_vessels_at_port'],
                    spec['capacity'],
                    1 if spec.get('tidal_restriction') else 0,
                    spec.get('handling_type', 'Bulk Berth'),
                    spec.get('restrictions_note', '')
                ))
            conn.commit()

        # 2. Seed vessels if empty
        cursor.execute("SELECT COUNT(*) AS count FROM vessels")
        if cursor.fetchone()['count'] == 0:
            from vessel_registry import PROTOTYPE_VESSEL_FLEET
            for v in PROTOTYPE_VESSEL_FLEET:
                cursor.execute("""
                    INSERT OR IGNORE INTO vessels (imo, name, type, dwt, capacity, draft, loa, beam, speed_knots, current_port, current_region, available_from, available_until, status, data_provenance)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """, (
                    v['imo'],
                    v['name'],
                    v['type'],
                    v['dwt'],
                    v['capacity'],
                    v['draft'],
                    v['loa'],
                    v['beam'],
                    v['speed_knots'],
                    v['current_port'],
                    v['current_region'],
                    v['available_from'],
                    v['available_until'],
                    v['status'],
                    'PROTOTYPE_DEMO_FLEET'
                ))
            conn.commit()

        # 3. Seed freight rates if empty
        cursor.execute("SELECT COUNT(*) AS count FROM freight_rates")
        if cursor.fetchone()['count'] == 0:
            csv_path = Path(__file__).resolve().parent.parent / 'data' / 'freight_data.csv'
            if csv_path.exists():
                df = pd.read_csv(csv_path)
                for _, row in df.iterrows():
                    cursor.execute("""
                        INSERT OR IGNORE INTO freight_rates (date, route, freight_rate, bunker_price, bdi_index, commodity_price, data_source)
                        VALUES (?, ?, ?, ?, ?, ?, ?)
                    """, (
                        row['date'],
                        row['route'],
                        float(row['freight_rate']),
                        float(row['bunker_price']),
                        float(row['bdi_index']),
                        float(row['commodity_price']),
                        'SIMULATED_BENCHMARK'
                    ))
                conn.commit()
    finally:
        conn.close()

def log_forecast_audit(route: str, as_of_date: str, horizon_days: int, current_rate: float, pred: float, lower: float, upper: float):
    """Record forecast audit log in database."""
    conn = get_connection()
    try:
        change_pct = ((pred - current_rate) / max(current_rate, 1e-4)) * 100.0
        conn.execute("""
            INSERT INTO forecast_audit (route, as_of_date, horizon_days, current_rate, predicted_rate, expected_change_pct, lower_bound, upper_bound)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """, (route, as_of_date, int(horizon_days), current_rate, pred, change_pct, lower, upper))
        conn.commit()
    except Exception as e:
        print(f"Audit log error: {e}")
    finally:
        conn.close()

def log_chartering_recommendation(route: str, dest: str, cargo_qty: float, action: str, title: str, change_pct: float, risk: float, vessel: str, strategy: str):
    """Record recommendation audit log."""
    conn = get_connection()
    try:
        conn.execute("""
            INSERT INTO chartering_recommendations (route, destination_port, cargo_quantity_mt, action, title, expected_change_pct, risk_score, recommended_vessel, recommended_strategy)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (route, dest, cargo_qty, action, title, change_pct, risk, vessel, strategy))
        conn.commit()
    except Exception as e:
        print(f"Recommendation audit log error: {e}")
    finally:
        conn.close()
