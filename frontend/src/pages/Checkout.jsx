import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useStore } from '../context/StoreContext';

export default function Checkout() {
  const { cart, cartId, refreshCart, setQty, clearCart } = useStore();
  const [address, setAddress] = useState('');
  const [lat, setLat] = useState('');
  const [lng, setLng] = useState('');
  const [step, setStep] = useState('review'); // review | large_confirm | done
  const [order, setOrder] = useState(null);
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(null);
  const nav = useNavigate();

  useEffect(() => { refreshCart(); }, [refreshCart]);

  const coords = () => ({
    address: address || undefined,
    delivery_lat: lat !== '' ? parseFloat(lat) : undefined,
    delivery_lng: lng !== '' ? parseFloat(lng) : undefined,
  });

  const place = async (confirm, confirmLarge = false) => {
    setBusy(true); setErr(null);
    try {
      const res = await api.checkout(cartId, { ...coords(), confirm, confirm_large_order: confirmLarge });
      if (res.requires_confirmation) {
        setPreview(res.summary); setStep('review'); return;
      }
      if (res.requires_large_order_confirmation) {
        setPreview(res.summary); setStep('large_confirm'); return;
      }
      setOrder(res.order); setStep('done');
      await clearCart();
    } catch (e) {
      setErr(e.message);
      if (e.message.toLowerCase().includes('closed')) await refreshCart();
    } finally {
      setBusy(false);
    }
  };

  if (!cart || !cart.items?.length) {
    return (
      <div className="page">
        <div className="empty-state">
          <p>🛒 Your cart is empty.</p>
          <Link to="/restaurants" className="primary">Browse restaurants</Link>
        </div>
      </div>
    );
  }

  if (step === 'done' && order) {
    return (
      <div className="page">
        <div className="success-card">
          <div className="success-emoji">🎉</div>
          <h1>Order confirmed!</h1>
          <p>Order <strong>{order.id}</strong> from <strong>{order.restaurant_name}</strong> is placed.</p>
          <p className="dim">Total ₹{order.total} · {order.items.reduce((a, i) => a + i.qty, 0)} items</p>
          {order.eta?.eta_available
            ? <p>Estimated delivery in ~{order.eta.total_minutes} min ({order.eta.distance_km} km).</p>
            : <p className="dim">Add your delivery location next time for an accurate ETA.</p>}
          <div className="hero-actions">
            <Link to="/orders" className="primary">Track order</Link>
            <Link to="/restaurants" className="ghost">Order more</Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="page checkout">
      <h1>Checkout</h1>
      {cart.restaurant && (
        <p className="dim">From <strong>{cart.restaurant.name}</strong> ({cart.restaurant.city}) · {cart.restaurant.open_hours}
          {!cart.restaurant_is_open && <span className="closed-badge"> Closed</span>}</p>
      )}
      {!cart.restaurant_is_open && (
        <div className="banner warn-banner">⚠️ This restaurant is closed — orders cannot be placed right now.</div>
      )}

      <div className="checkout-grid">
        <div className="cart-review">
          {cart.items.map((i) => (
            <div key={i.id} className="cart-line">
              <div>
                <strong>{i.name}</strong>
                <span className="dim"> ₹{i.price} each</span>
                <div className="dim small">{i.veg_type} · spice {i.spice_level}/5 {i.allergens?.length ? `· ⚠ ${i.allergens.join(', ')}` : ''}</div>
              </div>
              <div className="qty-ctrl">
                <button onClick={() => setQty(i.id, i.qty - 1)}>−</button>
                <span>{i.qty}</span>
                <button onClick={() => setQty(i.id, i.qty + 1)}>+</button>
              </div>
              <div className="line-total">₹{i.line_total}</div>
            </div>
          ))}
          <div className="total-row big"><span>Total</span><strong>₹{cart.total}</strong></div>
          {cart.exceeds_large_order_threshold && (
            <p className="warn">🧾 Total exceeds ₹2000 — you'll be asked to confirm once more.</p>
          )}
        </div>

        <div className="checkout-form">
          <h2>Delivery details</h2>
          <label>Delivery address
            <input value={address} onChange={(e) => setAddress(e.target.value)}
              placeholder="e.g. 221B Baker Street, Bengaluru" />
          </label>
          <div className="coord-row">
            <label>Latitude <input value={lat} onChange={(e) => setLat(e.target.value)} placeholder="e.g. 12.97" inputMode="decimal" /></label>
            <label>Longitude <input value={lng} onChange={(e) => setLng(e.target.value)} placeholder="e.g. 77.59" inputMode="decimal" /></label>
          </div>
          <p className="dim small">Coordinates are optional but needed for an accurate delivery ETA. We never invent ETAs.</p>

          {step === 'review' && (
            <button className="primary lg" disabled={busy || !cart.restaurant_is_open} onClick={() => place(true)}>
              {busy ? 'Processing…' : 'Place order'}
            </button>
          )}
          {step === 'large_confirm' && (
            <div className="large-confirm">
              <p className="warn">⚠️ This order totals <strong>₹{preview?.total}</strong>, above the ₹2000 limit.</p>
              <p>Please confirm this large order explicitly.</p>
              <div className="hero-actions">
                <button className="primary" disabled={busy} onClick={() => place(true, true)}>Yes, place large order</button>
                <button className="ghost" onClick={() => setStep('review')}>Go back</button>
              </div>
            </div>
          )}
          {err && <p className="error">{err}</p>}
        </div>
      </div>
    </div>
  );
}
