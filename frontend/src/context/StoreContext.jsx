import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../api';

const StoreContext = createContext(null);

const load = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
};

export function StoreProvider({ children }) {
  const [cartId, setCartId] = useState(() => localStorage.getItem('tg_cart_id') || null);
  const [cart, setCart] = useState(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [profile, setProfileState] = useState(() => load('tg_profile', { diet: '', allergens: [], city: '' }));
  const [sessionId] = useState(() => {
    let s = localStorage.getItem('tg_session');
    if (!s) { s = 'sess_' + Math.random().toString(36).slice(2, 10); localStorage.setItem('tg_session', s); }
    return s;
  });

  const refreshCart = useCallback(async () => {
    if (!cartId) { setCart(null); return null; }
    try {
      const c = await api.cart(cartId);
      setCart(c);
      return c;
    } catch {
      localStorage.removeItem('tg_cart_id');
      setCartId(null); setCart(null);
      return null;
    }
  }, [cartId]);

  useEffect(() => { refreshCart(); }, [refreshCart]);

  const ensureCart = useCallback(async (restaurantId) => {
    if (cartId) {
      const c = await api.cart(cartId).catch(() => null);
      if (c) {
        if (c.restaurant_id && restaurantId && c.restaurant_id !== restaurantId) {
          // different restaurant -> start a fresh cart after confirming upstream
          throw new Error('CART_RESTAURANT_MISMATCH');
        }
        return cartId;
      }
    }
    const nc = await api.createCart(
      restaurantId,
      profile.diet || undefined,
      profile.allergens || [],
    );
    setCartId(nc.id);
    localStorage.setItem('tg_cart_id', nc.id);
    return nc.id;
  }, [cartId, profile]);

  const addToCart = useCallback(async (dish, qty = 1, restaurantId) => {
    let id;
    try {
      id = await ensureCart(restaurantId || dish.restaurant_id);
    } catch (e) {
      if (e.message === 'CART_RESTAURANT_MISMATCH') {
        await api.clearCart(cartId).catch(() => {});
        localStorage.removeItem('tg_cart_id');
        setCartId(null); setCart(null);
        id = await ensureCart(restaurantId || dish.restaurant_id);
      } else throw e;
    }
    await api.addItem(id, dish.id, qty);
    await refreshCart();
    setCartOpen(true);
  }, [cartId, ensureCart, refreshCart]);

  const setQty = useCallback(async (dishId, qty) => {
    if (!cartId) return;
    await api.updateItem(cartId, dishId, qty);
    await refreshCart();
  }, [cartId, refreshCart]);

  const removeItem = useCallback(async (dishId) => {
    if (!cartId) return;
    await api.removeItem(cartId, dishId);
    await refreshCart();
  }, [cartId, refreshCart]);

  const clearCart = useCallback(async () => {
    if (!cartId) return;
    await api.clearCart(cartId).catch(() => {});
    localStorage.removeItem('tg_cart_id');
    setCartId(null); setCart(null);
  }, [cartId]);

  const setProfile = useCallback((p) => {
    setProfileState((prev) => {
      const next = { ...prev, ...p };
      localStorage.setItem('tg_profile', JSON.stringify(next));
      return next;
    });
  }, []);

  const value = useMemo(() => ({
    cartId, cart, cartOpen, setCartOpen,
    addToCart, setQty, removeItem, clearCart, refreshCart,
    profile, setProfile, sessionId,
  }), [cartId, cart, cartOpen, addToCart, setQty, removeItem, clearCart, refreshCart, profile, setProfile, sessionId]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export const useStore = () => useContext(StoreContext);
