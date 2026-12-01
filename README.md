# FREIGHTWISE — Maritime Freight Intelligence & Vessel Chartering Decision Support Platform

[![CI](https://img.shields.io/badge/CI-GitHub%20Actions-blue.svg)](.github/workflows/ci.yml)
[![Python](https://img.shields.io/badge/Python-3.12-blue.svg)](https://www.python.org/)
[![React](https://img.shields.io/badge/React-18-cyan.svg)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-4-purple.svg)](https://vitejs.dev/)
[![Flask](https://img.shields.io/badge/Flask-3-black.svg)](https://flask.palletsprojects.com/)
[![Data](https://img.shields.io/badge/Data-simulated-orange.svg)](#-measured-results)

> Technical decision-support platform for dry bulk maritime freight rate forecasting, multi-voyage cargo allocation, and port constraint compliance along Indian import corridors.

---

## 📌 Executive Summary

**FREIGHTWISE** is a full-stack maritime analytics and operational decision-support platform. It assists commercial cargo charterers, industrial importers (steel, power, cement), and logistics planners in:

1. **Forecasting Dry Bulk Freight Rates** over 7-, 15- and 30-day horizons using a leak-free weighted machine learning ensemble (trained on **simulated** data — see Measured Results).
2. **Validating Port Constraints** along a 3-axis physical matrix (Draft, LOA, Beam) for major Indian ports.
3. **Optimizing Voyage Logistics** via Multi-Criteria Decision Analysis (MCDA), evaluating direct restricted discharge versus deepwater diversion transshipment.
4. **Advising on Commercial Chartering** (Secure Tonnage vs. Delay/Wait) with commercially sound market logic.
5. **Simulating Supply-Chain Shocks** (geopolitical chokepoint closures, monsoonal delays, canal blockages) with truthful net economic benefit evaluation.

---
Live Application:
- Frontend (Netlify): https://freightwise-maritime.netlify.app/
- Backend API (Render): https://freightwise-backend-hg22.onrender.com

## 🏛️ System Architecture

```
┌──────────────────────────────────────────────────────────────────────────────────┐
│                         FREIGHTWISE ENTERPRISE ARCHITECTURE                      │
└──────────────────────────────────────────────────────────────────────────────────┘

                       CLIENT INTERACTION LAYER (Frontend)
    ┌────────────────────────────────────────────────────────────────────────┐
    │  React 18  •  Vite  •  Tailwind CSS  •  Recharts  •  Lucide Icons     │
    │  - Command Centre Dashboard (simulated market data)                     │
    │  - 30-Day Sequential Forecast Visualizer with Empirical Uncertainty   │
    │  - Multi-Criteria Shipment Optimization Console                       │
    │  - Global Route Explorer & Interactive Maritime GIS Map               │
    │  - Port Bathymetry & 3-Axis Compatibility Checker                     │
    │  - Fleet Registry & Demo Tracking Viewer                              │
    │  - Chokepoint & Crisis Economic Simulation Sandbox                    │
    │  - Maritime Domain Knowledge Assistant (Rule-Based Dialogue)          │
    └───────────────────────────────────┬────────────────────────────────────┘
                                        │ JSON REST APIs (HTTP / Port 5000)
                                        ▼
                      APPLICATION LOGIC LAYER (Flask REST API)
    ┌────────────────────────────────────────────────────────────────────────┐
    │  Flask Application Factory (`backend/app.py`)                          │
    │  ├── Forecast Routes (/api/forecast, /api/model-evaluation)           │
    │  ├── Vessel Routes (/api/vessel-specs, /api/vessel-availability)      │
    │  ├── Port Routes (/api/port-info, /api/port-availability)             │
    │  ├── Chartering Routes (/api/chartering-recommendation)               │
    │  ├── Optimization Routes (/api/optimize-shipment)                     │
    │  ├── Disaster Routes (/api/disaster-simulation)                       │
    │  ├── Assistant Routes (/api/chat)                                     │
    │  └── Report Routes (/api/export-report)                               │
    └───────────────────┬───────────────────────────────┬────────────────────┘
                        │                               │
                        ▼                               ▼
       CORE COMPUTATIONAL ENGINES               DATA PERSISTENCE LAYER
  ┌─────────────────────────────────────┐    ┌────────────────────────────────┐
  │ 1. Machine Learning Engine          │    │ SQLite Database                │
  │    (`backend/ml_engine.py`)         │    │ (`backend/database/`)          │
  │    - Leak-free shifted features     │    │ - freight_history              │
  │    - 3-model weighted ensemble      │    │ - vessel_specifications        │
  │    - Empirical residual uncertainty │    │ - port_specifications          │
  │                                     │    │ - fleet_registry               │
  │ 2. Port Constraint Engine           │    │ - ml_model_metadata            │
  │    (`backend/port_constraint_engine.py`) │ - decision_audit_log           │
  │    - 3-axis compatibility matrix    │    │ - simulation_logs              │
  │    - M/M/c (Erlang-C) berth queue   │    └────────────────────────────────┘
  │    - Multi-voyage cargo splitting   │                   ▲
  │                                     │                   │ Auto-Seeding
  │ 3. Optimization Engine              │    ┌──────────────┴─────────────────┐
  │    (`backend/optimization_engine.py`)│   │ Baltic Benchmark Datasets       │
  │    - 4 MCDA priority profiles       │    │ (`backend/data/*.csv`)         │
  │    - Deepwater diversion analysis   │    │ - 6 Corridors (3,828 records)  │
  │                                     │    │ - Bunker Fuel & BDI Indices    │
  │ 4. Chartering Advisor & Assistant   │    │ - Commodity Benchmark CIF      │
  │    (`backend/chartering_advisor.py`)│    └────────────────────────────────┘
  └─────────────────────────────────────┘
```

---

## 🔬 Core Engineering Innovations

### 1. Leak-Free Multi-Horizon Machine Learning Forecasting
- **The Problem in Conventional Models**: Many time-series implementations inadvertently compute rolling metrics (7-day or 30-day means) on datasets that include day $t$, or scale a single 30-day prediction with mathematical ratios for other horizons.
- **The FREIGHTWISE Multi-Horizon Fix**: In `ml_engine.py`, dedicated ensemble models are trained for each distinct horizon ($h \in \{7, 15, 30\}$ days). All lag terms and rolling calculations strictly reference observations $\le t-1$.
- **Temporal Purge Gap**: An explicit buffer of $h$ observations is purged immediately before the test partition, preventing training targets ($y_{t+h}$) from leaking into the test window.
- **Ensemble Composition**: Weighted ensemble of **Gradient Boosting (40%)**, **Random Forest (40%)**, and **Ridge Regression (20%)**.
- **Validated Against Naive Persistence**: Evaluated against a naive baseline ($y_{t+h} = y_t$) on unseen chronological holdout sets. Outperforms the naive baseline in **18/18** route-horizon combinations with MAE ratios between **0.603 and 0.801** (about 20–40% lower error) — on simulated data.
- **Honest Metrics Reporting**: Out-of-sample $R^2$ values range between **0.22 and 0.44**, which honestly reflects financial commodity time-series predictability without data leakage.

### 2. Multi-Horizon Forecasting & Checkpoint-Anchored Trajectories
- Genuine multi-horizon models evaluate separate targets for 7, 15, and 30 days ahead.
- The interactive UI lets users select between 7D, 15D, and 30D forecast horizons.
- Trajectory path is anchored at genuine empirical model predictions (Day 7, 15, 30) with linear progression between checkpoints — zero fabricated smooth mathematical curves disguised as independent predictions.

### 3. Residual-Quantile Uncertainty Intervals (Out-of-Sample Checked)
- Interval width comes from empirical error quantiles calibrated on the **early half** of the chronological holdout.
- Coverage is then measured on a **later, disjoint half** (separated by a purge gap), so the reported hit-rate is a genuine out-of-sample check, not true-by-construction.
- Measured hit-rate of the 90% interval averages **88.3%** (observed range roughly 80–96%). Evaluation slices are small (28–54 points), so treat individual values as indicative.

### 4. Deterministic 3-Axis Port Compatibility Engine
- Evaluates **Draft**, **Length Overall (LOA)**, and **Beam** restrictions against physical bathymetry.
- **Under-keel clearance (UKC) is enforced, not just reported**: the draft test compares vessel draft against `available draft = port draft − UKC margin` (default margin 0.5 m, configurable via `ukc_margin`). The same rule is used by the port engine, the optimizer, the disaster module and the fleet registry.
- Missing specifications trigger explicit rejections rather than default passes.
- Berth congestion uses a genuine **M/M/c (Erlang-C) queue** on each port's real berth count. Arrival rate is an **assumed** 72% baseline utilisation with fixed mean turnaround (2.2 d / 2.8 d) because no live port-call data exists, so waiting times are modelled estimates, not observations (`queue_model` in the API response lists every assumption).
- Unknown ports or vessel classes are rejected with an error (HTTP 400 from the API); there is no silent fallback to a default port.
- **Scope / limitation:** the UKC test is a *screening estimate* with one fixed margin (`ukc_margin_m` in `backend/data/port_specs.json`). It does not model squat, tide height, water density, swell/heave or trim and is **not** a navigational safety certification. Verify with the port authority's current notices.

### 5. Multi-Criteria Decision Analysis (MCDA) Optimization Engine
- Evaluates full logistical alternatives across 4 operational profiles:
  - `BALANCED` (Cost 35%, Duration 25%, Risk 25%, Feasibility 15%)
  - `LOWEST_COST` (Cost 60%, Duration 15%, Risk 15%, Feasibility 10%)
  - `SHORTEST_DURATION` (Duration 55%, Cost 20%, Risk 15%, Feasibility 10%)
  - `LOWEST_RISK` (Risk 55%, Cost 20%, Duration 15%, Feasibility 10%)
- **Deepwater Diversion Logic**: Automatically detects when diverting a Capesize parcel (e.g. 160k MT) to a deepwater transshipment port (Sagar-Sandheads or Gangavaram) yields higher economic efficiency than splitting into 3x Supramax voyages at a draft-restricted port (Paradip).

### 6. Commercially Sound Chartering Advisor
- Corrects reversed market logic:
  - **Rising Market (>+2%)**: Recommends `SECURE TONNAGE (ENTER NOW)` to lock in rates before cost inflation.
  - **Softening Market (<-2%)**: Recommends `WAIT & MONITOR` for flexible laycans to capitalize on anticipated discounts.
  - **Prompt Laycan (<7 days)**: Automatically overrides market speculation to prioritize operational cargo security.

---

## 📈 Measured Results

Out-of-sample holdout (last ~20% of days, no shuffling, purge gap = horizon), mean over the 6 routes. **The data is simulated** (trend + annual seasonality + i.i.d. noise; see `backend/data_generator.py`), so these numbers demonstrate the methodology, not real-market skill.

| Horizon | MAE vs naive baseline (mean ratio) | Mean R² | Mean MAPE | Interval hit-rate (nominal 90%) |
|---|---|---|---|---|
| +7 days | 0.76 (24% lower error) | 0.37 | 13.5% | 87.6% (range 80–96%) |
| +15 days | 0.73 (27% lower error) | 0.36 | 13.3% | 89.3% (range 84–96%) |
| +30 days | 0.64 (36% lower error) | 0.33 | 13.5% | 88.1% (range 82–96%) |

Full per-route tables, the feature list and limitations are in [`ML_MODEL_DOCUMENTATION.md`](ML_MODEL_DOCUMENTATION.md).

### Known limitations
- Simulated freight data; swapping in a real series (e.g. Baltic Dry Index history) is the main next step.
- One chronological holdout (~120 days), no rolling-origin cross-validation, no hyper-parameter search.
- Fleet registry, sea routes and disaster scenarios are hand-written prototypes, not live AIS or market feeds.
- The chat assistant is a rule-based expert system, not an LLM.
- The REST API has no authentication or rate limiting (demo service).

---

## 📊 Supported Shipping Corridors & Port Matrix

### 6 Major Shipping Routes
1. **C18** — Australia (Dampier/Port Hedland) to East Coast India (Capesize Iron Ore / Coking Coal)
2. **P9** — US Gulf (New Orleans) to East Coast India (Panamax Coal/Grain)
3. **P10** — Brazil (Tubarão/Santos) to East Coast India (Panamax Iron Ore/Agri)
4. **S11** — Mozambique (Maputo/Richards Bay) to East Coast India (Supramax Coal)
5. **P12** — Indonesia (Samarinda/Tanjung Bara) to East Coast India (Panamax Thermal Coal)
6. **R15** — Black Sea (Novorossiysk) to East Coast India (Panamax Coal/Grain)

### 7 Key Indian Ports (Bathymetry & Limits)
_Single source of truth: `backend/data/port_specs.json`. This table, the CSVs and the frontend data are generated from it by `python backend/scripts/sync_specs.py` and checked by `tests/test_spec_consistency.py`. These are the project's modelled limits for the prototype, not live port-authority data; verify against official port notices before real use._
<!-- PORT_SPECS_TABLE:START (generated by backend/scripts/sync_specs.py - do not edit by hand) -->
| Port | State | Max Draft | Max LOA | Max Beam | Largest Compatible Class | Capesize Capable? |
|---|---|---|---|---|---|---|
| **Haldia** | West Bengal | 9.5 m | 230 m | 32.5 m | Handysize | ❌ No (Handysize max) |
| **Gopalpur** | Odisha | 10.0 m | 225 m | 32.5 m | Supramax | ❌ No (Supramax max) |
| **Paradip** | Odisha | 10.5 m | 260 m | 40.0 m | Supramax | ❌ No (Supramax max) |
| **Dhamra** | Odisha | 11.0 m | 290 m | 45.0 m | Supramax | ❌ No (Supramax max) |
| **Visakhapatnam** | Andhra Pradesh | 11.5 m | 280 m | 45.0 m | Panamax | ❌ No (Panamax max) |
| **Gangavaram** | Andhra Pradesh | 14.0 m | 310 m | 50.0 m | Capesize | ✅ Yes |
| **Sagar-Sandheads** | West Bengal | 15.0 m | 330 m | 55.0 m | Capesize | ✅ Yes |
<!-- PORT_SPECS_TABLE:END -->

_"Max Draft" is the charted port depth. "Largest Compatible Class" applies the 0.5 m UKC margin (available draft = Max Draft − 0.5 m), so e.g. a 9.5 m Supramax is rejected at Haldia (9.0 m available) and an 11.0 m Panamax at Dhamra (10.5 m available)._

---

## ⚡ Quick Start

### Prerequisites
- **Python 3.10+ / 3.11 / 3.12 / 3.13 / 3.14**
- **Node.js 18+ & npm**

### Fresh clone — what happens on first run
Generated files (training CSV, trained models, SQLite DB) are **not committed**. The first `python app.py`, `python setup.py` or `pytest` recreates them automatically from a fixed seed (about 15 seconds, one time).

### Method 1: One-Click Windows Launch
```cmd
START_WINDOWS.bat
```
Installs dependencies, builds any missing data/models, starts the Flask backend on port 5000 and the React Vite frontend on port 3000.

### Method 2: macOS / Linux launch
```bash
chmod +x START_MAC_LINUX.sh && ./START_MAC_LINUX.sh
```

### Method 3: Manual Terminal Startup

**Terminal 1 — Backend (Flask API)**:
```bash
cd backend
python -m venv venv
# Windows: venv\Scripts\activate     macOS/Linux: source venv/bin/activate
pip install -r requirements.txt
python app.py        # builds missing data/models on first run
```
*Backend runs on `http://localhost:5000` (health check: `http://localhost:5000/health`).*  
Optional: `python setup.py` forces a full rebuild; `python setup.py --missing-only` only creates what is absent.

**Terminal 2 — Frontend (React 18 / Vite)**:
```bash
cd frontend
npm install
npm run dev
```
*Frontend runs on `http://localhost:3000`.*

---

## 🚀 Deployment: hosted frontend + separate backend

The frontend calls the backend at a URL fixed **at build time** by `VITE_API_BASE_URL` (`frontend/src/config.js`). A production build never falls back to the visitor's own `localhost`.

| Setup | What to set |
|---|---|
| Local dev (`npm run dev`) or `npm run preview` | Nothing. The browser calls `/api` on the Vite origin and the Vite proxy forwards it to `http://localhost:5000` (change with `VITE_DEV_PROXY_TARGET`). |
| Flask serves the built frontend (`npm run build`, then `python app.py`) | Nothing. Calls go to the same origin (`/api/...`). |
| Static frontend host (Netlify, Vercel, GitHub Pages, S3, ...) + backend elsewhere | Build with `VITE_API_BASE_URL=https://your-backend.example.com`, and on the backend set `CORS_ORIGINS=https://your-frontend.example.com`. |
| Reverse proxy forwarding `/api` to Flask | Nothing, or `VITE_API_BASE_URL=/backend` if mounted under a prefix. |

```bash
# Frontend build for a separately hosted API (no trailing slash, no /api suffix)
cd frontend
VITE_API_BASE_URL=https://freightwise-api.example.com npm run build

# Backend (production)
cd backend
export FLASK_ENV=production
export CORS_ORIGINS=https://freightwise.example.com   # comma-separated list of allowed frontend origins
gunicorn app:app --bind 0.0.0.0:${PORT:-5000} --workers 2 --timeout 120
```
Notes: `PORT` (injected by most hosts) is honoured unless `FLASK_PORT` is set. Use `https://` for both sides; browsers block an `https` page from calling an `http` API. Values are validated: a `VITE_API_BASE_URL` without `http(s)://` or a leading `/` fails the build instead of producing a broken app. See `frontend/.env.example` and `backend/.env.example`.

---

## 🧪 Automated Testing Suite

FREIGHTWISE includes an automated pytest suite covering 79 backend test cases (plus 6 frontend unit tests via `npm test`) across machine learning, multi-horizon forecasting, temporal purge gaps, port constraints, under-keel clearance, multi-voyage splitting, the Erlang-C queue model, commercial logic, optimization, deployment configuration and API reliability:

```bash
cd backend
pytest            # run from backend/; missing data/models are generated first
```

### Test Coverage Highlights
- ✅ `test_leakage_and_forecasting.py`: Verifies zero target leakage in feature engineering, dedicated multi-horizon model evaluation (7d, 15d, 30d), temporal purge gap enforcement, out-of-sample interval coverage with disjoint calibration/evaluation slices, checkpoint-anchored trajectories, and holdout performance beating naive persistence baseline across all routes and horizons.
- ✅ `test_chartering_logic.py`: Validates all 6 required maritime operational scenarios (rising rates non-urgent, falling rates non-urgent, urgent cargo with rising rates, urgent cargo with falling rates overriding softening, high market volatility, high operational port risk) and verifies zero title/explanation contradictions.
- ✅ `test_port_compatibility.py`: Verifies draft, LOA, and beam checks, under-keel clearance (UKC) margin enforcement (available draft = port draft − margin, boundary and invalid-margin cases, alternative ports, registry parity), Capesize rejection at Paradip, Capesize approval at Gangavaram, and explicit rejection of missing vessel specs.
- ✅ `test_cargo_splitting.py`: Tests ceiling division logic for multi-voyage allocation, aggregate demurrage calculation, deepwater single-voyage advantages, and when alternative ports are offered.
- ✅ `test_queue_model.py`: Erlang-C against closed-form values, the Wq formula, the berth-pooling effect, honest methodology wording, and rejection (not silent fallback) of unknown ports/vessels.
- ✅ `test_deployment_config.py`: CORS origin parsing, no hardcoded `localhost:5000` anywhere in the frontend, env-driven API base, and that deployment variables are documented.
- ✅ Frontend `src/utils/apiBase.test.mjs` (`npm test`): API base resolution for dev, prod, overrides, trailing slashes and malformed values.
- ✅ `test_optimization.py`: Validates MCDA profile scoring, hard physical filtering, and cost savings on deepwater diversion.
- ✅ `test_fresh_clone.py`: Rebuilds datasets in an empty directory, checks determinism, that `setup.py` imports and exposes its entry points, and that no secret key is hardcoded.
- ✅ `test_disaster_and_api.py`: Validates truthful net economic benefit math (`demurrage - fuel`), the `is_affected` scope check (port / origin-route / all-routes), vessel-specific fuel cost, input validation, and HTTP 200 responses across all API endpoints (health, forecast, model eval, chartering, optimization, port availability, vessel availability, CSV export).
- ✅ `test_spec_consistency.py`: Fails if the engine, sea-route data, generated CSVs, README port table or frontend data ever disagree with `backend/data/port_specs.json` (the single source of truth) and that the documented test count matches the suite.

Continuous integration (`.github/workflows/ci.yml`) runs the backend tests from a clean checkout and builds the frontend on every push, so a broken fresh clone is caught automatically.

---

## 🌐 API Reference

| Endpoint | Method | Payload / Params | Description |
|---|---|---|---|
| `/health` | `GET` | — | System health status, model load count, database state |
| `/api/forecast` | `POST` | `{"route": "C18", "days_ahead": 30}` | 30-day sequential forecast, empirical uncertainty bounds, metrics |
| `/api/model-evaluation` | `GET` | — | Per-route holdout performance comparison vs naive persistence baseline |
| `/api/market-analysis` | `GET` | — | Macro trends, correlation matrix, rolling volatility |
| `/api/historical-rates` | `GET` | `?route=C18&limit=60` | Paginated historical time-series rates |
| `/api/port-info` | `GET` | — | Bathymetric specifications of all 7 Indian ports |
| `/api/port-availability` | `POST` | `{"vessel_type": "Capesize", "port_name": "Paradip"}` | 3-axis compatibility validation with rejection diagnostics |
| `/api/sea-routes` | `GET` | — | Nautical waypoint coordinates for maritime GIS mapping |
| `/api/vessel-specs` | `GET` | — | Naval architecture specifications for all 4 dry bulk vessel classes |
| `/api/vessel-availability` | `GET` | — | Prototype fleet tracking registry (transparently tagged non-AIS demo) |
| `/api/vessel-recommendation`| `POST` | `{"cargo_mt": 120000, "vessel_type": "Panamax"}` | Voyage splitting and duration estimates |
| `/api/chartering-recommendation` | `POST` | `{"route": "C18", "days_to_laycan": 14, ...}` | Action recommendation with composite risk scoring |
| `/api/optimize-shipment` | `POST` | `{"cargo_mt": 160000, "origin": "Australia", "destination": "Paradip", "priority": "BALANCED"}` | MCDA candidate evaluation and deepwater diversion routing |
| `/api/disaster-scenarios` | `GET` | — | Catalog of modeled maritime choke-point events |
| `/api/disaster-simulation` | `POST` | `{"scenario_id": "malacca_strait_closure", "origin": "Indonesia", "destination": "Paradip", "vessel_type": "Supramax"}` | Scope check (`is_affected`) plus demurrage vs detour-fuel economics using the selected vessel's speed and daily consumption |
| `/api/chat` | `POST` | `{"message": "Is Capesize feasible at Paradip?"}` | Maritime domain knowledge dialogue assistant |
| `/api/export-report` | `GET` | `?format=csv&route=C18` | Streaming download of analysis reports in CSV or JSON format |

---

## 🛡️ Academic & Industry Integrity Commitment

FREIGHTWISE adheres to strict standards of transparency:
1. **No False AI/LLM Claims**: The conversational copilot is accurately documented as a high-precision, rule-based maritime expert reasoning engine.
2. **Transparent Data Provenance**: All freight rates are simulated (trend + seasonality + noise); the UI and API label them as such.
3. **No Fabricated Satellite Feeds**: Fleet tracking is clearly designated as a prototype fleet registry rather than a live satellite AIS feed.
4. **Reproducible Machine Learning**: Model evaluation reports out-of-sample holdout performance against naive and historical-mean baselines; interval coverage is measured on data disjoint from calibration.

---

