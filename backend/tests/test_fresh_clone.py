"""
Regression tests for the "fresh git clone" path: generated artifacts are not committed,
so the bootstrap must be able to rebuild them from nothing.
"""
import tempfile
from pathlib import Path

import pandas as pd

import bootstrap
from config import Config


def test_ensure_data_builds_all_datasets_in_an_empty_directory():
    original = bootstrap.DATA_DIR
    with tempfile.TemporaryDirectory() as tmp:
        try:
            bootstrap.DATA_DIR = Path(tmp) / 'data'
            created = bootstrap.ensure_data(verbose=False)
            assert created is True
            for name in ('freight_data.csv', 'port_constraints.csv', 'vessel_specs.csv'):
                assert (bootstrap.DATA_DIR / name).exists(), f"{name} was not generated"
            df = pd.read_csv(bootstrap.DATA_DIR / 'freight_data.csv')
            assert {'date', 'route', 'freight_rate'} <= set(df.columns)
            assert df['route'].nunique() == 6
            # second call is a no-op
            assert bootstrap.ensure_data(verbose=False) is False
        finally:
            bootstrap.DATA_DIR = original


def test_data_generation_is_deterministic():
    from data_generator import FreightDataGenerator
    a = FreightDataGenerator(days=120).generate_freight_data()
    b = FreightDataGenerator(days=120).generate_freight_data()
    pd.testing.assert_frame_equal(a, b)


def test_setup_script_imports_and_has_entrypoint():
    import setup as freightwise_setup
    assert callable(freightwise_setup.main)
    assert callable(freightwise_setup.check_api)


def test_no_hardcoded_secret_key():
    assert Config.SECRET_KEY != 'freightwise-maritime-enterprise-key-2026'
    assert len(Config.SECRET_KEY) >= 32
