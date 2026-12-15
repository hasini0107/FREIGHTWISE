"""
Guards the single source of truth for port / vessel specifications.

data/port_specs.json is canonical. Everything else must agree with it:
engine dicts, sea-route data, generated CSVs, the README table, the frontend copy.
If one of these fails, edit data/port_specs.json and run:  python scripts/sync_specs.py
"""
import json
import re
from pathlib import Path

import pandas as pd

from port_constraint_engine import PortConstraintEngine, load_spec_document
from sea_routes_data import DESTINATION_PORTS

BACKEND = Path(__file__).resolve().parent.parent
ROOT = BACKEND.parent
DOC = load_spec_document()


def test_engine_uses_canonical_file():
    assert PortConstraintEngine.PORT_SPECS == DOC['ports']
    assert PortConstraintEngine.VESSEL_SPECS == DOC['vessel_classes']


def test_every_port_has_complete_dimensions():
    for name, spec in DOC['ports'].items():
        for key in ('draft', 'max_loa', 'max_beam', 'capacity', 'berth_count', 'state', 'port'):
            assert spec.get(key) is not None, f'{name} missing {key}'


def test_sea_routes_ports_match_canonical():
    assert set(DESTINATION_PORTS) == set(DOC['ports'])
    for name, spec in DOC['ports'].items():
        for key in ('draft', 'max_loa', 'max_beam', 'capacity', 'state', 'port'):
            assert DESTINATION_PORTS[name][key] == spec[key], f'{name}.{key} differs in sea_routes_data'


def test_csvs_match_canonical():
    ports = pd.read_csv(BACKEND / 'data' / 'port_constraints.csv').set_index('port')
    for name, spec in DOC['ports'].items():
        assert ports.loc[name, 'draft'] == spec['draft']
        assert ports.loc[name, 'max_loa'] == spec['max_loa']
        assert ports.loc[name, 'max_beam'] == spec['max_beam']
    vessels = pd.read_csv(BACKEND / 'data' / 'vessel_specs.csv').set_index('vessel_type')
    for name, spec in DOC['vessel_classes'].items():
        for key in ('draft', 'loa', 'beam', 'capacity'):
            assert vessels.loc[name, key] == spec[key], f'{name}.{key} differs in vessel_specs.csv'


def test_readme_table_matches_canonical():
    text = (ROOT / 'README.md').read_text(encoding='utf-8')
    for name, spec in DOC['ports'].items():
        m = re.search(rf"\| \*\*{re.escape(name)}\*\* \|[^\n]*", text)
        assert m, f'{name} missing from README port table'
        row = m.group(0)
        assert f"{spec['draft']:.1f} m" in row, f'README draft for {name}'
        assert f"{spec['max_loa']:.0f} m" in row, f'README max LOA for {name}'
        assert f"{spec['max_beam']:.1f} m" in row, f'README max beam for {name}'


def test_frontend_copy_matches_canonical():
    copy = json.loads((ROOT / 'frontend' / 'src' / 'data' / 'portSpecs.json').read_text(encoding='utf-8'))
    assert copy == DOC


def test_paradip_max_loa_single_value():
    """Regression: README said 230 m while the backend said 260 m."""
    readme = (ROOT / 'README.md').read_text(encoding='utf-8')
    row = re.search(r"\| \*\*Paradip\*\* \|[^\n]*", readme).group(0)
    assert f"{DOC['ports']['Paradip']['max_loa']:.0f} m" in row


def test_ukc_margin_single_source_of_truth():
    assert PortConstraintEngine.DEFAULT_UKC_MARGIN_M == DOC['ukc_margin_m'] == 0.5
    copy = json.loads((ROOT / 'frontend' / 'src' / 'data' / 'portSpecs.json').read_text(encoding='utf-8'))
    assert copy['ukc_margin_m'] == DOC['ukc_margin_m']


def _count_tests() -> int:
    """Count test functions the way pytest collects them: top-level test_* and Test* class methods."""
    import ast
    total = 0
    for path in (BACKEND / 'tests').glob('test_*.py'):
        tree = ast.parse(path.read_text(encoding='utf-8'))
        for node in tree.body:
            if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)) and node.name.startswith('test'):
                total += 1
            elif isinstance(node, ast.ClassDef) and node.name.startswith('Test'):
                total += sum(isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef)) and n.name.startswith('test')
                             for n in node.body)
    return total


def test_documented_test_count_matches_suite():
    """Regression: README said 39 tests while the suite had grown to 55+. Docs must state the real count."""
    actual = _count_tests()
    readme = (ROOT / 'README.md').read_text(encoding='utf-8')
    assert f'covering {actual} backend test cases' in readme, f'README must say {actual} backend test cases'
    ml_doc = (ROOT / 'ML_MODEL_DOCUMENTATION.md').read_text(encoding='utf-8')
    assert f'# {actual} backend tests' in ml_doc, f'ML_MODEL_DOCUMENTATION.md must say {actual} backend tests'
