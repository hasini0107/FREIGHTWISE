# Running FREIGHTWISE on real data

The repository ships with a SIMULATED dataset so it works offline. To use real market data:

## 1. Prepare one CSV

One row per route per calendar day, columns exactly:

```
date,route,freight_rate,bunker_price,bdi_index,commodity_price
2024-01-01,C18,18.40,612.0,1534,132.5
...
```

* `route`: `C18, P9, P10, S11, P12, R15` (all six required)
* `freight_rate` in USD per tonne, `bunker_price` USD per tonne, `bdi_index` points, `commodity_price` any consistent benchmark
* Suggested sources: Baltic Exchange route assessments (licensed) or a broker feed for rates; the Baltic Dry Index; EIA or
  a bunker-price provider for fuel; a benchmark coal / iron-ore price. Use at least ~400 daily rows per route (2 years is better).

## 2. Import (validates strictly, then retrains everything)

```bash
cd backend
python scripts/import_real_data.py my_rates.csv --name "Baltic Exchange route assessments"
python scripts/run_backtest.py          # regenerate the walk-forward evidence on the real series
```

Validation fails loudly on: missing columns or routes, unknown route codes, unparseable dates, duplicate (route, date),
non-positive prices, gaps longer than 3 days (shorter gaps are forward-filled and reported), spikes more than 4x the
30-day median (usually unit or typo errors), or fewer than 400 rows per route.

After import every API response, report and model bundle is labelled `REAL_MARKET_DATA`, the stored backtest report and the
`feedback.monitoring_summary()` payload stop saying "simulated", and the stress-market comparison is dropped from the backtest.

## 3. Keep it fresh and measure it live

```bash
python scripts/append_rates.py new_rows.csv     # appends, validates, resolves pending recommendations
```

`feedback.monitoring_summary()` (also `GET /api/monitoring`) then reports live accuracy against what actually happened, plus drift. A data-staleness flag appears
after 7 days without new rows.

## 4. Things you will probably want to change

* `cost_model.py`: commission and delay-cost assumptions for your business.
* `CharteringDecisionModel.BAND` (2.5%): the minimum rate move that is worth acting on.
* Real freight is more autocorrelated and less seasonal-noise-driven than the simulation; expect the model's relative
  strengths to change. Trust only what the backtest on your own data shows.
