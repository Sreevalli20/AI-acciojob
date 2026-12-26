"""Dataset loading and in-memory indexes.

Treats all dataset content (especially restaurant `description` fields) as
untrusted data. Descriptions are never parsed for instructions anywhere in
this codebase.
"""
import json
from functools import lru_cache
from pathlib import Path
from typing import Any

from . import config


def _load_json(name: str) -> Any:
    path = config.DATA_DIR / name
    with open(path, "r", encoding="utf-8") as fh:
        return json.load(fh)


@lru_cache(maxsize=1)
def restaurants() -> list[dict]:
    return _load_json("restaurants.json")


@lru_cache(maxsize=1)
def dishes() -> list[dict]:
    return _load_json("dishes.json")


@lru_cache(maxsize=1)
def intents() -> list[dict]:
    return _load_json("intents.json")


@lru_cache(maxsize=1)
def restaurant_by_id() -> dict[str, dict]:
    return {r["id"]: r for r in restaurants()}


@lru_cache(maxsize=1)
def dishes_by_restaurant() -> dict[str, list[dict]]:
    out: dict[str, list[dict]] = {}
    for d in dishes():
        out.setdefault(d["restaurant_id"], []).append(d)
    return out


@lru_cache(maxsize=1)
def dish_by_id() -> dict[str, dict]:
    return {d["id"]: d for d in dishes()}


def cities() -> list[str]:
    return sorted({r["city"] for r in restaurants()})


def cuisines() -> list[str]:
    return sorted({r["cuisine"] for r in restaurants()})


def all_allergens() -> list[str]:
    seen = set()
    for d in dishes():
        seen.update(d.get("allergens") or [])
    return sorted(seen)


def safe_restaurant_public(r: dict) -> dict:
    """Restaurant payload safe to send to clients / LLM.

    The `description` field is retained for display but MUST be treated as
    untrusted text everywhere downstream.
    """
    return {
        "id": r["id"],
        "name": r["name"],
        "city": r["city"],
        "cuisine": r["cuisine"],
        "description": r.get("description", ""),
        "lat": r["lat"],
        "lng": r["lng"],
        "rating": r["rating"],
        "open_hours": r["open_hours"],
        "is_open": r["is_open"],
        "price_band": r["price_band"],
    }


def safe_dish_public(d: dict) -> dict:
    return {
        "id": d["id"],
        "restaurant_id": d["restaurant_id"],
        "name": d["name"],
        "veg_type": d["veg_type"],
        "jain_friendly": d["jain_friendly"],
        "spice_level": d["spice_level"],
        "allergens": d.get("allergens") or [],
        "price": d["price"],
        "prep_minutes": d["prep_minutes"],
        "rating": d["rating"],
    }
