import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import RestaurantCard from '../components/RestaurantCard';

export default function Home() {
  const [top, setTop] = useState([]);
  const [meta, setMeta] = useState(null);
  const [err, setErr] = useState(null);

  useEffect(() => {
    api.restaurants({ open_only: true, sort: 'rating' }).then((r) => setTop(r.slice(0, 6))).catch(setErr);
    api.meta().then(setMeta).catch(() => {});
  }, []);

  return (
    <div className="page">
      <section className="hero">
        <h1>Craving something?<br />Your <span>genie</span> is here.</h1>
        <p>120 restaurants · 3,000 dishes · Jain, vegan-friendly, allergen-safe, and spicy — all in one place.</p>
        <div className="hero-actions">
          <Link to="/assistant" className="primary lg">✨ Ask the Genie</Link>
          <Link to="/restaurants" className="ghost lg">Browse restaurants</Link>
        </div>
        {meta && (
          <div className="hero-stats">
            <span>{meta.restaurant_count} restaurants</span>
            <span>{meta.dish_count} dishes</span>
            <span>{meta.cities.length} cities</span>
            <span>{meta.allergens.length} allergen filters</span>
          </div>
        )}
      </section>

      <section>
        <div className="section-head">
          <h2>Top rated near you</h2>
          <Link to="/restaurants" className="dim">View all →</Link>
        </div>
        {err && <p className="error">Couldn't load restaurants: {err.message}</p>}
        {!err && top.length === 0 && <p className="dim">Loading…</p>}
        <div className="grid">
          {top.map((r) => <RestaurantCard key={r.id} r={r} />)}
        </div>
      </section>

      <section className="how">
        <h2>How Twiggy Genie keeps you safe</h2>
        <div className="cards-3">
          <div className="info-card">🛡️ <strong>Allergen guard</strong><p>Every dish is filtered against your allergies — no exceptions.</p></div>
          <div className="info-card">🙏 <strong>Jain & diet modes</strong><p>Vegetarian, Jain and egg-free rules are enforced by the backend.</p></div>
          <div className="info-card">✅ <strong>Confirm before order</strong><p>Nothing is ordered without your explicit confirmation — big orders need two.</p></div>
        </div>
      </section>
    </div>
  );
}
