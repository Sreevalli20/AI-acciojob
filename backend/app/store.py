"""In-memory cart store with JSON-file order persistence.

Carts are ephemeral (per cart_id). Orders are persisted to
backend/storage/orders.json so order history survives restarts.
"""
import json
import time
import uuid
from pathlib import Path
from typing import Optional

from . import data

_STORAGE = Path(__file__).resolve().parents[1] / "storage" / "orders.json"

_carts: dict[str, dict] = {}
_orders: list[dict] = []


def _load_orders() -> None:
    global _orders
    if _STORAGE.exists():
        try:
            _orders = json.loads(_STORAGE.read_text(encoding="utf-8"))
        except Exception:
            _orders = []


def _save_orders() -> None:
    _STORAGE.parent.mkdir(parents=True, exist_ok=True)
    _STORAGE.write_text(json.dumps(_orders, indent=1), encoding="utf-8")


_load_orders()


def create_cart(restaurant_id: Optional[str] = None, diet: Optional[str] = None,
                allergens: Optional[list] = None) -> dict:
    cart_id = "cart_" + uuid.uuid4().hex[:12]
    _carts[cart_id] = {
        "id": cart_id,
        "restaurant_id": restaurant_id,
        "diet": diet,
        "allergens": [a.lower() for a in (allergens or [])],
        "items": {},  # dish_id -> qty
        "created_at": time.time(),
    }
    return get_cart(cart_id)


def get_cart(cart_id: str) -> Optional[dict]:
    return _carts.get(cart_id)


def delete_cart(cart_id: str) -> bool:
    return _carts.pop(cart_id, None) is not None


def add_item(cart_id: str, dish_id: str, qty: int) -> dict:
    from . import rules
    cart = _carts[cart_id]
    dish = data.dish_by_id()[dish_id]
    # Enforce stored dietary/allergen constraints if the cart has them.
    if cart.get("diet") or cart.get("allergens"):
        if not rules.dish_is_safe(dish, cart.get("diet"), cart.get("allergens") or []):
            raise PermissionError("This dish violates the cart's dietary/allergen rules")
    rid = dish["restaurant_id"]
    if cart["restaurant_id"] and cart["restaurant_id"] != rid:
        raise ValueError("Cart already has items from a different restaurant")
    cart["restaurant_id"] = rid
    cart["items"][dish_id] = cart["items"].get(dish_id, 0) + qty
    return get_cart(cart_id)


def update_item(cart_id: str, dish_id: str, qty: int) -> dict:
    cart = _carts[cart_id]
    if qty <= 0:
        cart["items"].pop(dish_id, None)
    else:
        cart["items"][dish_id] = qty
    if not cart["items"]:
        cart["restaurant_id"] = None
    return get_cart(cart_id)


def remove_item(cart_id: str, dish_id: str) -> dict:
    return update_item(cart_id, dish_id, 0)


def cart_summary(cart_id: str, user_lat=None, user_lng=None) -> dict:
    cart = _carts[cart_id]
    rid = cart["restaurant_id"]
    restaurant = data.restaurant_by_id().get(rid) if rid else None
    items = []
    total = 0
    max_prep = 0
    for did, qty in cart["items"].items():
        d = data.dish_by_id().get(did)
        if not d:
            continue
        line = d["price"] * qty
        total += line
        max_prep = max(max_prep, d["prep_minutes"])
        items.append({**data.safe_dish_public(d), "qty": qty, "line_total": line})
    eta = None
    if restaurant:
        eta = data_rules_eta(restaurant, max_prep, user_lat, user_lng)
    return {
        "id": cart_id,
        "restaurant_id": rid,
        "restaurant": data.safe_restaurant_public(restaurant) if restaurant else None,
        "restaurant_is_open": restaurant["is_open"] if restaurant else None,
        "items": items,
        "item_count": sum(i["qty"] for i in items),
        "total": total,
        "exceeds_large_order_threshold": total > 2000,
        "eta": eta,
    }


def data_rules_eta(restaurant, prep, lat, lng):
    from . import rules
    return rules.eta_for_restaurant(restaurant, prep, lat, lng)


def place_order(cart_id: str, address=None, delivery_lat=None, delivery_lng=None) -> dict:
    summary = cart_summary(cart_id, delivery_lat, delivery_lng)
    if not summary["items"]:
        raise ValueError("Cart is empty")
    # Re-validate every item against the cart's stored constraints.
    from . import rules
    cart = _carts[cart_id]
    for did in cart["items"]:
        d = data.dish_by_id().get(did)
        if d and (cart.get("diet") or cart.get("allergens")) and not rules.dish_is_safe(
            d, cart.get("diet"), cart.get("allergens") or []
        ):
            raise PermissionError("Cart contains a dish that violates dietary/allergen rules")
    restaurant = summary["restaurant"]
    if not restaurant["is_open"]:
        raise PermissionError("Restaurant is closed and cannot take orders")
    order = {
        "id": "ord_" + uuid.uuid4().hex[:12],
        "restaurant_id": restaurant["id"],
        "restaurant_name": restaurant["name"],
        "city": restaurant["city"],
        "items": [
            {
                "dish_id": i["id"],
                "name": i["name"],
                "qty": i["qty"],
                "unit_price": i["price"],
                "line_total": i["line_total"],
            }
            for i in summary["items"]
        ],
        "total": summary["total"],
        "status": "placed",
        "address": address,
        "eta": summary["eta"],
        "created_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
    }
    _orders.append(order)
    _save_orders()
    _carts.pop(cart_id, None)
    return order


def list_orders() -> list[dict]:
    return list(reversed(_orders))


def get_order(order_id: str) -> Optional[dict]:
    for o in _orders:
        if o["id"] == order_id:
            return o
    return None
