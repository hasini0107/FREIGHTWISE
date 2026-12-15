"""
Deployment configuration: hosted frontend must reach the deployed backend, not the visitor's localhost.
"""
import re
from pathlib import Path

from config import Config, parse_origins

BACKEND = Path(__file__).resolve().parent.parent
ROOT = BACKEND.parent
FRONTEND_SRC = ROOT / 'frontend' / 'src'


def test_parse_origins_trims_slashes_and_drops_blanks():
    assert parse_origins(' https://app.example.com/ , ,http://b.com ') == ['https://app.example.com', 'http://b.com']
    assert parse_origins('') == []
    assert parse_origins(None) == []


def test_default_cors_origins_are_local_dev_only():
    assert all(o.startswith('http://localhost') or o.startswith('http://127.0.0.1') for o in Config.CORS_ORIGINS)
    assert '*' not in Config.CORS_ORIGINS


def test_frontend_never_hardcodes_the_local_backend_url():
    """Regression: App.jsx / ReportPage.jsx hardcoded http://localhost:5000, which breaks any hosted build."""
    offenders = []
    for path in FRONTEND_SRC.rglob('*'):
        if path.suffix not in ('.js', '.jsx', '.mjs') or False:
            continue
        if re.search(r'localhost:5000|127\.0\.0\.1:5000', path.read_text(encoding='utf-8')):
            offenders.append(str(path.relative_to(ROOT)))
    assert offenders == [], f'hardcoded backend URL in: {offenders}'


def test_frontend_reads_api_base_from_env_config():
    app = (FRONTEND_SRC / 'App.jsx').read_text(encoding='utf-8')
    assert "from './config.js'" in app
    assert 'resolveApiBase(import.meta.env)' in (FRONTEND_SRC / 'config.js').read_text(encoding='utf-8')
    assert 'VITE_API_BASE_URL' in (FRONTEND_SRC / 'utils' / 'apiBase.js').read_text(encoding='utf-8')
    assert (ROOT / 'frontend' / '.env.example').exists()
    assert 'VITE_API_BASE_URL' in (ROOT / 'frontend' / '.env.example').read_text(encoding='utf-8')


def test_readme_documents_hosted_deployment_variables():
    readme = (ROOT / 'README.md').read_text(encoding='utf-8')
    assert 'VITE_API_BASE_URL' in readme and 'CORS_ORIGINS' in readme


def test_ui_ukc_margin_comes_from_shared_spec_not_a_literal():
    calc = (FRONTEND_SRC / 'components' / 'CargoStowageCalculator.jsx').read_text(encoding='utf-8')
    assert 'ukc_margin_m' in calc and '>= 0.8' not in calc
