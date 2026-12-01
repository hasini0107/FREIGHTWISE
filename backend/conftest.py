"""
pytest bootstrap: make `backend/` importable and make sure generated artifacts
(training CSV, trained models, SQLite DB) exist, so the suite passes on a fresh clone.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from bootstrap import ensure_artifacts  # noqa: E402

ensure_artifacts(verbose=True)
