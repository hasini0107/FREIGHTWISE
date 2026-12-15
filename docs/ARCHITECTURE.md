# FREIGHTWISE - Architecture

## System overview

```mermaid
flowchart LR
    subgraph Data
      CSV[(freight_data.csv<br/>6 routes, daily)]
      MARK[data_source.json<br/>SIMULATED or REAL]
      IMP[data_import.py<br/>validate / append]
    end
    subgraph Models
      FC[FreightForecaster<br/>GB + RF + Ridge, ratio target]
      DMOD[CharteringDecisionModel<br/>logistic + boosting classifier]
    end
    subgraph Decision pipeline
      SVC[decision_service.assess_market]
      RISK[RiskAnalyzer + Erlang-C port queue]
      ADV[CharteringAdvisor<br/>guardrails + ML call]
    end
    subgraph Evidence
      BT[backtest.py<br/>walk-forward with costs]
      FB[feedback.py<br/>outcomes + drift]
      DB[(SQLite<br/>recommendation log)]
    end
    API[Flask API + security.py]
    UI[React UI<br/>Advisor, Report]

    IMP --> CSV
    IMP --> MARK
    CSV --> FC
    CSV --> DMOD
    CSV --> BT
    FC --> SVC
    DMOD --> SVC
    RISK --> SVC
    SVC --> ADV
    ADV --> API
    API --> UI
    API --> DB
    DB --> FB
    CSV --> FB
    BT --> API
    FB --> API
```

## One decision, step by step

```mermaid
sequenceDiagram
    participant U as User (Advisor page)
    participant A as API
    participant S as decision_service
    participant F as Forecaster
    participant D as Decision model
    participant V as Advisor rules
    U->>A: route, destination, horizon, laycan, urgency
    A->>S: assess_market(...)
    S->>S: effective horizon = fit inside laycan window
    S->>F: forecast vs 7-day market benchmark
    S->>D: P(WAIT), P(MONITOR), P(CHARTER NOW), signal strength
    S->>S: delay cost = f(horizon, destination port queue probability)
    S->>V: recommend_market_entry(...)
    V->>V: 1 urgent or laycan <= 5 days -> CHARTER NOW
    V->>V: 2 composite risk >= 70 -> MONITOR
    V->>V: 3 ML call, then gates: low confidence, WEAK signal,<br/>forecast disagrees, saving < delay cost
    V-->>A: decision + probabilities + reasons + evidence
    A->>A: log recommendation for later outcome resolution
    A-->>U: report
```

## Module map

| Module | Responsibility |
|---|---|
| `ml_engine.py` | Per-route multi-horizon rate forecaster (stationary ratio target, leak-free features, purge gaps, interval calibration) |
| `decision_model.py` | WAIT / MONITOR / CHARTER NOW classifier, hindsight labels, blocked CV, signal strength, per-route reliability |
| `decision_service.py` | Single pipeline shared by the UI, API and CSV/JSON export (they cannot disagree) |
| `chartering_advisor.py` | Guardrails, ML call gates, explanations, contract strategy |
| `cost_model.py` | Commission and delay-cost assumptions shared by advisor and backtest |
| `backtest.py` | Walk-forward backtest: refits every 30 days, costs, baselines, block-bootstrap CIs |
| `feedback.py` | Resolves logged recommendations against realized rates, live accuracy, staleness, feature drift |
| `data_import.py`, `data_source.py` | Strict real-data validation, append, provenance marker |
| `security.py` | Optional API key, rate limiting (in-process or shared Redis), security headers |
| `routes/monitoring_routes.py` | `GET /api/monitoring`: serves `feedback.monitoring_summary()` |
| `port_constraint_engine.py` | Under-keel clearance, tidal windows, M/M/c (Erlang-C) berth queue |
| `optimization_engine.py` | Vessel / port / voyage-splitting cost optimization |

## Frontend delivery

Each page is a `React.lazy` chunk and vendor code is split into `react`, `charts`, `icons` and `vendor` chunks (`vite.config.js`), so the first load downloads a ~30 kB entry chunk plus the page in view instead of one ~1 MB bundle. `npm run check:bundle` enforces the budget in CI.

## Design decisions worth defending

* **Why a classifier, not "forecast then threshold"?** Thresholding a noisy point forecast produced a permanent WAIT bias.
  The classifier is trained on the quantity that matters (was waiting cheaper than fixing now?) and is scored on it.
* **Why a 7-day market benchmark?** A fixture is struck against the prevailing market, not one day's print.
* **Why abstain?** Calls with a small probability margin were right only about half the time out-of-sample. Saying
  "insufficient signal" is worth more than a coin-flip dressed up as a recommendation.
* **Why one shared decision service?** The report page and the CSV export used to carry separate logic and could disagree.
