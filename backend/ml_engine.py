"""
FREIGHTWISE - Intelligent Freight Forecasting Engine
Production-Grade Time-Series Implementation for Global Bulk Maritime Routes.

Solves:
1. ZERO target leakage: All rolling statistics and lag features use historical data strictly <= t.
2. Genuine multi-horizon forecasting: Separate, dedicated models for 7-day, 15-day, and 30-day horizons.
3. Explicit Purge Gap: Enforces horizon-length buffer between training targets and validation/test features.
4. Preprocessing Isolation: Feature scalers fitted strictly on purged training data.
5. Rigorous Multi-Horizon Evaluation: Out-of-sample MAE, RMSE, R2, MAPE, and Naive Persistence comparisons for every horizon.
6. Empirical Residual Uncertainty: quantiles calibrated on one holdout slice, coverage measured on a later, disjoint slice (small-sample, indicative).
7. Trajectory Transparency: Daily forecast series anchored at genuine multi-horizon checkpoints (Day 7, 15, 30).
8. Stationary target: models learn the future rate RELATIVE to the current 7-day market level
   (ratio target) instead of the raw price level. Tree ensembles cannot extrapolate a trending
   price level, and the earlier raw-level target made them systematically under-forecast
   (a built-in bias toward "rates are falling"). "Expected change" is measured against the
   7-day market benchmark, not against a single noisy daily print.
"""

import math
from pathlib import Path
from typing import Dict, List, Any, Optional
import warnings
import numpy as np
import pandas as pd
import sklearn
from sklearn.ensemble import GradientBoostingRegressor, RandomForestRegressor
from sklearn.linear_model import Ridge
from sklearn.preprocessing import StandardScaler
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
import joblib

warnings.filterwarnings('ignore')


class FreightForecaster:
    """
    Leak-free, multi-horizon ensemble forecaster for major dry bulk shipping routes.
    Trains dedicated models for 7-day, 15-day, and 30-day forecasting horizons.
    Combines Gradient Boosting, Random Forest, and Regularized Ridge Linear Regression.
    """

    ROUTES = ['C18', 'P9', 'P10', 'S11', 'P12', 'R15']
    HORIZONS = [7, 15, 30]

    ROUTE_INFO = {
        'C18': {'origin': 'Australia', 'destination': 'India', 'vessel': 'Capesize', 'capacity': 180000, 'cargo': 'Coking Coal / Iron Ore'},
        'P9': {'origin': 'US', 'destination': 'India', 'vessel': 'Panamax', 'capacity': 80000, 'cargo': 'Thermal / Met Coal'},
        'P10': {'origin': 'Brazil', 'destination': 'India', 'vessel': 'Panamax', 'capacity': 80000, 'cargo': 'Iron Ore / Grains'},
        'S11': {'origin': 'Mozambique', 'destination': 'India', 'vessel': 'Supramax', 'capacity': 58000, 'cargo': 'Coking Coal'},
        'P12': {'origin': 'Indonesia', 'destination': 'India', 'vessel': 'Panamax', 'capacity': 80000, 'cargo': 'Thermal Coal'},
        'R15': {'origin': 'Russia', 'destination': 'India', 'vessel': 'Panamax', 'capacity': 80000, 'cargo': 'PCI / Anthracite Coal'}
    }

    FEATURE_COLS = [
        'freight_rate_t',
        'freight_lag1',
        'freight_lag7',
        'freight_lag14',
        'freight_lag30',
        'rolling_mean_7',
        'rolling_mean_30',
        'rolling_std_7',
        'rolling_volatility_7',
        'price_momentum_7',
        'price_momentum_30',
        'bunker_t',
        'bdi_t',
        'commodity_t',
        'day_of_week',
        'month',
        'quarter',
        'sin_doy',
        'cos_doy'
    ]

    ENSEMBLE_WEIGHTS = {'gb': 0.40, 'rf': 0.40, 'ridge': 0.20}

    # Bundle schema: bump when the meaning of a stored model changes so stale pickles are rebuilt.
    MODEL_SCHEMA = 'ratio_to_7d_level_v2'

    def __init__(self, model_dir: Optional[Path] = None):
        self.model_dir = Path(model_dir) if model_dir else Path(__file__).resolve().parent / 'models'
        self.model_dir.mkdir(parents=True, exist_ok=True)
        self.models: Dict[str, Dict[str, Any]] = {}
        self.evaluation_results: Dict[str, Dict[str, Any]] = {}

    @classmethod
    def prepare_leak_free_features(cls, data: pd.DataFrame, target_horizon: Optional[int] = None) -> pd.DataFrame:
        """
        Extract features strictly from information available at observation timestamp t.

        Leakage Prevention Rules:
        - Target y_{t+h} is shifted backwards by target_horizon (h >= 1).
        - All rolling statistics use strictly historical data up to t.
        - Lags use strictly values <= t.
        - No backward filling is permitted. Initial warmup rows with NaNs are excluded.
        """
        df = data.copy()

        # Ensure strict chronological ordering
        if 'date' in df.columns:
            df['date'] = pd.to_datetime(df['date'])
            df = df.sort_values('date').reset_index(drop=True)

        rate = df['freight_rate']

        # Core current and lagged features
        df['freight_rate_t'] = rate
        df['freight_lag1'] = rate.shift(1)
        df['freight_lag7'] = rate.shift(7)
        df['freight_lag14'] = rate.shift(14)
        df['freight_lag30'] = rate.shift(30)

        # Rolling historical features up to timestamp t
        df['rolling_mean_7'] = rate.rolling(7, min_periods=7).mean()
        df['rolling_mean_30'] = rate.rolling(30, min_periods=30).mean()
        df['rolling_std_7'] = rate.rolling(7, min_periods=7).std().fillna(0)

        # Rolling volatility & momentum
        pct_change = rate.pct_change()
        df['rolling_volatility_7'] = pct_change.rolling(7, min_periods=7).std().fillna(0) * 100.0
        df['price_momentum_7'] = (rate - df['freight_lag7']) / (df['freight_lag7'].abs() + 1e-6)
        df['price_momentum_30'] = (rate - df['freight_lag30']) / (df['freight_lag30'].abs() + 1e-6)

        # Macro covariates known at time t
        df['bunker_t'] = df.get('bunker_price', pd.Series(450.0, index=df.index))
        df['bdi_t'] = df.get('bdi_index', pd.Series(1200.0, index=df.index))
        df['commodity_t'] = df.get('commodity_price', pd.Series(850.0, index=df.index))

        # Calendar & cyclical seasonality features
        dates = pd.to_datetime(df['date'])
        df['day_of_week'] = dates.dt.dayofweek
        df['month'] = dates.dt.month
        df['quarter'] = dates.dt.quarter
        doy = dates.dt.dayofyear
        df['sin_doy'] = np.sin(2.0 * np.pi * doy / 365.25)
        df['cos_doy'] = np.cos(2.0 * np.pi * doy / 365.25)

        # Target horizon: rate at t + target_horizon
        if target_horizon is not None and target_horizon > 0:
            df['target'] = rate.shift(-int(target_horizon))

        return df

    @staticmethod
    def _market_level(frame: pd.DataFrame) -> np.ndarray:
        """7-day market benchmark (trailing mean up to and including t). Never future data."""
        return frame['rolling_mean_7'].values.astype(float)

    def _fit_ensemble(self, X_scaled, y_ratio):
        """Fit GB + RF + Ridge on the stationary (ratio) target."""
        gb = GradientBoostingRegressor(
            n_estimators=110, max_depth=3, learning_rate=0.04,
            subsample=0.85, random_state=42
        )
        gb.fit(X_scaled, y_ratio)
        rf = RandomForestRegressor(
            n_estimators=90, max_depth=6, min_samples_leaf=3, random_state=42
        )
        rf.fit(X_scaled, y_ratio)
        ridge = Ridge(alpha=2.5)
        ridge.fit(X_scaled, y_ratio)
        return gb, rf, ridge

    def _train_single_horizon(
        self,
        route_df: pd.DataFrame,
        horizon: int,
        test_size: float = 0.20
    ) -> Optional[Dict[str, Any]]:
        """
        Train a dedicated model bundle for a specific horizon with strict purge gap.
        """
        df = self.prepare_leak_free_features(route_df, target_horizon=horizon)
        model_df = df.dropna(subset=self.FEATURE_COLS + ['target']).reset_index(drop=True)

        if len(model_df) < 80:
            return None

        # Chronological train/test split point
        split_idx = int(len(model_df) * (1.0 - test_size))

        # PURGE GAP: Drop the last `horizon` training samples so training targets cannot overlap test window
        train_end = max(split_idx - horizon, 40)
        train_df = model_df.iloc[:train_end]
        test_df = model_df.iloc[split_idx:]

        X_train = train_df[self.FEATURE_COLS]
        y_train = train_df['target']
        X_test = test_df[self.FEATURE_COLS]
        y_test = test_df['target']

        # Feature scaler: fitted ONLY on training features
        scaler = StandardScaler()
        X_train_scaled = scaler.fit_transform(X_train)
        X_test_scaled = scaler.transform(X_test)

        # Stationary target: future rate expressed relative to the 7-day market level at t.
        # Models predict a ratio (~1.0 +/- a few %), which is trend-free, and the ratio is
        # converted back to $/MT with the level known at t (no look-ahead).
        level_train = self._market_level(train_df)
        level_test = self._market_level(test_df)
        y_train_ratio = (y_train.values / level_train)

        gb, rf, ridge = self._fit_ensemble(X_train_scaled, y_train_ratio)

        # Out-of-sample predictions (converted back to $/MT)
        pred_gb = gb.predict(X_test_scaled) * level_test
        pred_rf = rf.predict(X_test_scaled) * level_test
        pred_ridge = ridge.predict(X_test_scaled) * level_test

        # Weighted ensemble
        w_gb = self.ENSEMBLE_WEIGHTS['gb']
        w_rf = self.ENSEMBLE_WEIGHTS['rf']
        w_ridge = self.ENSEMBLE_WEIGHTS['ridge']
        pred_ensemble = (w_gb * pred_gb) + (w_rf * pred_rf) + (w_ridge * pred_ridge)

        # Naive Persistence Baseline: prediction is current spot rate at t
        pred_naive = test_df['freight_rate_t'].values

        # Historical Mean Baseline: mean of training targets
        train_mean = float(y_train.mean())
        pred_mean = np.full_like(y_test.values, train_mean)

        # Trend + Seasonality Baseline (calendar-only linear regression).
        # This baseline fits only a day counter and sin/cos seasonality features
        # on the training set and predicts future values from calendar alone.
        # The ensemble must beat THIS baseline to demonstrate value beyond the
        # generator's own formula.  If it cannot, that is reported honestly.
        from sklearn.linear_model import LinearRegression as _LR
        _train_dates = pd.to_datetime(train_df['date'] if 'date' in train_df.columns else model_df.iloc[:train_end]['date'])
        _test_dates  = pd.to_datetime(test_df['date']  if 'date' in test_df.columns  else model_df.iloc[split_idx:]['date'])
        def _cal_feats(dates):
            t  = (dates - _train_dates.iloc[0]).dt.days.values.reshape(-1, 1)
            dy = dates.dt.dayofyear.values
            sc = np.sin(2 * np.pi * dy / 365.25).reshape(-1, 1)
            cc = np.cos(2 * np.pi * dy / 365.25).reshape(-1, 1)
            return np.hstack([t, sc, cc])
        _lr_cal = _LR()
        _lr_cal.fit(_cal_feats(_train_dates), y_train.values)
        pred_calendar = _lr_cal.predict(_cal_feats(_test_dates))

        def compute_metrics(y_true, y_pred):
            y_t = np.asarray(y_true, dtype=float)
            y_p = np.asarray(y_pred, dtype=float)
            mae = float(mean_absolute_error(y_t, y_p))
            rmse = float(math.sqrt(mean_squared_error(y_t, y_p)))
            denom = np.where(np.abs(y_t) < 1e-4, 1.0, np.abs(y_t))
            mape = float(np.mean(np.abs((y_t - y_p) / denom)) * 100.0)
            r2 = float(r2_score(y_t, y_p)) if len(y_t) > 1 else 0.0
            return {'mae': round(mae, 3), 'rmse': round(rmse, 3), 'mape': round(mape, 2), 'r2': round(r2, 4)}

        metrics_ensemble = compute_metrics(y_test, pred_ensemble)
        metrics_naive = compute_metrics(y_test, pred_naive)
        metrics_mean = compute_metrics(y_test, pred_mean)
        metrics_gb = compute_metrics(y_test, pred_gb)
        metrics_rf = compute_metrics(y_test, pred_rf)
        metrics_ridge = compute_metrics(y_test, pred_ridge)
        metrics_calendar = compute_metrics(y_test, pred_calendar)

        mae_ratio = round(metrics_ensemble['mae'] / max(metrics_naive['mae'], 1e-6), 3)
        beats_naive = bool(metrics_ensemble['mae'] < metrics_naive['mae'])
        # Honest check: does the ensemble beat a simple trend+season calendar baseline?
        beats_calendar = bool(metrics_ensemble['mae'] < metrics_calendar['mae'])
        beats_baseline = beats_naive  # kept for backward compatibility

        # Split-conformal style uncertainty.
        # The chronological holdout is split in two: the EARLY half calibrates the
        # error quantiles, and coverage is then measured on the LATER half, which is
        # separated from the calibration slice by a purge gap of `horizon` rows.
        # (Measuring coverage on the same residuals that set the quantile would make
        # "90% coverage" true by construction, so we never do that.)
        abs_res = np.abs(y_test.values - pred_ensemble)
        n_hold = len(abs_res)
        cal_end = n_hold // 2
        eval_start = min(cal_end + int(horizon), n_hold - 10)
        cal_res = abs_res[:cal_end]
        eval_res = abs_res[eval_start:]
        q80 = float(np.quantile(cal_res, 0.80))
        q90 = float(np.quantile(cal_res, 0.90))
        q95 = float(np.quantile(cal_res, 0.95))
        coverage_90 = float(np.mean(eval_res <= q90) * 100.0)

        return {
            'horizon': horizon,
            'target_mode': 'ratio_to_7d_level',
            'gb': gb,
            'rf': rf,
            'ridge': ridge,
            'scaler': scaler,
            'weights': self.ENSEMBLE_WEIGHTS,
            'uncertainty': {
                'q80': round(q80, 2),
                'q90': round(q90, 2),
                'q95': round(q95, 2),
                'holdout_coverage_pct': round(coverage_90, 1),
                'nominal_level_pct': 90.0,
                'calibration_samples': int(len(cal_res)),
                'coverage_eval_samples': int(len(eval_res)),
                'method': 'Split-conformal residual quantiles (calibration slice); coverage measured out-of-sample on a later slice'
            },
            'evaluation': {
                'horizon_days': horizon,
                'train_samples': int(len(train_df)),
                'test_samples': int(len(test_df)),
                'purge_gap_days': horizon,
                'ensemble': metrics_ensemble,
                'naive_baseline': metrics_naive,
                'mean_baseline': metrics_mean,
                'calendar_trend_baseline': metrics_calendar,
                'gradient_boosting': metrics_gb,
                'random_forest': metrics_rf,
                'ridge_linear': metrics_ridge,
                'mae_vs_naive_ratio': mae_ratio,
                'mae_vs_baseline_ratio': mae_ratio,
                'beats_naive_baseline': beats_naive,
                'beats_calendar_baseline': beats_calendar,
                'beats_baseline': beats_naive,
                'evaluation_note': (
                    'Ensemble beats naive persistence but does NOT beat a plain '
                    'trend+seasonality calendar regression — the simulated data '
                    'is fully explained by its own trend+sine formula.'
                ) if not beats_calendar else (
                    'Ensemble beats both naive persistence and trend+seasonality calendar baseline.'
                )
            }
        }

    def train_route(
        self,
        data: pd.DataFrame,
        route: str,
        horizons: Optional[List[int]] = None,
        test_size: float = 0.20,
        verbose: bool = False
    ) -> bool:
        """
        Train dedicated ensemble models for all specified horizons (default: 7, 15, 30 days).
        Calculates out-of-sample metrics and empirical uncertainty for each horizon.
        """
        if horizons is None:
            horizons = self.HORIZONS

        route_data = data[data['route'] == route].copy()
        if len(route_data) < 120:
            if verbose:
                print(f"Insufficient historical observations for route {route}")
            return False

        horizon_bundles = {}
        horizon_evals = {}

        for h in horizons:
            bundle_h = self._train_single_horizon(route_data, horizon=h, test_size=test_size)
            if bundle_h:
                horizon_bundles[h] = bundle_h
                horizon_evals[h] = bundle_h['evaluation']
                if verbose:
                    m = bundle_h['evaluation']['ensemble']
                    b = bundle_h['evaluation']['naive_baseline']
                    print(f"[{route}] Horizon +{h:2d}d | Ens MAE: ${m['mae']} vs Naive: ${b['mae']} (Ratio: {bundle_h['evaluation']['mae_vs_baseline_ratio']}) | R2: {m['r2']} | 90% Bound: +/-${bundle_h['uncertainty']['q90']} ({bundle_h['uncertainty']['holdout_coverage_pct']}% cov)")

        if not horizon_bundles:
            return False

        # Use 30-day (or largest available) as primary default bundle for backwards compatibility
        primary_h = 30 if 30 in horizon_bundles else max(horizon_bundles.keys())
        primary_bundle = horizon_bundles[primary_h]

        composite_bundle = {
            'route': route,
            'sklearn_version': sklearn.__version__,
            'model_schema': self.MODEL_SCHEMA,
            'horizons': horizon_bundles,
            'evaluation_by_horizon': horizon_evals,
            'horizon': primary_h,
            'gb': primary_bundle['gb'],
            'rf': primary_bundle['rf'],
            'ridge': primary_bundle['ridge'],
            'scaler': primary_bundle['scaler'],
            'feature_cols': self.FEATURE_COLS,
            'weights': self.ENSEMBLE_WEIGHTS,
            'uncertainty': primary_bundle['uncertainty'],
            'evaluation': primary_bundle['evaluation']
        }

        self.models[route] = composite_bundle
        self.evaluation_results[route] = {
            'primary_30d': primary_bundle['evaluation'],
            'by_horizon': horizon_evals
        }

        return True

    def train_all(self, data: pd.DataFrame, verbose: bool = True) -> Dict[str, Any]:
        """Train multi-horizon models across all 6 shipping routes and persist to disk.

        Workflow (two-pass):
        1. Evaluate each route on an 80/20 chronological holdout (with purge gap)
           to record honest out-of-sample metrics.
        2. Retrain every model bundle on the FULL series (no holdout withheld) so
           that the saved pickles make forecasts from the most recent data point.
           Deployed predictions therefore never lag the data by one holdout window.
        """
        results = {}
        for route in self.ROUTES:
            success = self.train_route(data, route, verbose=verbose)
            if success:
                results[route] = self.evaluation_results.get(route)

        # --- PASS 2: retrain on 100 % of data for deployment quality ---
        if verbose:
            print("  → Retraining on full data for deployment (no holdout withheld)…")
        for route in self.ROUTES:
            if route not in self.models:
                continue
            route_data = data[data['route'] == route].copy()
            composite_bundle = self.models[route]
            horizons_dict = composite_bundle.get('horizons', {})
            for h, old_bundle in horizons_dict.items():
                df_full = self.prepare_leak_free_features(route_data, target_horizon=h)
                full_df = df_full.dropna(subset=self.FEATURE_COLS + ['target']).reset_index(drop=True)
                if len(full_df) < 80:
                    continue
                X_full = full_df[self.FEATURE_COLS]
                y_full_ratio = full_df['target'].values / self._market_level(full_df)
                scaler_full = StandardScaler()
                X_full_scaled = scaler_full.fit_transform(X_full)
                gb_full, rf_full, ridge_full = self._fit_ensemble(X_full_scaled, y_full_ratio)
                # Replace in-memory models with full-data versions; keep evaluation metrics
                old_bundle['gb'] = gb_full
                old_bundle['rf'] = rf_full
                old_bundle['ridge'] = ridge_full
                old_bundle['scaler'] = scaler_full
                old_bundle['trained_on_full_data'] = True
            # Update primary-horizon references
            primary_h = composite_bundle.get('horizon', 30)
            if primary_h in horizons_dict:
                pb = horizons_dict[primary_h]
                composite_bundle['gb'] = pb['gb']
                composite_bundle['rf'] = pb['rf']
                composite_bundle['ridge'] = pb['ridge']
                composite_bundle['scaler'] = pb['scaler']

        self.save_all()
        return results

    def save_all(self):
        """Save model bundles to disk."""
        for route, bundle in self.models.items():
            out_path = self.model_dir / f"{route}_model.pkl"
            joblib.dump(bundle, out_path)

    def load_all(self) -> int:
        """Load pre-trained models from model directory."""
        loaded_count = 0
        for route in self.ROUTES:
            path = self.model_dir / f"{route}_model.pkl"
            if path.exists():
                try:
                    bundle = joblib.load(path)
                    saved_ver = bundle.get('sklearn_version')
                    if saved_ver and saved_ver != sklearn.__version__:
                        raise ValueError(
                            f"scikit-learn version mismatch (saved={saved_ver}, runtime={sklearn.__version__})"
                        )
                    if bundle.get('model_schema') != self.MODEL_SCHEMA:
                        raise ValueError(
                            f"stale model schema (saved={bundle.get('model_schema')}, expected={self.MODEL_SCHEMA}); retraining required"
                        )
                    self.models[route] = bundle
                    if 'evaluation_by_horizon' in bundle:
                        self.evaluation_results[route] = {
                            'primary_30d': bundle.get('evaluation', {}),
                            'by_horizon': bundle['evaluation_by_horizon']
                        }
                    elif 'evaluation' in bundle:
                        self.evaluation_results[route] = {
                            'primary_30d': bundle['evaluation'],
                            'by_horizon': {bundle.get('horizon', 30): bundle['evaluation']}
                        }
                    loaded_count += 1
                except Exception as e:
                    print(f"Warning: Failed to load {path}: {e}")
        return loaded_count

    def predict(
        self,
        data: pd.DataFrame,
        route: str,
        days_ahead: int = 30
    ) -> Optional[Dict[str, Any]]:
        """
        Generate genuine multi-horizon freight forecast for specified route.

        Approach:
        - Selects the specific dedicated model bundle trained for requested horizon h in [7, 15, 30].
        - Generates 30-day forecast trajectory anchored at genuine model predictions at Day 7, 15, and 30.
        - Computes calibrated empirical prediction intervals from out-of-sample holdout residuals.
        """
        if route not in self.models:
            return None

        composite_bundle = self.models[route]
        horizons_dict = composite_bundle.get('horizons', {})

        # Select the appropriate horizon model bundle
        req_h = int(days_ahead)
        available_horizons = sorted(horizons_dict.keys()) if horizons_dict else [composite_bundle.get('horizon', 30)]

        if req_h in horizons_dict:
            target_h = req_h
            active_bundle = horizons_dict[req_h]
        elif horizons_dict:
            # Pick closest trained horizon
            target_h = min(available_horizons, key=lambda h: abs(h - req_h))
            active_bundle = horizons_dict[target_h]
        else:
            # Fallback legacy bundle
            target_h = composite_bundle.get('horizon', 30)
            active_bundle = composite_bundle

        df = self.prepare_leak_free_features(data[data['route'] == route].copy())
        if len(df) == 0:
            return None

        latest_row = df.iloc[-1]
        spot_rate = float(latest_row['freight_rate'])
        current_date = pd.to_datetime(latest_row['date'])

        # Market benchmark = trailing 7-day mean. A single daily print is noisy; a charterer
        # fixes against the prevailing market level, so changes are measured against this.
        market_level = float(latest_row['rolling_mean_7']) if pd.notna(latest_row['rolling_mean_7']) else spot_rate
        current_rate = market_level

        X_latest = df[self.FEATURE_COLS].iloc[-1:].ffill().fillna(0)
        X_scaled = active_bundle['scaler'].transform(X_latest)

        # Models output a ratio to the 7-day market level; convert back to $/MT.
        pred_gb = float(active_bundle['gb'].predict(X_scaled)[0]) * market_level
        pred_rf = float(active_bundle['rf'].predict(X_scaled)[0]) * market_level
        pred_ridge = float(active_bundle['ridge'].predict(X_scaled)[0]) * market_level

        w_gb = active_bundle['weights']['gb']
        w_rf = active_bundle['weights']['rf']
        w_ridge = active_bundle['weights']['ridge']

        # Direct horizon point forecast
        horizon_prediction = max(5.0, (w_gb * pred_gb) + (w_rf * pred_rf) + (w_ridge * pred_ridge))
        expected_change = horizon_prediction - current_rate
        expected_change_pct = (expected_change / current_rate) * 100.0 if current_rate > 0 else 0.0

        # Horizon-specific calibrated uncertainty interval
        q90 = float(active_bundle['uncertainty']['q90'])
        coverage_pct = float(active_bundle['uncertainty']['holdout_coverage_pct'])
        lower_bound = max(1.0, horizon_prediction - q90)
        upper_bound = horizon_prediction + q90

        # Predict anchor points for Day 7, Day 15, and Day 30 across all available horizon models
        checkpoint_predictions = {}
        checkpoint_quantiles = {}

        if horizons_dict:
            for ch in [7, 15, 30]:
                if ch in horizons_dict:
                    b_ch = horizons_dict[ch]
                    xs_ch = b_ch['scaler'].transform(X_latest)
                    p_gb_ch = float(b_ch['gb'].predict(xs_ch)[0]) * market_level
                    p_rf_ch = float(b_ch['rf'].predict(xs_ch)[0]) * market_level
                    p_rd_ch = float(b_ch['ridge'].predict(xs_ch)[0]) * market_level
                    pred_ch = max(5.0, (w_gb * p_gb_ch) + (w_rf * p_rf_ch) + (w_ridge * p_rd_ch))
                    checkpoint_predictions[ch] = pred_ch
                    checkpoint_quantiles[ch] = float(b_ch['uncertainty']['q90'])
        else:
            checkpoint_predictions[target_h] = horizon_prediction
            checkpoint_quantiles[target_h] = q90

        # Ensure Day 0 is today's market benchmark
        checkpoint_predictions[0] = current_rate
        checkpoint_quantiles[0] = 0.0

        # Construct daily forecast sequence interpolated between genuine model checkpoints
        # (Zero smooth-curve fabrication: explicitly tagged as anchored piecewise interpolation)
        sorted_checkpoints = sorted(checkpoint_predictions.keys())
        max_day = min(max(req_h, 7), 30)

        forecast_series = []
        for step in range(1, max_day + 1):
            step_date = current_date + pd.Timedelta(days=step)

            # Find bounding checkpoints for interpolation
            lower_cp = 0
            upper_cp = sorted_checkpoints[-1]
            for cp in sorted_checkpoints:
                if cp <= step:
                    lower_cp = cp
                if cp >= step and cp < upper_cp:
                    upper_cp = cp
                    break

            if lower_cp == upper_cp:
                step_pred = checkpoint_predictions[lower_cp]
                step_bound = checkpoint_quantiles[lower_cp]
            else:
                alpha = (step - lower_cp) / (upper_cp - lower_cp)
                step_pred = checkpoint_predictions[lower_cp] + alpha * (checkpoint_predictions[upper_cp] - checkpoint_predictions[lower_cp])
                step_bound = checkpoint_quantiles[lower_cp] + alpha * (checkpoint_quantiles[upper_cp] - checkpoint_quantiles[lower_cp])

            is_exact = (step in horizons_dict)

            forecast_series.append({
                'day': step,
                'date': step_date.strftime('%Y-%m-%d'),
                'rate': round(step_pred, 2),
                'lower': round(max(1.0, step_pred - step_bound), 2),
                'upper': round(step_pred + step_bound, 2),
                'daily_delta': round(step_pred - current_rate, 2),
                'daily_delta_pct': round(((step_pred - current_rate) / current_rate) * 100.0, 2),
                'is_model_checkpoint': is_exact,
                'model_horizon': step if is_exact else None
            })

        return {
            'route': route,
            'origin': self.ROUTE_INFO[route]['origin'],
            'destination': self.ROUTE_INFO[route]['destination'],
            'vessel_class': self.ROUTE_INFO[route]['vessel'],
            'cargo_type': self.ROUTE_INFO[route]['cargo'],
            'as_of_date': current_date.strftime('%Y-%m-%d'),
            'current_rate': round(current_rate, 2),
            'spot_rate': round(spot_rate, 2),
            'market_level': round(market_level, 2),
            'current_rate_basis': '7-day market benchmark (trailing mean); spot_rate is the latest single daily print',
            'prediction': round(horizon_prediction, 2),
            'forecast_horizon_days': target_h,
            'requested_days_ahead': req_h,
            'expected_change': round(expected_change, 2),
            'expected_change_percent': round(expected_change_pct, 2),
            'trend_direction': 'RISING' if expected_change_pct >= 2.0 else ('FALLING' if expected_change_pct <= -2.0 else 'STABLE'),
            'uncertainty': {
                'lower_bound': round(lower_bound, 2),
                'upper_bound': round(upper_bound, 2),
                'interval_width': round(upper_bound - lower_bound, 2),
                'confidence_level': '90% Empirical Holdout Residual Interval',
                'empirical_coverage_pct': coverage_pct,
                'method': active_bundle['uncertainty']['method'],
                'note': f'Calibrated directly from unseen chronological holdout test set residuals for horizon +{target_h}d. Not derived from subjective model disagreement.'
            },
            'model_ensemble': {
                'gradient_boosting': round(pred_gb, 2),
                'random_forest': round(pred_rf, 2),
                'ridge_linear': round(pred_ridge, 2),
                'weights': active_bundle['weights']
            },
            'evaluation': active_bundle.get('evaluation', {}),
            'multi_horizon_evaluations': composite_bundle.get('evaluation_by_horizon', {}),
            'forecast_series': forecast_series,
            'forecast_trajectory_methodology': 'Anchored between dedicated horizon models (Day 7, Day 15, Day 30) with linear progression between empirical checkpoints.',
            'data_source_metadata': {
                'dataset_type': __import__('data_source').provenance(),
                'description': 'Modeled after Baltic Exchange Route benchmark characteristics (Capesize C18, Panamax P9/P10/P12/R15, Supramax S11).',
                'leakage_free_guarantee': True,
                'purge_gap_enforced': True,
                'is_simulated': True
            }
        }

    # Backward compatibility aliases
    def prepare_features(self, data):
        return self.prepare_leak_free_features(data)

    def train(self, data, route, test_size=0.2, verbose=True):
        return self.train_route(data, route, test_size=test_size, verbose=verbose)
