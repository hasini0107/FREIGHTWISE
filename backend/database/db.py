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

# Columns added after the first release; applied idempotently so older databases upgrade in place.
FEEDBACK_COLUMNS = [
    ('as_of_date', 'DATE'), ('horizon_days', 'INTEGER'), ('decision_label', 'VARCHAR(16)'),
    ('decision_source', 'VARCHAR(32)'), ('prob_wait', 'REAL'), ('prob_monitor', 'REAL'), ('prob_secure', 'REAL'),
    ('signal_strength', 'VARCHAR(12)'), ('market_level', 'REAL'),
    ('outcome_status', "VARCHAR(12) DEFAULT 'PENDING'"), ('realized_future_avg', 'REAL'),
    ('realized_change_pct', 'REAL'), ('realized_outcome', 'VARCHAR(32)'), ('decision_correct', 'INTEGER'),
    ('direction_wrong', 'INTEGER'), ('resolved_at', 'TIMESTAMP'),
]


def _migrate(conn):
    existing = {r['name'] for r in conn.execute("PRAGMA table_info(chartering_recommendations)").fetchall()}
    for col, ddl in FEEDBACK_COLUMNS:
        if col not in existing:
            conn.execute(f"ALTER TABLE chartering_recommendations ADD COLUMN {col} {ddl}")


def init_db():
    """Initialize database tables from schema.sql and apply additive migrations."""
    conn = get_connection()
    try:
        with open(SCHEMA_FILE, 'r', encoding='utf-8') as f:
            schema_script = f.read()
        conn.executescript(schema_script)
        _migrate(conn)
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

def log_chartering_recommendation(route: str, dest: str, cargo_qty: float, action: str, title: str, change_pct: float, risk: float, vessel: str, strategy: str, feedback: dict = None):
    """Record recommendation audit log."""
    conn = get_connection()
    try:
        fb = feedback or {}
        pr = fb.get('probabilities') or {}
        if fb.get('as_of_date'):
            dup = conn.execute(
                "SELECT 1 FROM chartering_recommendations WHERE route=? AND destination_port=? AND cargo_quantity_mt=? AND action=? "
                "AND as_of_date=? AND horizon_days=? LIMIT 1",
                (route, dest, cargo_qty, action, fb.get('as_of_date'), fb.get('horizon_days'))).fetchone()
            if dup:
                return      # identical recommendation already logged for this data date
        conn.execute("""
            INSERT INTO chartering_recommendations (route, destination_port, cargo_quantity_mt, action, title, expected_change_pct, risk_score, recommended_vessel, recommended_strategy,
                as_of_date, horizon_days, decision_label, decision_source, prob_wait, prob_monitor, prob_secure, signal_strength, market_level, outcome_status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (route, dest, cargo_qty, action, title, change_pct, risk, vessel, strategy,
              fb.get('as_of_date'), fb.get('horizon_days'), fb.get('decision_label'), fb.get('decision_source'),
              pr.get('WAIT'), pr.get('MONITOR'), pr.get('SECURE TONNAGE'), fb.get('signal_strength'), fb.get('market_level'),
              'PENDING' if fb.get('as_of_date') else None))
        conn.commit()
    except Exception as e:
        print(f"Recommendation audit log error: {e}")
    finally:
        conn.close()
