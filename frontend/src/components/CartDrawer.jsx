import { Link } from 'react-router-dom';
import { useStore } from '../context/StoreContext';

export default function CartDrawer() {
  const { cart, cartOpen, setCartOpen, setQty, removeItem, clearCart } = useStore();
  if (!cartOpen) return null;
  const items = cart?.items || [];
  return (
    <div className="drawer-backdrop" onClick={() => setCartOpen(false)}>
      <aside className="drawer" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-head">
          <h2>Your Cart</h2>
          <button className="icon-btn" onClick={() => setCartOpen(false)}>✕</button>
        </div>
        {cart?.restaurant && (
          <p className="drawer-restaurant">
            {cart.restaurant.name} · {cart.restaurant.city}
            {!cart.restaurant_is_open && <span className="closed-badge"> Closed</span>}
          </p>
        )}
        {items.length === 0 && <p className="empty">Your cart is empty. Add something delicious!</p>}
        <ul className="cart-items">
          {items.map((i) => (
            <li key={i.id}>
              <div>
                <strong>{i.name}</strong>
                <span className="dim"> ₹{i.price} each</span>
              </div>
              <div className="qty-ctrl">
                <button onClick={() => setQty(i.id, i.qty - 1)}>−</button>
                <span>{i.qty}</span>
                <button onClick={() => setQty(i.id, i.qty + 1)}>+</button>
                <button className="rm" onClick={() => removeItem(i.id)}>✕</button>
              </div>
              <div className="line-total">₹{i.line_total}</div>
            </li>
          ))}
        </ul>
        {items.length > 0 && (
          <div className="drawer-foot">
            <div className="total-row"><span>Total</span><strong>₹{cart.total}</strong></div>
            {cart.exceeds_large_order_threshold && (
              <p className="warn">Orders above ₹2000 need an extra confirmation at checkout.</p>
            )}
            {cart.eta && (
              <p className="dim">
                {cart.eta.eta_available
                  ? `ETA ~${cart.eta.total_minutes} min (${cart.eta.distance_km} km away)`
                  : `Prep time ~${cart.eta.prep_minutes} min — add your location at checkout for delivery ETA`}
              </p>
            )}
            <div className="drawer-actions">
              <button className="ghost" onClick={clearCart}>Clear</button>
              <Link to="/checkout" className="primary" onClick={() => setCartOpen(false)}>Checkout →</Link>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
