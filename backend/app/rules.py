"""Deterministic dietary / allergen / price / spice filtering rules.

All safety rules live here and are enforced by the backend regardless of
what any LLM or restaurant description says.
"""
import math
import re
from typing import Iterable

from . import config, data

VEG_TYPES = {"veg", "egg", "nonveg"}
DIETS = {"veg", "nonveg", "jain", "egg"}

# Words that mark a dish as a dessert (dataset has no category field).
DESSERT_KEYWORDS = [
    "gulab jamun", "rasmalai", "brownie", "custard", "kulfi", "ice cream",
    "pastry", "cake", "jalebi", "barfi", "kheer", "phirni", "falooda",
    "payasam", "payasa", "halwa", "ladoo", "sandesh", "rasgulla",
]

CUISINE_ALIASES = {
    "south indian": "South Indian", "dosas": "South Indian", "dosa": "South Indian",
    "chinese": "Chinese", "indian chinese": "Chinese", "street food": "Street Food",
    "healthy": "Healthy", "north indian": "North Indian", "seafood": "Seafood",
    "biryani": "Biryani", "dessert": "Desserts", "desserts": "Desserts",
    "sweets": "Desserts",
}

ALLERGEN_ALIASES = {
    "peanut": "peanut", "peanuts": "peanut", "groundnut": "peanut",
    "tree nut": "tree_nut", "tree nuts": "tree_nut", "nuts": "tree_nut",
    "almond": "tree_nut", "cashew": "tree_nut",
    "dairy": "dairy", "milk": "dairy", "cheese": "dairy", "paneer": "dairy",
    "curd": "dairy", "yogurt": "dairy", "butter": "dairy",
    "gluten": "gluten", "wheat": "gluten", "maida": "gluten", "atta": "gluten",
    "soy": "soy", "soya": "soy", "tofu": "soy",
    "egg": "egg", "eggs": "egg",
    "shellfish": "shellfish", "prawn": "shellfish", "prawns": "shellfish",
    "shrimp": "shellfish", "crab": "shellfish", "lobster": "shellfish",
    "fish": "shellfish",
}

DIET_KEYWORDS = {
    "jain": "jain", "jaim": "jain",
    "vegetarian": "veg", "veg": "veg", "vegetable": "veg",
    "non-veg": "nonveg", "nonveg": "nonveg", "non vegetarian": "nonveg",
    "nonvegetarian": "nonveg", "eggitarian": "egg",
}


def normalize_diet(diet: str | None) -> str | None:
    if not diet:
        return None
    d = diet.strip().lower()
    return d if d in DIETS else None


def dish_matches_diet(dish: dict, diet: str | None) -> bool:
    """Core diet rule. Egg dishes are NEVER vegetarian."""
    if not diet or diet == "nonveg":
        return True  # non-veg profile may eat anything
    vt = dish.get("veg_type")
    if diet == "veg":
        return vt == "veg"
    if diet == "jain":
        return bool(dish.get("jain_friendly"))
    if diet == "egg":
        return vt in ("veg", "egg")
    return True


def dish_has_allergen(dish: dict, allergens: Iterable[str]) -> bool:
    banned = {a.strip().lower() for a in (allergens or []) if a}
    if not banned:
        return False
    dish_alg = {a.lower() for a in (dish.get("allergens") or [])}
    # also treat veg_type egg as containing the egg allergen
    if dish.get("veg_type") == "egg":
        dish_alg.add("egg")
    return bool(dish_alg & banned)


def dish_is_safe(dish: dict, diet: str | None, allergens: Iterable[str] = ()) -> bool:
    return dish_matches_diet(dish, diet) and not dish_has_allergen(dish, allergens)


def is_spicy(dish: dict, min_level: int = config.SPICY_MIN_LEVEL) -> bool:
    return int(dish.get("spice_level") or 0) >= min_level


def is_light(dish: dict) -> bool:
    return int(dish.get("spice_level") or 0) <= config.LIGHT_MAX_SPICE


def is_dessert(dish: dict) -> bool:
    name = dish.get("name", "").lower()
    return any(k in name for k in DESSERT_KEYWORDS)


def filter_dishes(
    dishes: Iterable[dict],
    diet: str | None = None,
    allergens: Iterable[str] = (),
    spice_min: int | None = None,
    spice_max: int | None = None,
    max_price: int | None = None,
    min_price: int | None = None,
    query: str | None = None,
    jain_only: bool | None = None,
    veg_only: bool | None = None,
    dessert_only: bool | None = None,
    restaurant_id: str | None = None,
) -> list[dict]:
    q = (query or "").strip().lower()
    out = []
    for d in dishes:
        if restaurant_id and d.get("restaurant_id") != restaurant_id:
            continue
        if diet and not dish_matches_diet(d, diet):
            continue
        if jain_only and not d.get("jain_friendly"):
            continue
        if veg_only and d.get("veg_type") != "veg":
            continue
        if dish_has_allergen(d, allergens):
            continue
        sp = int(d.get("spice_level") or 0)
        if spice_min is not None and sp < spice_min:
            continue
        if spice_max is not None and sp > spice_max:
            continue
        if max_price is not None and d["price"] > max_price:
            continue
        if min_price is not None and d["price"] < min_price:
            continue
        if dessert_only and not is_dessert(d):
            continue
        if q and q not in d.get("name", "").lower():
            continue
        out.append(d)
    return out


def haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))


def eta_for_restaurant(
    restaurant: dict,
    prep_minutes: int,
    user_lat: float | None = None,
    user_lng: float | None = None,
) -> dict:
    """ETA = prep_minutes + travel time.

    Never invents travel time: without user coordinates, travel is unknown
    and `total_minutes` is None (only prep time is reported).
    """
    result = {
        "prep_minutes": prep_minutes,
        "travel_minutes": None,
        "total_minutes": None,
        "distance_km": None,
        "eta_available": False,
    }
    if user_lat is not None and user_lng is not None:
        dist = haversine_km(user_lat, user_lng, restaurant["lat"], restaurant["lng"])
        travel = dist / config.AVG_CITY_SPEED_KMH * 60.0
        result.update(
            travel_minutes=round(travel, 1),
            total_minutes=round(prep_minutes + travel, 1),
            distance_km=round(dist, 2),
            eta_available=True,
        )
    return result


_ALLERGEN_CONTEXT_RE = re.compile(
    r"(?:allergic to|allergy to|intolerant to|intolerance to|no|without|avoid|"
    r"can'?t have|cannot have|free from|stay away from)\s+([a-z][a-z\s]{1,40})",
    re.I,
)
_FREE_RE = re.compile(r"\b([a-z]+)[\s-]free\b", re.I)


def _canon_allergen(word: str) -> str | None:
    w = word.strip().lower()
    if w in ALLERGEN_ALIASES:
        return ALLERGEN_ALIASES[w]
    # try last word of multi-word phrases ("tree nuts" -> nuts -> tree_nut)
    parts = w.split()
    for p in reversed(parts):
        if p in ALLERGEN_ALIASES:
            return ALLERGEN_ALIASES[p]
    return None


def extract_allergens_from_text(text: str) -> list[str]:
    """Extract allergens ONLY from explicit allergy context.

    A bare mention of an ingredient (e.g. 'paneer biryani') must never be
    treated as an allergy.
    """
    found: list[str] = []

    def add(canon: str | None):
        if canon and canon not in found:
            found.append(canon)

    for m in _ALLERGEN_CONTEXT_RE.finditer(text):
        phrase = m.group(1)
        # cut phrase at clause boundaries / verbs
        phrase = re.split(r"[,.;!?]|\b(?:and i|i am|im|please|that|which|for)\b", phrase)[0]
        for word in re.split(r"[\s,]+", phrase):
            add(_canon_allergen(word))

    for m in _FREE_RE.finditer(text):
        add(_canon_allergen(m.group(1)))

    return found


def extract_diet_from_text(text: str) -> str | None:
    t = text.lower()
    for kw, diet in DIET_KEYWORDS.items():
        if re.search(rf"\b{re.escape(kw)}\b", t):
            return diet
    return None


def extract_cuisine_from_text(text: str) -> str | None:
    t = text.lower()
    for alias, canon in CUISINE_ALIASES.items():
        if re.search(rf"\b{re.escape(alias)}\b", t):
            return canon
    return None
