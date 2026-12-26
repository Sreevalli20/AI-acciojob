import { Link } from 'react-router-dom';

const BAND_LABEL = { 1: '₹', 2: '₹₹', 3: '₹₹₹', 4: '₹₹₹₹' };

export default function RestaurantCard({ r }) {
  return (
    <Link to={`/restaurants/${r.id}`} className={`rest-card ${!r.is_open ? 'closed' : ''}`}>
      <div className="rest-emoji">{emojiFor(r.cuisine)}</div>
      <div className="rest-info">
        <div className="rest-top">
          <h3>{r.name}</h3>
          <span className="rating">★ {r.rating.toFixed(1)}</span>
        </div>
        <p className="rest-meta">{r.cuisine} · {r.city} · {BAND_LABEL[r.price_band] || '₹'}</p>
        <p className="rest-meta dim">
          {r.dish_count ?? ''} dishes{r.matching_dish_count != null && r.matching_dish_count !== r.dish_count
            ? ` · ${r.matching_dish_count} match your prefs` : ''}
        </p>
        {!r.is_open && <span className="closed-badge">Closed</span>}
      </div>
    </Link>
  );
}

export function emojiFor(cuisine = '') {
  const c = cuisine.toLowerCase();
  if (c.includes('south')) return '🥞';
  if (c.includes('north')) return '🍛';
  if (c.includes('chinese')) return '🥡';
  if (c.includes('biryani')) return '🍚';
  if (c.includes('seafood')) return '🦐';
  if (c.includes('street')) return '🌮';
  if (c.includes('healthy')) return '🥗';
  if (c.includes('dessert')) return '🍮';
  return '🍽️';
}
