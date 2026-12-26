"""Pydantic request/response schemas."""
from typing import Optional

from pydantic import BaseModel, Field


class Profile(BaseModel):
    diet: Optional[str] = None          # veg | nonveg | jain | egg
    allergens: list[str] = Field(default_factory=list)
    city: Optional[str] = None
    budget: Optional[int] = None


class DishOut(BaseModel):
    id: str
    restaurant_id: str
    name: str
    veg_type: str
    jain_friendly: bool
    spice_level: int
    allergens: list[str]
    price: int
    prep_minutes: int
    rating: float
    restaurant_name: Optional[str] = None
    restaurant_city: Optional[str] = None


class RestaurantOut(BaseModel):
    id: str
    name: str
    city: str
    cuisine: str
    description: str
    lat: float
    lng: float
    rating: float
    open_hours: str
    is_open: bool
    price_band: int
    dish_count: Optional[int] = None
    matching_dish_count: Optional[int] = None


class CartItemIn(BaseModel):
    dish_id: str
    qty: int = Field(default=1, ge=1, le=50)


class CartItemPatch(BaseModel):
    qty: int = Field(ge=0, le=50)


class CheckoutIn(BaseModel):
    confirm: bool = False
    confirm_large_order: bool = False
    address: Optional[str] = None
    delivery_lat: Optional[float] = None
    delivery_lng: Optional[float] = None


class ChatIn(BaseModel):
    message: str
    session_id: Optional[str] = None
    profile: Optional[Profile] = None
    delivery_lat: Optional[float] = None
    delivery_lng: Optional[float] = None
    confirm_order: bool = False


class OrderItem(BaseModel):
    dish_id: str
    name: str
    qty: int
    unit_price: int
    line_total: int


class Order(BaseModel):
    id: str
    restaurant_id: str
    restaurant_name: str
    city: str
    items: list[OrderItem]
    total: int
    status: str = "placed"
    address: Optional[str] = None
    eta: Optional[dict] = None
    created_at: str
