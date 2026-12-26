"""Render entry point.

The FastAPI application lives in ``backend/app/main.py``. Render services
configured with the repository root as the working directory start with
``uvicorn main:app``; this module puts ``backend/`` on ``sys.path`` and
re-exports the existing ``app`` instance (no duplicate application).

When the service root directory is ``backend/``, use ``app.main:app`` instead.
"""
import sys
from pathlib import Path

_BACKEND = Path(__file__).resolve().parent / "backend"
if str(_BACKEND) not in sys.path:
    sys.path.insert(0, str(_BACKEND))

from app.main import app  # noqa: E402,F401
