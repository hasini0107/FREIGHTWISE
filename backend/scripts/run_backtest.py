"""
Regenerate reports/backtest_report.json (walk-forward backtest with costs on two simulated markets).

    python scripts/run_backtest.py            # ~1-2 minutes
    python scripts/run_backtest.py --quick    # 15-day horizon only, ~15 s (smoke test)
"""
import argparse
import json
import sys
from pathlib import Path

BACKEND = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND))

import pandas as pd

from backtest import WalkForwardBacktest
from data_generator import StressDataGenerator


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--quick', action='store_true')
    ap.add_argument('--destination', default='Visakhapatnam')
    args = ap.parse_args()
    horizons = (15,) if args.quick else (7, 15, 30)
    n_boot = 100 if args.quick else 400

    shipped = pd.read_csv(BACKEND / 'data' / 'freight_data.csv')
    import data_source
    label = ('active dataset (real market data)' if not data_source.is_simulated()
             else 'shipped simulation (trend + season + i.i.d. noise)')
    import datetime
    out = {'generated_at': datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds'),
           'data_provenance': data_source.provenance(), 'datasets': {}}
    out['datasets']['active'] = WalkForwardBacktest(
        shipped, horizons=horizons, destination=args.destination, n_boot=n_boot, dataset_label=label).run()
    if data_source.is_simulated():
        stress = StressDataGenerator().generate_freight_data()
        out['datasets']['stress'] = WalkForwardBacktest(
            stress, horizons=horizons, first_test_day=400, destination=args.destination, n_boot=n_boot,
            dataset_label='stress simulation (regime shifts, autocorrelation, volatility clustering)').run()
    path = BACKEND / 'reports' / ('backtest_report_quick.json' if args.quick else 'backtest_report.json')
    path.parent.mkdir(exist_ok=True)
    path.write_text(json.dumps(out, indent=2), encoding='utf-8')
    for name, rep in out['datasets'].items():
        for h, ev in rep['horizons'].items():
            m = ev['policies']['model (this system)']
            print(f"[{name}] +{h}d  model saves {m['avg_saving_vs_fix_now_pct']}% vs fix-now (95% CI {m['ci95_saving_pct']}), "
                  f"always-wait {ev['policies']['always wait']['avg_saving_vs_fix_now_pct']}%, oracle {ev['policies']['hindsight oracle (ceiling)']['avg_saving_vs_fix_now_pct']}%")
    print(f"Wrote {path}")
    return 0


if __name__ == '__main__':
    sys.exit(main())
