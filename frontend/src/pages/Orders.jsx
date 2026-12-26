import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useStore } from '../context/StoreContext';

const STATUSES = ['placed', 'preparing', 'out_for_delivery', 'delivered', 'cancelled'];
const NEXT = { placed: 'preparing', preparing: 'out_for_delivery', out_for_delivery: 'delivered' };

export default function Orders() {
  const [orders, setOrders] = useState([]);
  const [err, setErr] = useState(null);
  const [loading, setLoading] = useState(true);
  const { clearCart } = useStore();
  const nav = useNavigate();

  const load = () => api.orders().then(setOrders).catch(setErr).finally(() => setLoading(false));
  useEffect(() => { load(); }, []);

  const advance = async (o) => {
    const s = NEXT[o.status];
    if (!s) return;
    await api.updateOrderStatus(o.id, s);
    load();
  };

  if (loading) return <div className="page"><p className="dim">Loading orders…</p></div>;
  if (err) return <div className="page"><p className="error">{err.message}</p></div>;

  return (
    <div className="page">
      <h1>Order History & Tracking</h1>
      {orders.length === 0 && (
        <div className="empty-state">
          <p>🍽️ No orders yet.</p>
          <Link to="/assistant" className="primary">Ask the Genie for food</Link>
        </div>
      )}
      {orders.map((o) => (
        <div key={o.id} className="order-card">
          <div className="order-head">
            <div>
              <strong>{o.restaurant_name}</strong>
              <span className="dim"> · {o.city} · {o.id}</span>
            </div>
            <span className={`status ${o.status}`}>{o.status.replace(/_/g, ' ')}</span>
          </div>
          <ul className="order-items">
            {o.items.map((i) => (
              <li key={i.dish_id}>{i.qty}× {i.name} <span className="dim">₹{i.line_total}</span></li>
            ))}
          </ul>
          <div className="order-foot">
            <span>Total <strong>₹{o.total}</strong></span>
            <span className="dim">{o.created_at}</span>
            {o.address && <span className="dim">📍 {o.address}</span>}
            {o.eta?.eta_available && <span className="dim">ETA ~{o.eta.total_minutes} min</span>}
            {NEXT[o.status] && (
              <button className="ghost sm" onClick={() => advance(o)}>Mark {NEXT[o.status].replace(/_/g,' ')}</button>
            )}
          </div>
          {/* status timeline */}
          <div className="timeline">
            {['placed','preparing','out_for_delivery','delivered'].map((s, idx) => (
              <span key={s} className={`tl-step ${STATUSES.indexOf(o.status) >= idx && o.status !== 'cancelled' ? 'done' : ''}`}>
                {s.replace(/_/g,' ')}
              </span>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
