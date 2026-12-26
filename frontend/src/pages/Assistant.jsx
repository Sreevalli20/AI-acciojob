import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import { api } from '../api';
import { useStore } from '../context/StoreContext';
import DishCard from '../components/DishCard';

const SUGGESTIONS = [
  'Spicy vegetarian food under ₹300',
  'Jain lunch',
  'Desserts under ₹150',
  'Chicken biryani for two',
  'Dairy-free dinner under ₹350',
  'Chinese food, allergic to soy',
];

export default function Assistant() {
  const { profile, setProfile, sessionId, addToCart, refreshCart } = useStore();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const bottomRef = useRef(null);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages, busy]);

  const send = async (text) => {
    const msg = (text ?? input).trim();
    if (!msg || busy) return;
    setInput(''); setErr(null); setBusy(true);
    setMessages((m) => [...m, { role: 'user', text: msg }]);
    try {
      const res = await api.chat({
        message: msg,
        session_id: sessionId,
        profile: {
          diet: profile.diet || undefined,
          allergens: profile.allergens || [],
          city: profile.city || undefined,
        },
        confirm_order: false,
      });
      setMessages((m) => [...m, { role: 'genie', text: res.reply, data: res }]);
      await refreshCart();
    } catch (e) {
      setErr(e.message);
      setMessages((m) => [...m, { role: 'genie', text: `Sorry, something went wrong: ${e.message}`, data: null }]);
    } finally {
      setBusy(false);
    }
  };

  const confirmOrder = async (data) => {
    // Ask backend to place the staged session order via a confirmation message
    setBusy(true); setErr(null);
    try {
      const res = await api.chat({
        message: 'yes, confirm and place the order',
        session_id: sessionId,
        profile: { diet: profile.diet || undefined, allergens: profile.allergens || [], city: profile.city || undefined },
        confirm_order: true,
      });
      setMessages((m) => [...m, { role: 'genie', text: res.reply, data: res }]);
      await refreshCart();
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page chat-page">
      <div className="chat-layout">
        <aside className="chat-side">
          <h2>Your profile</h2>
          <label>City
            <select value={profile.city || ''} onChange={(e) => setProfile({ city: e.target.value })}>
              <option value="">Any</option>
              {['Bengaluru','Mumbai','Delhi','Hyderabad','Chennai','Pune'].map(c => <option key={c}>{c}</option>)}
            </select>
          </label>
          <label>Diet
            <select value={profile.diet || ''} onChange={(e) => setProfile({ diet: e.target.value })}>
              <option value="">No preference</option>
              <option value="veg">Vegetarian</option>
              <option value="jain">Jain</option>
              <option value="egg">Veg + egg</option>
              <option value="nonveg">Non-veg (all)</option>
            </select>
          </label>
          <label>Allergies
            <div className="allergen-pick">
              {['peanut','tree_nut','dairy','gluten','soy','egg','shellfish'].map((a) => (
                <button key={a} type="button"
                  className={`chip sm ${profile.allergens?.includes(a) ? 'on' : ''}`}
                  onClick={() => {
                    const cur = profile.allergens || [];
                    setProfile({ allergens: cur.includes(a) ? cur.filter(x => x !== a) : [...cur, a] });
                  }}>{a.replace('_',' ')}</button>
              ))}
            </div>
          </label>
          <p className="dim small">These rules are enforced by the backend — the AI can never bypass them.</p>
        </aside>

        <div className="chat-main">
          <div className="chat-messages">
            {messages.length === 0 && (
              <div className="chat-empty">
                <h2>Hi, I'm Twiggy Genie 🧞</h2>
                <p>Tell me what you're craving — I'll keep your diet and allergies safe.</p>
                <div className="suggestions">
                  {SUGGESTIONS.map((s) => (
                    <button key={s} className="chip" onClick={() => send(s)}>{s}</button>
                  ))}
                </div>
              </div>
            )}
            {messages.map((m, i) => (
              <div key={i} className={`msg ${m.role}`}>
                <div className={`bubble ${m.role === 'genie' ? 'md' : ''}`}>
                  {m.role === 'genie'
                    ? <ReactMarkdown>{m.text ?? ''}</ReactMarkdown>
                    : m.text}
                </div>
                {m.data && <ResultCard data={m.data} onConfirm={confirmOrder} onAdd={addToCart} busy={busy} />}
              </div>
            ))}
            {busy && <div className="msg genie"><div className="bubble typing">Genie is thinking…</div></div>}
            <div ref={bottomRef} />
          </div>
          {err && <p className="error">{err}</p>}
          <form className="chat-input" onSubmit={(e) => { e.preventDefault(); send(); }}>
            <input value={input} onChange={(e) => setInput(e.target.value)}
              placeholder="e.g. Jain lunch under ₹350, no gluten…" disabled={busy} />
            <button className="primary" disabled={busy || !input.trim()}>Send</button>
          </form>
        </div>
      </div>
    </div>
  );
}

function ResultCard({ data, onConfirm, onAdd, busy }) {
  const dishes = data.dishes || [];
  const rests = data.restaurants || [];
  if (!dishes.length && !rests.length) return null;
  return (
    <div className="result-card">
      {data.needs_clarification && <p className="warn">❓ Needs clarification</p>}
      {data.refused && <p className="warn">⚠️ I can't serve that exact dish safely — here are safe alternatives.</p>}
      {data.note && <p className="dim">{data.note}</p>}
      {data.eta_note && <p className="dim">{data.eta_note}</p>}
      {data.exceeds_budget && <p className="warn">This exceeds your stated budget.</p>}
      {data.requires_large_order_confirmation && (
        <p className="warn">🧾 This order is above ₹2000 — it needs an extra confirmation.</p>
      )}
      <div className="result-dishes">
        {dishes.slice(0, 4).map((d) => (
          <div key={d.id} className="result-dish">
            <div>
              <strong>{d.name}</strong> <span className="dim">₹{d.price}</span>
              <div className="dim small">
                {d.veg_type} · spice {d.spice_level}/5 · {d.prep_minutes} min
                {d.jain_friendly && ' · Jain'}
                {d.allergens?.length > 0 && ` · ⚠ ${d.allergens.join(', ')}`}
              </div>
            </div>
            <button className="add-btn sm" disabled={busy}
              onClick={() => onAdd({ ...d, restaurant_id: d.restaurant_id }, 1)}>+ Add</button>
          </div>
        ))}
      </div>
      {rests.length > 0 && (
        <p className="dim small">
          From: {rests.slice(0, 3).map((r) => (
            <Link key={r.id} to={`/restaurants/${r.id}`} className="rest-link">{r.name}</Link>
          )).reduce((acc, el, i) => i === 0 ? [el] : [...acc, ', ', el], [])}
        </p>
      )}
      {data.requires_confirmation_before_order && !data.placed && (
        <button className="primary" disabled={busy} onClick={() => onConfirm(data)}>
          {data.requires_large_order_confirmation ? 'Yes, confirm large order' : 'Yes, place order'}
        </button>
      )}
      {data.placed && data.order && (
        <p className="ok">✅ Order {data.order.id} placed — total ₹{data.order.total}. <Link to="/orders">Track it</Link></p>
      )}
    </div>
  );
}
