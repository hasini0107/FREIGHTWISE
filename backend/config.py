"""
FREIGHTWISE Configuration Module
Provides environment-aware configuration for development, testing, and production.
"""

import os
import secrets
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent

_DEFAULT_DEV_ORIGINS = (
    'http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000,'
    'http://127.0.0.1:3000,http://localhost:5000,http://127.0.0.1:5000'
)


def parse_origins(raw):
    """Split a comma-separated CORS_ORIGINS value; trims spaces/trailing slashes, drops blanks."""
    return [o.strip().rstrip('/') for o in str(raw or '').split(',') if o.strip()]


class Config:
    """Base configuration."""
    # No hardcoded fallback: set SECRET_KEY in the environment for stable sessions;
    # otherwise a random per-process key is generated.
    SECRET_KEY = os.environ.get('SECRET_KEY') or secrets.token_hex(32)
    DEBUG = False
    TESTING = False
    
    # Server configuration
    HOST = os.environ.get('FLASK_HOST', '127.0.0.1')  # Secure default: localhost only
    # FLASK_PORT wins; PORT is what most hosts (Render, Railway, Heroku, Fly) inject.
    PORT = int(os.environ.get('FLASK_PORT') or os.environ.get('PORT') or 5000)

    # CORS: browsers on a different origin than the API (e.g. a static frontend host) must be listed here.
    # Production example: CORS_ORIGINS=https://freightwise.example.com
    # Defaults cover local frontend dev/preview servers only.
    CORS_ORIGINS = parse_origins(os.environ.get('CORS_ORIGINS', _DEFAULT_DEV_ORIGINS))

    # API hardening (see security.py). Unset API key = open API (fine for local/demo use).
    API_KEY = os.environ.get('FREIGHTWISE_API_KEY') or None
    RATE_LIMIT_PER_MIN = int(os.environ.get('RATE_LIMIT_PER_MIN', 120))
    TRUST_PROXY = os.environ.get('TRUST_PROXY', '0').lower() in ('1', 'true', 'yes')
    # Optional shared rate-limit store (e.g. redis://redis:6379/0). Unset = per-worker in-process limiter.
    RATE_LIMIT_REDIS_URL = os.environ.get('RATE_LIMIT_REDIS_URL') or None

    # Paths
    DATA_DIR = BASE_DIR / 'data'
    MODELS_DIR = BASE_DIR / 'models'
    DIST_DIR = BASE_DIR.parent / 'frontend' / 'dist'
    # FREIGHTWISE_DB_PATH lets containers keep the recommendation log on a mounted volume.
    DB_PATH = Path(os.environ.get('FREIGHTWISE_DB_PATH') or (BASE_DIR / 'database' / 'freightwise.db'))

    # Data source metadata
    import data_source as _ds
    DATA_SOURCE_NAME = _ds.source_name("Simulated Historical Benchmark (Baltic C18/P9/P10/S11/P12/R15 Modeled)")
    DATA_SOURCE_IS_SIMULATED = _ds.is_simulated()
    DATA_VERSION = "2.0-PRO-FINAL"


class DevelopmentConfig(Config):
    """Development configuration."""
    DEBUG = True


class TestingConfig(Config):
    """Testing configuration."""
    TESTING = True
    DEBUG = False
    API_KEY = None
    RATE_LIMIT_PER_MIN = 0
    RATE_LIMIT_REDIS_URL = None
    DB_PATH = BASE_DIR / 'database' / 'test_freightwise.db'


class ProductionConfig(Config):
    """Production configuration."""
    DEBUG = False
    # In production, bind to 0.0.0.0 only when explicitly configured
    HOST = os.environ.get('FLASK_HOST', '0.0.0.0')


config_by_name = {
    'development': DevelopmentConfig,
    'testing': TestingConfig,
    'production': ProductionConfig,
    'default': ProductionConfig   # Safe default: never expose the Werkzeug debugger accidentally
}

def get_config():
    env = os.environ.get('FLASK_ENV', 'default').lower()
    cfg = config_by_name.get(env)
    if cfg is None:
        import warnings
        warnings.warn(
            f"Unknown FLASK_ENV={env!r}; falling back to ProductionConfig (DEBUG=False). "
            "Set FLASK_ENV=development explicitly to enable debug mode.",
            RuntimeWarning,
            stacklevel=2,
        )
        cfg = ProductionConfig
    return cfg
