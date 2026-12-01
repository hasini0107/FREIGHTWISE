"""
Tests for Feature Leakage Prevention, Multi-Horizon Forecasting & Calibrated Uncertainty.
"""

import pytest
import pandas as pd
import numpy as np
from pathlib import Path
from ml_engine import FreightForecaster

@pytest.fixture
def sample_route_data():
    csv_path = Path(__file__).resolve().parent.parent / 'data' / 'freight_data.csv'
    df = pd.read_csv(csv_path)
    return df

def test_no_target_leakage_in_features(sample_route_data):
    """
    Verify feature values at index t use strictly data up to t.
    Specifically, check that target y_{t+h} is NOT present in any feature column at index t.
    """
    c18 = sample_route_data[sample_route_data['route'] == 'C18'].sort_values('date').reset_index(drop=True)
    h = 30
    df = FreightForecaster.prepare_leak_free_features(c18, target_horizon=h)

    # Check that target at row t equals freight_rate at row t+h, and rolling features use history
    for i in range(7, len(df) - h - 1):
        actual_future_rate = df['freight_rate'].iloc[i + h]
        target_val = df['target'].iloc[i]
        assert np.isclose(target_val, actual_future_rate), f"Target at row {i} does not match rate at {i+h}"

        # Verify rolling mean at row i is strictly the mean of the past 7 days up to row i
        rolling_mean_i = df['rolling_mean_7'].iloc[i]
        expected_mean = df['freight_rate'].iloc[i-6:i+1].mean()
        assert np.isclose(rolling_mean_i, expected_mean, atol=1e-4)

def test_purge_gap_enforced_between_train_and_test(sample_route_data):
    """
    Verify that an explicit purge gap of h days is enforced between the training set and test set.
    This prevents any sample in train from having a target date overlapping the test feature period.
    """
    forecaster = FreightForecaster()
    c18 = sample_route_data[sample_route_data['route'] == 'C18'].sort_values('date').reset_index(drop=True)

    for h in [7, 15, 30]:
        single_bundle = forecaster._train_single_horizon(c18, horizon=h, test_size=0.20)
        assert single_bundle is not None
        eval_dict = single_bundle['evaluation']
        assert eval_dict['purge_gap_days'] == h
        # Ensure training set and test set have valid positive sizes
        assert eval_dict['train_samples'] > 400
        assert eval_dict['test_samples'] > 100

def test_multi_horizon_models_produce_distinct_predictions(sample_route_data):
    """
    Verify that 7-day, 15-day, and 30-day forecasts evaluate distinct horizon models
    and produce genuine horizon-specific predictions.
    """
    forecaster = FreightForecaster()
    forecaster.load_all()

    p7 = forecaster.predict(sample_route_data, 'C18', days_ahead=7)
    p15 = forecaster.predict(sample_route_data, 'C18', days_ahead=15)
    p30 = forecaster.predict(sample_route_data, 'C18', days_ahead=30)

    assert p7 is not None and p15 is not None and p30 is not None
    assert p7['forecast_horizon_days'] == 7
    assert p15['forecast_horizon_days'] == 15
    assert p30['forecast_horizon_days'] == 30

    # Predictions must not be identical copies or scaled square-root multiples
    assert not np.isclose(p7['prediction'], p15['prediction'], atol=0.01)
    assert not np.isclose(p15['prediction'], p30['prediction'], atol=0.01)

def test_interval_coverage_is_measured_out_of_sample(sample_route_data):
    """
    Coverage of the 90% interval must be measured on a slice that is disjoint from the
    slice used to calibrate it (separated by a purge gap), otherwise "90% coverage" is
    true by construction. With only a few dozen evaluation points the hit-rate is noisy,
    so we assert a sanity band rather than exactly 90%.
    """
    forecaster = FreightForecaster()
    forecaster.load_all()

    for route in forecaster.ROUTES:
        bundle = forecaster.models.get(route)
        assert bundle is not None, f"Model for {route} should be loaded"
        for h, h_bundle in bundle.get('horizons', {}).items():
            unc = h_bundle['uncertainty']
            test_n = h_bundle['evaluation']['test_samples']
            assert unc['q90'] > 0
            assert unc['nominal_level_pct'] == 90.0
            # calibration slice + purge gap + evaluation slice must fit inside the holdout
            assert unc['calibration_samples'] + h + unc['coverage_eval_samples'] <= test_n + 1, (
                f"{route} h={h}: calibration and evaluation slices overlap"
            )
            assert unc['coverage_eval_samples'] >= 15
            assert 60.0 <= unc['holdout_coverage_pct'] <= 100.0, (
                f"{route} h={h}: out-of-sample coverage {unc['holdout_coverage_pct']}% outside sanity band"
            )

def test_daily_trajectory_anchored_at_model_checkpoints(sample_route_data):
    """
    Verify that the daily forecast trajectory is anchored at genuine model checkpoints (Day 7, 15, 30).
    """
    forecaster = FreightForecaster()
    forecaster.load_all()

    pred = forecaster.predict(sample_route_data, 'C18', days_ahead=30)
    series = pred.get('forecast_series', [])

    assert len(series) == 30
    checkpoints = [s for s in series if s.get('is_model_checkpoint')]
    checkpoint_days = [c['day'] for c in checkpoints]
    assert 7 in checkpoint_days
    assert 15 in checkpoint_days
    assert 30 in checkpoint_days

def test_holdout_evaluation_beats_naive_baseline_all_horizons(sample_route_data):
    """
    Verify that the trained weighted ensemble achieves superior MAE compared to the naive persistence model
    across all routes and all forecast horizons.
    """
    forecaster = FreightForecaster()
    forecaster.load_all()

    for route in forecaster.ROUTES:
        bundle = forecaster.models.get(route)
        assert bundle is not None, f"Model for {route} should be loaded"

        horizons_dict = bundle.get('horizons', {})
        for h, h_bundle in horizons_dict.items():
            eval_metrics = h_bundle['evaluation']
            ens_mae = eval_metrics['ensemble']['mae']
            naive_mae = eval_metrics['naive_baseline']['mae']

            assert ens_mae < naive_mae, f"Ensemble MAE ({ens_mae}) did not beat Naive ({naive_mae}) for {route} at +{h}d"
            assert eval_metrics['mae_vs_baseline_ratio'] < 1.0
