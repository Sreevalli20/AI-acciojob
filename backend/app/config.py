"""Configuration loaded from environment / .env files."""
import os
from pathlib import Path

from dotenv import load_dotenv

# Load backend/.env first, then the repo-root .env (user-provided secrets).
_BACKEND_DIR = Path(__file__).resolve().parents[1]
_REPO_ROOT = Path(__file__).resolve().parents[2]
load_dotenv(_BACKEND_DIR / ".env")
load_dotenv(_REPO_ROOT / ".env")

# Dataset lives at the repository root (restaurants.json, dishes.json, intents.json).
DATA_DIR = Path(os.environ.get("DATA_DIR", str(_REPO_ROOT)))

GROQ_API_KEY = os.environ.get("GROQ_API_KEY", "")
GROQ_MODEL = os.environ.get("GROQ_MODEL", "openai/gpt-oss-20b")
FRONTEND_URL = os.environ.get("FRONTEND_URL", "http://localhost:5173")
ENVIRONMENT = os.environ.get("ENVIRONMENT", os.environ.get("APP_ENV", "development"))
PORT = int(os.environ.get("PORT", "8000"))

# Business-rule constants
LARGE_ORDER_THRESHOLD = 2000  # INR; orders above this need a second confirmation
AVG_CITY_SPEED_KMH = 20.0     # used only for ETA estimates when coords are given
SPICY_MIN_LEVEL = 3           # spice_level >= 3 counts as "spicy"
LIGHT_MAX_SPICE = 2           # "light" food means spice_level <= 2
