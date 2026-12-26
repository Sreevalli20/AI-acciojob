const BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

async function req(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  if (!res.ok) {
    let detail = res.statusText;
    try { detail = (await res.json()).detail || detail; } catch { /* ignore */ }
    throw new Error(detail);
  }
  return res.json();
}

const get = (p) => req(p);
const post = (p, body) => req(p, { method: 'POST', body: JSON.stringify(body ?? {}) });
const patch = (p, body) => req(p, { method: 'PATCH', body: JSON.stringify(body) });
const del = (p) => req(p, { method: 'DELETE' });

export const api = {
  meta: () => get('/api/meta'),
  restaurants: (params = {}) => {
    const qs = new URLSearchParams(
      Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ''))
    ).toString();
    return get(`/api/restaurants${qs ? '?' + qs : ''}`);
  },
  restaurant: (id) => get(`/api/restaurants/${id}`),
  menu: (id, params = {}) => {
    const qs = new URLSearchParams(
      Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ''))
    ).toString();
    return get(`/api/restaurants/${id}/menu${qs ? '?' + qs : ''}`);
  },
  dishes: (params = {}) => {
    const qs = new URLSearchParams(
      Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ''))
    ).toString();
    return get(`/api/dishes${qs ? '?' + qs : ''}`);
  },
  createCart: (restaurantId, diet, allergens) => {
    const qs = new URLSearchParams();
    if (restaurantId) qs.set('restaurant_id', restaurantId);
    if (diet) qs.set('diet', diet);
    if (allergens?.length) qs.set('allergens', allergens.join(','));
    const s = qs.toString();
    return post(`/api/cart${s ? '?' + s : ''}`);
  },
  cart: (id, lat, lng) => get(`/api/cart/${id}${lat != null ? `?lat=${lat}&lng=${lng}` : ''}`),
  addItem: (cartId, dishId, qty = 1) => post(`/api/cart/${cartId}/items`, { dish_id: dishId, qty }),
  updateItem: (cartId, dishId, qty) => patch(`/api/cart/${cartId}/items/${dishId}`, { qty }),
  removeItem: (cartId, dishId) => del(`/api/cart/${cartId}/items/${dishId}`),
  clearCart: (cartId) => del(`/api/cart/${cartId}`),
  checkout: (cartId, body) => post(`/api/cart/${cartId}/checkout`, body),
  orders: () => get('/api/orders'),
  order: (id) => get(`/api/orders/${id}`),
  updateOrderStatus: (id, status) => post(`/api/orders/${id}/status?status=${status}`),
  chat: (body) => post('/api/assistant/chat', body),
};
