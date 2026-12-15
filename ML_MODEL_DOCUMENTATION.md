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

The label column for horizon *h* is `rate[t + h]`, created with `shift(-h)`. **Models are trained on the stationary ratio `rate[t + h] / rolling_mean_7[t]`** and converted back to $/MT, because tree ensembles cannot extrapolate a trending price level (the earlier raw-level target made them under-forecast by ~2–6 $/MT, a built-in "rates are falling" bias). A unit test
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
| +7 days | 0.74 (26% lower error) | 0.39 | 13.7% | 84.2% (range 67–94%) |
| +15 days | 0.70 (30% lower error) | 0.39 | 13.3% | 86.3% (range 80–93%) |
| +30 days | 0.63 (37% lower error) | 0.36 | 13.6% | 86.3% (range 79–93%) |

The ensemble beats the naive baseline in **18/18** route-horizon combinations
(MAE ratio between **0.583 and 0.819**) and beats the historical-mean baseline in 18/18.
Mean interval hit-rate across all combinations is **85.6%** against a nominal 90%.

<details><summary>Per-route, per-horizon detail</summary>

| Route | Horizon | Ensemble MAE ($/MT) | Naive MAE | Ratio | R² | MAPE | Interval hit-rate | Eval points |
|---|---|---|---|---|---|---|---|---|
| C18 | +7d | 14.79 | 20.03 | 0.738 | 0.274 | 13.0% | 94.4% | 54 |
| C18 | +15d | 14.19 | 18.94 | 0.749 | 0.275 | 12.6% | 93.3% | 45 |
| C18 | +30d | 14.54 | 23.48 | 0.619 | 0.283 | 12.9% | 92.9% | 28 |
| P10 | +7d | 11.86 | 17.32 | 0.685 | 0.421 | 14.5% | 85.2% | 54 |
| P10 | +15d | 11.02 | 16.50 | 0.668 | 0.460 | 13.7% | 88.9% | 45 |
| P10 | +30d | 12.22 | 19.52 | 0.626 | 0.370 | 15.2% | 85.7% | 28 |
| P12 | +7d | 9.96 | 13.76 | 0.724 | 0.422 | 13.7% | 81.5% | 54 |
| P12 | +15d | 9.00 | 14.60 | 0.616 | 0.472 | 12.4% | 80.0% | 45 |
| P12 | +30d | 9.57 | 16.41 | 0.583 | 0.394 | 13.0% | 85.7% | 28 |
| P9 | +7d | 10.43 | 13.84 | 0.754 | 0.375 | 12.8% | 90.7% | 54 |
| P9 | +15d | 10.77 | 14.76 | 0.730 | 0.321 | 13.3% | 88.9% | 45 |
| P9 | +30d | 10.44 | 15.51 | 0.673 | 0.335 | 12.7% | 89.3% | 28 |
| R15 | +7d | 10.36 | 14.54 | 0.712 | 0.410 | 12.8% | 87.0% | 54 |
| R15 | +15d | 10.55 | 14.17 | 0.745 | 0.391 | 12.9% | 86.7% | 45 |
| R15 | +30d | 11.00 | 17.24 | 0.638 | 0.335 | 13.5% | 85.7% | 28 |
| S11 | +7d | 8.51 | 10.39 | 0.819 | 0.435 | 15.4% | 66.7% | 54 |
| S11 | +15d | 8.20 | 11.40 | 0.719 | 0.411 | 15.0% | 80.0% | 45 |
| S11 | +30d | 8.03 | 12.14 | 0.661 | 0.430 | 14.6% | 78.6% | 28 |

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
- Forecaster uses a single chronological holdout (~120 days); the decision model uses blocked cross-validation.
- Interval hit-rates are measured on very small samples.
- Point forecasts only at 7 / 15 / 30 days.
- The API key is optional (off by default) and the default rate limiter is per worker; set `RATE_LIMIT_REDIS_URL` for a shared limiter. Neither is user authentication.
- Backtested savings are modest (about 1.5-2.2% on the shipped simulation) and exclude the live advisor's guardrails; see `docs/EVIDENCE.md`.

## 9. Reproduce

```bash
cd backend
pip install -r requirements.txt
python setup.py            # regenerate data, retrain all models, print a health check
pytest                     # 115 backend tests (+ npm test in frontend/), including leakage, purge-gap and fresh-clone checks
```

## 10. Chartering decision model (WAIT / CHARTER NOW / MONITOR)

`backend/decision_model.py` is a separate classifier that decides *when to fix tonnage*.

- **Target (hindsight):** for each day *t* and horizon *h* ∈ {7, 15, 30}, compare the 7-day market benchmark at *t*
  with the mean rate over days *t+1…t+h*. A rise ≥ 2.5% → `SECURE TONNAGE` (charter now); a fall ≥ 2.5% → `WAIT`;
  otherwise `MONITOR`. 2.5% ≈ typical brokerage + address commission.
- **Features (9, ratios only, all ≤ t):** spot vs 7-day mean, 7/30/90-day level ratios, 30-day dispersion, 14-day
  momentum, calendar phase (sin/cos), BDI 7-vs-30-day momentum. One pooled model serves all six routes.
- **Model:** multinomial logistic regression (+ optional shallow gradient boosting; blend weight chosen on out-of-fold
  log-loss). Probabilities are smoothed so none is reported above ~98%.
- **Validation:** 6-block time-series cross-validation across all seasons with a *h+1*-day purge gap each side, plus a
  strict forward hold-out (last 20% of dates). Blend weight and the minimum-confidence threshold are chosen on
  out-of-fold predictions only.

| Horizon | Accuracy | Majority-class baseline | Wrong-direction calls | Avg saving vs fix-now | Always-WAIT saving | Hindsight-perfect saving | Forward hold-out accuracy |
|---|---|---|---|---|---|---|---|
| +7 days | 61.0% | 39.5% | 13.5% | 2.35% | 0.25% | 3.17% | 66.4% |
| +15 days | 68.4% | 41.1% | 7.0% | 2.58% | 0.51% | 3.03% | 72.6% |
| +30 days | 76.3% | 46.6% | 2.8% | 3.44% | 0.9% | 3.68% | 81.6% |

*Saving vs fix-now*: average % saved against fixing immediately (WAIT pays the following-*h*-day average, MONITOR splits
the parcel half now / half later). The forward hold-out window (May–Aug 2026) is a seasonal decline, so "always WAIT" looks
strong there by construction; the blocked CV is the representative figure.

**Guardrails around the ML call (in `chartering_advisor.py`):** urgent cargo or laycan ≤ 5 days → `SECURE TONNAGE`;
composite risk ≥ 70 → `MONITOR`; the ML call is downgraded to `MONITOR` if the rate forecast points the opposite way
or confidence is below the validated threshold. The decision horizon is capped by the laycan window.

**Limits:** no model can be "perfect" here. When the underlying expected change is near zero (e.g. P9, S11 at the time of
writing) the data cannot resolve the direction and calls there are inherently low-reliability. Strong-signal routes match
the true expected outcome. All of this is on simulated data.

Evidence is stored in the model bundle (`CharteringDecisionModel.evaluation_report()`) and summarised on the Report page.


## 11. Walk-forward backtest, stress market and monitoring

The decision model is additionally evaluated by `backend/backtest.py`: a daily replay with 30-day refits on past-only data,
commission and port-aware delay costs, six baselines, a hindsight oracle and block-bootstrap intervals, on both the shipped
simulation and a harder regime-switching "stress market" (`StressDataGenerator`). Full tables, the exact protocol, which
policy is and is not covered by the backtest, and the known weaknesses are in [`docs/EVIDENCE.md`](docs/EVIDENCE.md). Live outcome
resolution and drift monitoring: `backend/feedback.py` (`monitoring_summary()`), served at `GET /api/monitoring` (API only; no UI page).

Signal strength (probability margin) and per-route reliability are stored with the model: at 30 days, STRONG calls were right
about 89% of the time and WEAK calls about 50%, so WEAK calls abstain.
