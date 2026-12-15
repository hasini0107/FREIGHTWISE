# FREIGHTWISE - Code walkthrough (for explaining the project in an interview)

A guided tour of the backend in the order a request flows through it, with the "why" behind each module and the
questions an interviewer is likely to ask. Every statement here is checkable in the file named next to it.

## 0. One-minute pitch

> A dry-bulk charterer has to decide *when* to fix a ship: now, or wait for a cheaper rate. FREIGHTWISE forecasts
> freight rates, checks whether a vessel can physically call at the destination port, and turns both into a
> WAIT / CHARTER NOW / MONITOR call. The call is validated with a cost-aware walk-forward backtest. The data is
> simulated, so the project demonstrates the *method*, not real-market profit - and says so everywhere.

## 1. Data -> `data_generator.py`, `bootstrap.py`

* `FreightDataGenerator` builds 638 days of daily rates for 6 routes (trend + annual seasonality + noise, fixed seed 42).
* `StressDataGenerator` builds a harder market (regime switches, autocorrelated shocks, volatility clustering) used
  only to test whether the method survives a less friendly world.
* `bootstrap.py` regenerates any missing CSV / model / database, so a fresh clone runs with `python app.py`.

**Likely question:** *Why simulated data?* Real market feeds (Baltic Exchange) are licensed; none could be downloaded.
`scripts/import_real_data.py` validates a real CSV (gaps, spikes, duplicates), retrains everything and relabels all
outputs `REAL_MARKET_DATA`.

## 2. Forecasting -> `ml_engine.py` (`FreightForecaster`)

* **Features** (`prepare_leak_free_features`): every lag and rolling statistic uses data up to day *t-1* only.
* **One model per horizon** (7 / 15 / 30 days) instead of rescaling one 30-day model.
* **Ratio target**: the model predicts `future rate / current 7-day level`, not the raw price. Tree models cannot
  extrapolate a trending price, which used to bias forecasts downwards (documented in `docs/BUGS_FIXED.md`).
* **Ensemble**: Gradient Boosting 40 % + Random Forest 40 % + Ridge 20 %.
* **Purge gap**: `h` rows are dropped between train and test so a training target (`y_{t+h}`) never overlaps the test window.
* **Uncertainty**: interval width = empirical residual quantiles from the early half of the holdout; coverage is then
  measured on a later, disjoint half (so the quoted hit-rate is a real out-of-sample check).

**Likely questions:** *What is data leakage and how did you prevent it?* (shifted features + purge gap + scaler fitted on
train only). *Why is R² only 0.22-0.44?* Because leakage-free forecasting of a noisy series is hard; a high R² here would be a red flag.

## 3. The decision -> `decision_model.py`, `decision_service.py`, `chartering_advisor.py`

* `decision_model.py` labels history **in hindsight**: compare today's 7-day level with the average of the next *h* days.
  Change >= +2.5 % -> SECURE TONNAGE, <= -2.5 % -> WAIT, else MONITOR (2.5 % is roughly the fixture commission).
  Features never see the future; only the *label* does. A blended logistic-regression + gradient-boosting classifier
  is scored with blocked time-series cross-validation.
* `decision_service.py` is the single pipeline used by the API, the Report page and the CSV/JSON export, so they cannot disagree.
  Steps: effective horizon (limited by laycan window) -> forecast -> composite risk -> ML probabilities -> advisor.
* `chartering_advisor.py` applies **guardrails first** (urgent cargo or laycan <= 5 days -> SECURE TONNAGE; high risk ->
  MONITOR), then the ML call, then a second-opinion check against the point forecast. Weak signals abstain.

**Likely question:** *Why does the model abstain?* A forced call with ~no edge is worse than "insufficient signal".

## 4. Proof it works -> `backtest.py`, `cost_model.py`

`WalkForwardBacktest` treats every day and route as a chartering request. Every 30 days it **refits from scratch on
data whose outcome was already observable**, applies the model unchanged until the next refit, charges commission and a
congestion-scaled delay cost, and compares against fix-now, always-WAIT, random, mean-reversion, momentum and a
hindsight oracle (the unreachable ceiling). Confidence intervals use a block bootstrap (block = horizon, because
outcome windows overlap).

**Read the results honestly** (`docs/EVIDENCE.md`): the model saves about 1.5-2.2 % vs fix-now on simulated data with
95 % intervals above zero, wins on only ~45 % of individual days (bigger wins than losses), and the saving shrinks as
the assumed delay cost grows. Always-WAIT loses money, which is the bug the original advisor had.

## 5. Physical feasibility -> `port_constraint_engine.py`

* Draft test uses **available draft = port draft - UKC margin (0.5 m)**; LOA and beam are checked too; missing data is a rejection, not a pass.
* **Erlang-C (M/M/c)**: a port with `c` berths, arrival rate `lambda` and service rate `mu`, offered load `A = lambda/mu`.
  `erlang_c(c, A)` returns the probability an arriving vessel has to queue; expected wait follows from it.
  The 72 % utilisation is an **assumption** (no live port-call data) and is listed in the API response.
* It is a screening tool, not a navigational safety certificate (no squat, tide, trim).

**Likely question:** *Why Erlang-C?* Berths are parallel servers with random arrivals and service times; it is the
standard closed-form model for that, and it needs no data we do not have.

## 6. Optimisation -> `optimization_engine.py`

Infeasible vessel-port pairs are removed first. Survivors are scored on cost, time and risk with weights per priority
(`PRIORITY_WEIGHTS`: BALANCED 45/30/25, LOWEST_COST 70/15/15, SHORTEST_DURATION 20/60/20, LOWEST_RISK 20/20/60).
It also compares splitting a Capesize parcel into several Supramax voyages at a draft-limited port against diverting
to a deepwater port.

## 7. Operations -> `feedback.py`, `security.py`, `routes/`, `app.py`

* `feedback.py` logs every recommendation, later **resolves** it against what really happened, and reports live accuracy,
  data staleness (> 7 days) and feature drift (WATCH 0.75 sigma, ALERT 1.5 sigma). Exposed as `feedback.monitoring_summary()`, served by `routes/monitoring_routes.py` (`GET /api/monitoring`) (API only; no UI page).
* `security.py`: optional `X-API-Key` (constant-time compare), per-IP sliding-window rate limit, security headers.
  The default limiter is in-process memory (per worker); `RATE_LIMIT_REDIS_URL` switches to a shared Redis counter (`RedisFixedWindowLimiter`) that falls back to the in-process one if Redis fails.
* `routes/*.py` are thin Flask blueprints; the logic lives in the engines above, which keeps them unit-testable (`backend/tests`, 115 tests).

## 8. Frontend -> `frontend/src`

React 18 + Vite 7 + Tailwind + Recharts 3. `App.jsx` holds shared state and switches pages; `pages/` has one file per screen
(Command Centre, Route Explorer, Fleet Feasibility, Port Constraints, Advisor, Report). `npm test` renders the real
pages and charts in jsdom against payloads captured from the real backend (`src/test-fixtures`).

## 9. Be ready to state the limitations yourself

1. Data is simulated; results show the method, not market skill.
2. The delay cost and port utilisation are assumptions (sensitivity shown in `docs/EVIDENCE.md` 1c).
3. The backtest omits the live advisor's guardrails and forecast veto (stated in `docs/EVIDENCE.md`).
4. Rate-limiting is per process; the API key in a browser bundle is a shared secret, not user authentication.
5. Port screening is not navigational advice.

Saying these before you are asked is the strongest signal of engineering maturity you can give.
