# FREIGHTWISE — Machine Learning Model Documentation

This document describes exactly what the forecasting code in `backend/ml_engine.py` does, how it is
evaluated, and what the numbers do and do not mean. All figures below were produced by the code in this
repository (`python setup.py`) and are regenerated on every retrain.

> **Read this first:** the freight series is **simulated** (see *Data* below). The results demonstrate a
> leak-free forecasting *methodology*; they are not evidence of performance on real freight markets.

---

## 1. Data

`backend/data_generator.py` produces 638 daily observations (2025-01-01 → 2026-09-30) for each of 6 routes
(3,828 rows) with a fixed seed, so the dataset is fully reproducible. Each route's freight rate is:

```
rate(day) = base + trend × day + seasonal_amplitude × sin(2π·day/365) + Normal(0, 0.15 × base)
```

Companion series (`bunker_price`, `bdi_index`, `commodity_price`) follow the same annual cycle plus independent
noise. Because the signal is *trend + one annual sine + i.i.d. noise*, a model can learn the seasonal curve, but
the i.i.d. noise is unpredictable by construction. That caps achievable R² and is why R² here is modest.

Generated files (`backend/data/freight_data.csv`, `backend/models/*.pkl`, `backend/database/*.db`) are **not
committed**; `backend/bootstrap.py` recreates them on first run.

## 2. Features (19, all computed from information available at day *t*)

| Group | Features |
|---|---|
| Current / lagged rate | `freight_rate_t`, `freight_lag1`, `freight_lag7`, `freight_lag14`, `freight_lag30` |
| Rolling statistics | `rolling_mean_7`, `rolling_mean_30`, `rolling_std_7`, `rolling_volatility_7` |
| Momentum | `price_momentum_7`, `price_momentum_30` |
| Market context | `bunker_t`, `bdi_t`, `commodity_t` |
| Calendar | `day_of_week`, `month`, `quarter`, `sin_doy`, `cos_doy` |

The target for horizon *h* is `rate[t + h]`, created with `shift(-h)`. A unit test
(`test_no_target_leakage_in_features`) checks row by row that features never use future data.

## 3. Models and training

- **Direct multi-horizon forecasting:** a separate model bundle is trained for **7, 15 and 30 days**
  (not one model scaled to other horizons). Requesting another `days_ahead` uses the nearest trained horizon.
- **Ensemble per bundle:** Gradient Boosting (weight 0.40), Random Forest (0.40), Ridge regression (0.20).
  Features are standardised with a scaler fitted on the training slice only.
- **Chronological split:** first 80% train / last 20% holdout (≈120 days). **No shuffling.**
- **Purge gap:** the last *h* training rows are dropped so no training target overlaps the holdout window.
- No hyper-parameter search and no cross-validation across folds were performed; settings are fixed.

## 4. Baselines

Every result is compared with two baselines on the same holdout:

1. **Naive persistence** — predict that the rate *h* days ahead equals today's rate.
2. **Historical mean** — predict the mean of the training targets.

## 5. Results (simulated data, out-of-sample holdout)

| Horizon | MAE vs naive baseline (mean ratio) | Mean R² | Mean MAPE | Interval hit-rate (nominal 90%) |
|---|---|---|---|---|
| +7 days | 0.76 (24% lower error) | 0.37 | 13.5% | 87.6% (range 80–96%) |
| +15 days | 0.73 (27% lower error) | 0.36 | 13.3% | 89.3% (range 84–96%) |
| +30 days | 0.64 (36% lower error) | 0.33 | 13.5% | 88.1% (range 82–96%) |

The ensemble beats the naive baseline in **18/18** route-horizon combinations
(MAE ratio between **0.603 and 0.801**) and beats the historical-mean baseline in all 18.
Mean interval hit-rate across all combinations is **88.3%** against a nominal 90%.

<details><summary>Per-route, per-horizon detail</summary>

| Route | Horizon | Ensemble MAE ($/MT) | Naive MAE | Ratio | R² | MAPE | Interval hit-rate | Eval points |
|---|---|---|---|---|---|---|---|---|
| C18 | +7d | 14.73 | 20.03 | 0.736 | 0.291 | 12.5% | 96.3% | 54 |
| C18 | +15d | 15.17 | 18.94 | 0.801 | 0.225 | 13.0% | 95.6% | 45 |
| C18 | +30d | 14.76 | 23.48 | 0.628 | 0.257 | 12.7% | 89.3% | 28 |
| P10 | +7d | 11.88 | 17.32 | 0.686 | 0.403 | 14.1% | 79.6% | 54 |
| P10 | +15d | 11.41 | 16.50 | 0.692 | 0.410 | 13.8% | 86.7% | 45 |
| P10 | +30d | 12.01 | 19.52 | 0.615 | 0.345 | 14.5% | 85.7% | 28 |
| P12 | +7d | 10.48 | 13.76 | 0.761 | 0.371 | 13.9% | 94.4% | 54 |
| P12 | +15d | 9.47 | 14.60 | 0.649 | 0.422 | 12.8% | 91.1% | 45 |
| P12 | +30d | 9.90 | 16.41 | 0.603 | 0.355 | 13.1% | 96.4% | 28 |
| P9 | +7d | 10.92 | 13.84 | 0.789 | 0.353 | 12.9% | 88.9% | 54 |
| P9 | +15d | 11.13 | 14.76 | 0.754 | 0.313 | 13.3% | 91.1% | 45 |
| P9 | +30d | 10.97 | 15.51 | 0.707 | 0.321 | 13.0% | 89.3% | 28 |
| R15 | +7d | 11.45 | 14.54 | 0.788 | 0.338 | 13.4% | 87.0% | 54 |
| R15 | +15d | 11.04 | 14.17 | 0.779 | 0.353 | 13.0% | 86.7% | 45 |
| R15 | +30d | 11.34 | 17.24 | 0.657 | 0.313 | 13.4% | 82.1% | 28 |
| S11 | +7d | 8.25 | 10.39 | 0.794 | 0.440 | 14.4% | 79.6% | 54 |
| S11 | +15d | 8.07 | 11.40 | 0.708 | 0.435 | 14.2% | 84.4% | 45 |
| S11 | +30d | 7.96 | 12.14 | 0.656 | 0.418 | 14.3% | 85.7% | 28 |

</details>

**How to read these numbers**

- MAE is in $/MT on the simulated scale. MAPE ≈ 13% reflects the injected 15% noise floor.
- The improvement over "no change" mostly comes from learning the annual seasonal curve and trend.
- R² of 0.2–0.4 is expected: most of the remaining variance is i.i.d. noise by construction.

## 6. Uncertainty intervals

Prediction intervals use **split-conformal-style residual quantiles**:

1. The holdout is split chronologically in two. The **early half** is used to compute absolute-error quantiles
   (80th / 90th / 95th percentile) of the ensemble.
2. The **later half**, separated from the calibration half by a purge gap of *h* rows, is used only to measure
   how often the true value falls inside the 90% interval (`holdout_coverage_pct` / `empirical_coverage_pct`).

Measuring coverage on the same residuals that set the quantile would make "90% coverage" true by construction,
so the code deliberately does not do that. Evaluation slices are small (28–54 points), so individual hit-rates
move around (observed range roughly 80–96%); treat them as indicative, not precise.
A regression test (`test_interval_coverage_is_measured_out_of_sample`) enforces that the two slices are disjoint.

## 7. Non-ML components (rule-based by design)

| Component | Implementation |
|---|---|
| Port availability | M/M/c (Erlang-C) berth queue on each port's berth count, with an **assumed** 72% utilisation and fixed turnaround (modelled estimate, no live port-call data) (`port_constraint_engine.py`) |
| Port compatibility | Hard physical checks on draft (port depth minus a fixed 0.5 m UKC margin), LOA and beam. Screening estimate only: excludes squat, tide, density and swell |
| Chartering advisor | Explicit rules on forecast change, risk score and laycan flexibility (`chartering_advisor.py`) |
| Assistant / "copilot" | Rule-based knowledge engine with regular expressions — **not** an LLM |
| Fleet registry, sea routes | Hand-written prototype data for demonstration — **not** live AIS |

## 8. Known limitations

- Simulated data only; no real freight or BDI history is used.
- Single chronological holdout (~120 days); no rolling-origin cross-validation.
- Interval hit-rates are measured on very small samples.
- Point forecasts only at 7 / 15 / 30 days.
- The REST API has no authentication or rate limiting; it is a demonstration service.

## 9. Reproduce

```bash
cd backend
pip install -r requirements.txt
python setup.py            # regenerate data, retrain all models, print a health check
pytest                     # 79 backend tests (+ npm test in frontend/), including leakage, purge-gap and fresh-clone checks
```
