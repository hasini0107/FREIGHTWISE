"""
Append newer daily rows and resolve pending recommendations (feeds the live-accuracy tracking in feedback.py).

    python scripts/append_rates.py new_rows.csv
"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import data_import


def main() -> int:
    if len(sys.argv) != 2:
        print(__doc__)
        return 1
    try:
        print(json.dumps(data_import.append_rates(sys.argv[1]), indent=2))
    except data_import.DataValidationError as e:
        print(f"VALIDATION FAILED: {e}")
        return 2
    return 0


if __name__ == '__main__':
    sys.exit(main())
