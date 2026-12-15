"""
Install a REAL freight dataset and rebuild everything on it.

    python scripts/import_real_data.py my_rates.csv --name "Baltic Exchange route assessments (licensed)"

CSV columns: date, route, freight_rate, bunker_price, bdi_index, commodity_price (see data_import.py for rules).
Validation fails loudly on bad data. Afterwards: models + decision model are retrained, the DB table is refreshed,
and all API responses are labelled REAL_MARKET_DATA instead of SIMULATED_BENCHMARK.
Run `python scripts/run_backtest.py` next to regenerate the walk-forward evidence on the real series.
"""
import argparse
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import data_import


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('csv')
    ap.add_argument('--name', required=True, help='Human-readable data source name shown in the app')
    ap.add_argument('--no-retrain', action='store_true')
    a = ap.parse_args()
    try:
        rep = data_import.import_dataset(a.csv, a.name, retrain=not a.no_retrain)
    except data_import.DataValidationError as e:
        print(f"VALIDATION FAILED: {e}")
        return 2
    print(json.dumps(rep, indent=2))
    return 0


if __name__ == '__main__':
    sys.exit(main())
