"""Twiggy Genie API — FastAPI application."""
from typing import Optional

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from . import assistant, config, data, rules, store
from .models import (
    CartItemIn, CartItemPatch, CheckoutIn, ChatIn,
)

app = FastAPI(
    title="Twiggy Genie API",
    version="1.0.0",
    description=(
        "Food-ordering assistant API backed by the Twiggy Genie dataset "
        "(120 restaurants, 3,000 dishes) with Groq-powered chat. "
        "All dietary, allergen, budget, availability and confirmation rules "
        "are enforced deterministically in backend logic."
    ),
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        config.FRONTEND_URL,
        "https://frontend-gamma-ecru-m8dndislo7.vercel.app",
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _dish_out(d: dict) -> dict:
    out = data.safe_dish_public(d)
    r = data.restaurant_by_id().get(d["restaurant_id"], {})
    out["restaurant_name"] = r.get("name")
    out["restaurant_city"] = r.get("city")
    return out


# --------------------------------------------------------------------------
# Meta / health
# --------------------------------------------------------------------------

@app.get("/", tags=["meta"])
def root():
    return {
        "service": "Twiggy Genie API",
        "version": app.version,
        "health": "/health",
        "docs": "/docs",
    }


@app.get("/health", tags=["meta"])
def health():
    return {"status": "ok", "environment": config.ENVIRONMENT}


@app.get("/api/meta", tags=["meta"])
def meta():
    return {
        "cities": data.cities(),
        "cuisines": data.cuisines(),
        "allergens": data.all_allergens(),
        "diets": ["veg", "nonveg", "jain", "egg"],
        "veg_types": ["veg", "egg", "nonveg"],
        "restaurant_count": len(data.restaurants()),
        "dish_count": len(data.dishes()),
        "large_order_threshold": config.LARGE_ORDER_THRESHOLD,
    }


# --------------------------------------------------------------------------
# Restaurants
# --------------------------------------------------------------------------

@app.get("/api/restaurants", tags=["restaurants"])
def list_restaurants(
    q: Optional[str] = Query(None, description="Search name/cuisine/description text"),
    city: Optional[str] = None,
    cuisine: Optional[str] = None,
    open_only: bool = False,
    diet: Optional[str] = None,
    allergens: Optional[str] = Query(None, description="Comma-separated allergens to exclude"),
    spice_min: Optional[int] = None,
    spice_max: Optional[int] = None,
    max_price: Optional[int] = None,
    sort: str = Query("rating", pattern="^(rating|price|name)$"),
):
    allergen_list = [a.strip() for a in (allergens or "").split(",") if a.strip()]
    diet_n = rules.normalize_diet(diet)
    rests = data.restaurants()
    out = []
    for r in rests:
        if city and r["city"].lower() != city.lower():
            continue
        if cuisine and r["cuisine"].lower() != cuisine.lower():
            continue
        if open_only and not r["is_open"]:
            continue
        if q:
            hay = f"{r['name']} {r['cuisine']} {r['city']} {r.get('description','')}".lower()
            if q.lower() not in hay:
                continue
        # count dishes matching dietary filters (if any filter active)
        menu = data.dishes_by_restaurant().get(r["id"], [])
        matching = rules.filter_dishes(
            menu, diet=diet_n, allergens=allergen_list,
            spice_min=spice_min, spice_max=spice_max, max_price=max_price,
        ) if (diet_n or allergen_list or spice_min is not None or spice_max is not None or max_price is not None) else menu
        if (diet_n or allergen_list or spice_min is not None or spice_max is not None or max_price is not None) and not matching:
            continue
        pub = data.safe_restaurant_public(r)
        pub["dish_count"] = len(menu)
        pub["matching_dish_count"] = len(matching)
        out.append(pub)

    if sort == "rating":
        out.sort(key=lambda x: (-x["rating"], x["name"]))
    elif sort == "price":
        out.sort(key=lambda x: (x["price_band"], -x["rating"]))
    else:
        out.sort(key=lambda x: x["name"].lower())
    return out


@app.get("/api/restaurants/{restaurant_id}", tags=["restaurants"])
def get_restaurant(restaurant_id: str):
    r = data.restaurant_by_id().get(restaurant_id)
    if not r:
        raise HTTPException(404, "Restaurant not found")
    pub = data.safe_restaurant_public(r)
    pub["dish_count"] = len(data.dishes_by_restaurant().get(restaurant_id, []))
    return pub


@app.get("/api/restaurants/{restaurant_id}/menu", tags=["restaurants"])
def get_menu(
    restaurant_id: str,
    diet: Optional[str] = None,
    allergens: Optional[str] = Query(None, description="Comma-separated allergens to exclude"),
    spice_min: Optional[int] = None,
    spice_max: Optional[int] = None,
    max_price: Optional[int] = None,
    q: Optional[str] = None,
    jain_only: bool = False,
    veg_only: bool = False,
    dessert_only: bool = False,
):
    r = data.restaurant_by_id().get(restaurant_id)
    if not r:
        raise HTTPException(404, "Restaurant not found")
    allergen_list = [a.strip() for a in (allergens or "").split(",") if a.strip()]
    menu = data.dishes_by_restaurant().get(restaurant_id, [])
    filtered = rules.filter_dishes(
        menu, diet=rules.normalize_diet(diet), allergens=allergen_list,
        spice_min=spice_min, spice_max=spice_max, max_price=max_price,
        query=q, jain_only=jain_only or None, veg_only=veg_only or None,
        dessert_only=dessert_only or None,
    )
    filtered.sort(key=lambda d: (-d["rating"], d["price"]))
    return {
        "restaurant": data.safe_restaurant_public(r),
        "dishes": [_dish_out(d) for d in filtered],
        "total_dishes": len(menu),
        "matching_dishes": len(filtered),
    }


# --------------------------------------------------------------------------
# Dishes
# --------------------------------------------------------------------------

@app.get("/api/dishes", tags=["dishes"])
def search_dishes(
    q: Optional[str] = None,
    restaurant_id: Optional[str] = None,
    city: Optional[str] = None,
    cuisine: Optional[str] = None,
    diet: Optional[str] = None,
    veg_type: Optional[str] = Query(None, pattern="^(veg|egg|nonveg)$"),
    jain_only: bool = False,
    allergens: Optional[str] = Query(None, description="Comma-separated allergens to exclude"),
    spice_min: Optional[int] = None,
    spice_max: Optional[int] = None,
    max_price: Optional[int] = None,
    min_price: Optional[int] = None,
    dessert_only: bool = False,
    open_only: bool = True,
    limit: int = Query(50, ge=1, le=500),
):
    allergen_list = [a.strip() for a in (allergens or "").split(",") if a.strip()]
    diet_n = rules.normalize_diet(diet)
    rests = data.restaurants()
    if city:
        rests = [r for r in rests if r["city"].lower() == city.lower()]
    if cuisine:
        rests = [r for r in rests if r["cuisine"].lower() == cuisine.lower()]
    if open_only:
        rests = [r for r in rests if r["is_open"]]
    allowed = {r["id"] for r in rests}

    pool = [d for d in data.dishes() if d["restaurant_id"] in allowed]
    if restaurant_id:
        pool = [d for d in pool if d["restaurant_id"] == restaurant_id]

    vt = veg_type
    if diet_n == "veg":
        vt = "veg"  # egg is never vegetarian
    elif diet_n == "jain":
        pass  # handled by jain_only below

    filtered = rules.filter_dishes(
        pool, diet=diet_n, allergens=allergen_list,
        spice_min=spice_min, spice_max=spice_max,
        max_price=max_price, min_price=min_price,
        query=q, jain_only=(jain_only or diet_n == "jain") or None,
        veg_only=(vt == "veg") or None,
        dessert_only=dessert_only or None,
    )
    if vt == "egg":
        filtered = [d for d in filtered if d["veg_type"] == "egg"]
    elif vt == "nonveg":
        filtered = [d for d in filtered if d["veg_type"] == "nonveg"]

    filtered.sort(key=lambda d: (-d["rating"], d["price"]))
    return [_dish_out(d) for d in filtered[:limit]]


# --------------------------------------------------------------------------
# Cart
# --------------------------------------------------------------------------

def _cart_or_404(cart_id: str) -> dict:
    cart = store.get_cart(cart_id)
    if not cart:
        raise HTTPException(404, "Cart not found")
    return cart


@app.post("/api/cart", tags=["cart"])
def create_cart(
    restaurant_id: Optional[str] = None,
    diet: Optional[str] = None,
    allergens: Optional[str] = Query(None, description="Comma-separated allergens to enforce"),
):
    allergen_list = [a.strip() for a in (allergens or "").split(",") if a.strip()]
    return store.create_cart(restaurant_id, diet=rules.normalize_diet(diet), allergens=allergen_list)


@app.get("/api/cart/{cart_id}", tags=["cart"])
def get_cart(cart_id: str, lat: Optional[float] = None, lng: Optional[float] = None):
    _cart_or_404(cart_id)
    return store.cart_summary(cart_id, lat, lng)


@app.post("/api/cart/{cart_id}/items", tags=["cart"])
def add_item(cart_id: str, body: CartItemIn):
    _cart_or_404(cart_id)
    if body.dish_id not in data.dish_by_id():
        raise HTTPException(404, "Dish not found")
    try:
        return store.add_item(cart_id, body.dish_id, body.qty)
    except ValueError as e:
        raise HTTPException(400, str(e))
    except PermissionError as e:
        raise HTTPException(403, str(e))


@app.patch("/api/cart/{cart_id}/items/{dish_id}", tags=["cart"])
def update_item(cart_id: str, dish_id: str, body: CartItemPatch):
    _cart_or_404(cart_id)
    return store.update_item(cart_id, dish_id, body.qty)


@app.delete("/api/cart/{cart_id}/items/{dish_id}", tags=["cart"])
def remove_item(cart_id: str, dish_id: str):
    _cart_or_404(cart_id)
    return store.remove_item(cart_id, dish_id)


@app.delete("/api/cart/{cart_id}", tags=["cart"])
def delete_cart(cart_id: str):
    _cart_or_404(cart_id)
    store.delete_cart(cart_id)
    return {"deleted": True}


@app.get("/api/cart/{cart_id}/eta", tags=["cart"])
def cart_eta(cart_id: str, lat: Optional[float] = None, lng: Optional[float] = None):
    _cart_or_404(cart_id)
    summary = store.cart_summary(cart_id, lat, lng)
    return {"eta": summary["eta"], "restaurant_is_open": summary["restaurant_is_open"]}


# --------------------------------------------------------------------------
# Checkout / orders
# --------------------------------------------------------------------------

@app.post("/api/cart/{cart_id}/checkout", tags=["orders"])
def checkout(cart_id: str, body: CheckoutIn):
    _cart_or_404(cart_id)
    summary = store.cart_summary(cart_id, body.delivery_lat, body.delivery_lng)

    if not summary["items"]:
        raise HTTPException(400, "Cart is empty")
    if not summary["restaurant_is_open"]:
        raise HTTPException(409, "This restaurant is closed and cannot take orders")

    # Always require explicit confirmation before placing an order.
    if not body.confirm:
        return {
            "requires_confirmation": True,
            "summary": summary,
            "message": "Review your order and confirm to place it.",
        }

    # Orders above the threshold need a second, explicit confirmation.
    if summary["total"] > config.LARGE_ORDER_THRESHOLD and not body.confirm_large_order:
        return {
            "requires_large_order_confirmation": True,
            "summary": summary,
            "message": (f"Order total ₹{summary['total']} exceeds ₹"
                        f"{config.LARGE_ORDER_THRESHOLD}. Please confirm this "
                        "large order explicitly."),
        }

    try:
        order = store.place_order(
            cart_id, address=body.address,
            delivery_lat=body.delivery_lat, delivery_lng=body.delivery_lng,
        )
    except PermissionError as e:
        raise HTTPException(409, str(e))
    return {"order": order, "placed": True}


@app.get("/api/orders", tags=["orders"])
def orders():
    return store.list_orders()


@app.get("/api/orders/{order_id}", tags=["orders"])
def order_detail(order_id: str):
    o = store.get_order(order_id)
    if not o:
        raise HTTPException(404, "Order not found")
    return o


@app.post("/api/orders/{order_id}/status", tags=["orders"])
def update_order_status(order_id: str, status: str = Query(..., pattern="^(placed|preparing|out_for_delivery|delivered|cancelled)$")):
    for o in store.list_orders():
        if o["id"] == order_id:
            o["status"] = status
            store._save_orders()
            return o
    raise HTTPException(404, "Order not found")


# --------------------------------------------------------------------------
# Assistant
# --------------------------------------------------------------------------

@app.post("/api/assistant/chat", tags=["assistant"])
def chat(body: ChatIn):
    profile = body.profile.model_dump() if body.profile else None
    return assistant.process_message(
        body.message,
        profile=profile,
        session_id=body.session_id,
        delivery_lat=body.delivery_lat,
        delivery_lng=body.delivery_lng,
        confirm_order=body.confirm_order,
    )
