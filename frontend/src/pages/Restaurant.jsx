import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../api';
import { useStore } from '../context/StoreContext';
import DishCard from '../components/DishCard';
import { emojiFor } from '../components/RestaurantCard';

export default function Restaurant() {
  const { id } = useParams();
  const { profile } = useStore();
  const [data, setData] = useState(null);
  const [err, setErr] = useState(null);
  const [loading, setLoading] = useState(true);
  const [f, setF] = useState({
    q: '', diet: profile.diet || '', jain_only: false, veg_only: false,
    dessert_only: false, spice_min: '', spice_max: '', max_price: '',
    allergens: profile.allergens || [],
  });

  const load = useCallback(() => {
    setLoading(true);
    api.menu(id, {
      ...f,
      jain_only: f.jain_only || undefined,
      veg_only: f.veg_only || undefined,
      dessert_only: f.dessert_only || undefined,
      allergens: f.allergens.join(','),
    }).then(setData).catch(setErr).finally(() => setLoading(false));
  }, [id, f]);

  useEffect(() => { load(); }, [load]);

  if (err) return <div className="page"><p className="error">{err.message}</p></div>;
  if (!data) return <div className="page"><p className="dim">Loading menu…</p></div>;

  const r = data.restaurant;
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));

  return (
    <div className="page">
      <div className="rest-header">
        <div className="rest-emoji lg">{emojiFor(r.cuisine)}</div>
        <div>
          <h1>{r.name} <span className="rating">★ {r.rating.toFixed(1)}</span></h1>
          <p className="dim">{r.cuisine} · {r.city} · {r.open_hours}
            {r.is_open ? ' · Open' : ' · Closed'}</p>
          <p className="dim">{data.matching_dishes} of {data.total_dishes} dishes match your filters</p>
        </div>
      </div>
      {!r.is_open && (
        <div className="banner warn-banner">⚠️ This restaurant is currently closed and cannot take orders.</div>
      )}

      <div className="filter-bar wrap">
        <input placeholder="Search dishes…" value={f.q} onChange={(e) => set('q', e.target.value)} />
        <select value={f.diet} onChange={(e) => set('diet', e.target.value)}>
          <option value="">Any diet</option>
          <option value="veg">Vegetarian</option>
          <option value="jain">Jain</option>
          <option value="egg">Veg + egg</option>
          <option value="nonveg">Everything</option>
        </select>
        <label className="chk"><input type="checkbox" checked={f.jain_only} onChange={(e) => set('jain_only', e.target.checked)} /> Jain only</label>
        <label className="chk"><input type="checkbox" checked={f.veg_only} onChange={(e) => set('veg_only', e.target.checked)} /> Pure veg</label>
        <label className="chk"><input type="checkbox" checked={f.dessert_only} onChange={(e) => set('dessert_only', e.target.checked)} /> Desserts</label>
        <select value={f.spice_min} onChange={(e) => set('spice_min', e.target.value)}>
          <option value="">Any spice</option>
          {[1,2,3,4,5].map(n => <option key={n} value={n}>≥{n}</option>)}
        </select>
        <select value={f.max_price} onChange={(e) => set('max_price', e.target.value)}>
          <option value="">Any price</option>
          {[150,300,500].map(n => <option key={n} value={n}>≤₹{n}</option>)}
        </select>
      </div>

      {loading && <p className="dim">Loading…</p>}
      {!loading && data.dishes.length === 0 && (
        <div className="empty-state"><p>🍽️ No dishes match your filters.</p>
          <button className="ghost" onClick={() => setF({ q:'', diet:'', jain_only:false, veg_only:false, dessert_only:false, spice_min:'', spice_max:'', max_price:'', allergens:[] })}>Reset</button>
        </div>
      )}
      <div className="dish-list">
        {data.dishes.map((d) => <DishCard key={d.id} dish={d} restaurantOpen={r.is_open} />)}
      </div>
    </div>
  );
}
