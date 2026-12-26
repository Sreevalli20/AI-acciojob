import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { useStore } from '../context/StoreContext';
import RestaurantCard from '../components/RestaurantCard';

export default function Browse() {
  const { profile, setProfile } = useStore();
  const [meta, setMeta] = useState(null);
  const [rests, setRests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState(null);
  const [filters, setFilters] = useState({
    q: '', city: profile.city || '', cuisine: '', diet: profile.diet || '',
    allergens: profile.allergens || [], spice_min: '', spice_max: '',
    max_price: '', open_only: true, sort: 'rating',
  });

  useEffect(() => { api.meta().then(setMeta).catch(() => {}); }, []);

  const load = useCallback(() => {
    setLoading(true); setErr(null);
    const params = { ...filters, allergens: filters.allergens.join(',') };
    Object.keys(params).forEach((k) => { if (params[k] === '') delete params[k]; });
    api.restaurants(params).then(setRests).catch(setErr).finally(() => setLoading(false));
  }, [filters]);

  useEffect(() => { load(); }, [load]);

  const set = (k, v) => setFilters((f) => ({ ...f, [k]: v }));
  const toggleAllergen = (a) =>
    set('allergens', filters.allergens.includes(a)
      ? filters.allergens.filter((x) => x !== a)
      : [...filters.allergens, a]);

  return (
    <div className="page">
      <h1>Restaurants</h1>
      <div className="filter-bar">
        <input placeholder="Search name, cuisine, city…" value={filters.q}
          onChange={(e) => set('q', e.target.value)} />
        <select value={filters.city} onChange={(e) => set('city', e.target.value)}>
          <option value="">All cities</option>
          {meta?.cities.map((c) => <option key={c}>{c}</option>)}
        </select>
        <select value={filters.cuisine} onChange={(e) => set('cuisine', e.target.value)}>
          <option value="">All cuisines</option>
          {meta?.cuisines.map((c) => <option key={c}>{c}</option>)}
        </select>
        <select value={filters.diet} onChange={(e) => { set('diet', e.target.value); setProfile({ diet: e.target.value }); }}>
          <option value="">Any diet</option>
          <option value="veg">Vegetarian</option>
          <option value="jain">Jain</option>
          <option value="egg">Veg + egg</option>
          <option value="nonveg">Non-veg (all)</option>
        </select>
        <select value={filters.sort} onChange={(e) => set('sort', e.target.value)}>
          <option value="rating">Top rated</option>
          <option value="price">Price band</option>
          <option value="name">Name</option>
        </select>
        <label className="chk"><input type="checkbox" checked={filters.open_only}
          onChange={(e) => set('open_only', e.target.checked)} /> Open now</label>
      </div>

      <div className="filter-bar wrap">
        <span className="dim">Avoid allergens:</span>
        {meta?.allergens.map((a) => (
          <button key={a}
            className={`chip ${filters.allergens.includes(a) ? 'on' : ''}`}
            onClick={() => { toggleAllergen(a); setProfile({ allergens: filters.allergens.includes(a) ? filters.allergens.filter(x=>x!==a) : [...filters.allergens, a] }); }}>
            {a}
          </button>
        ))}
        <select value={filters.spice_min} onChange={(e) => set('spice_min', e.target.value)} title="Min spice">
          <option value="">Any spice</option>
          {[1,2,3,4,5].map(n => <option key={n} value={n}>Spice ≥{n}</option>)}
        </select>
        <select value={filters.max_price} onChange={(e) => set('max_price', e.target.value)} title="Max dish price">
          <option value="">Any price</option>
          {[150,300,500].map(n => <option key={n} value={n}>Under ₹{n}</option>)}
        </select>
      </div>

      {loading && <p className="dim">Loading restaurants…</p>}
      {err && <p className="error">{err.message}</p>}
      {!loading && !err && rests.length === 0 && (
        <div className="empty-state"><p>🍽️ No restaurants match those filters.</p>
          <button className="ghost" onClick={() => setFilters({ q:'', city:'', cuisine:'', diet:'', allergens:[], spice_min:'', spice_max:'', max_price:'', open_only:true, sort:'rating' })}>Reset filters</button>
        </div>
      )}
      <div className="grid">
        {rests.map((r) => <RestaurantCard key={r.id} r={r} />)}
      </div>
      {!loading && <p className="dim">{rests.length} restaurants</p>}
    </div>
  );
}
