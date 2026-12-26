import { useStore } from '../context/StoreContext';

function dishEmoji(name = '') {
  const n = name.toLowerCase();
  if (n.includes('dosa')) return '🥞';
  if (n.includes('biryani')) return '🍚';
  if (n.includes('fried rice') || n.includes('noodles') || n.includes('manchurian') || n.includes('hakka')) return '🍜';
  if (n.includes('chicken') || n.includes('mutton') || n.includes('fish') || n.includes('crab') || n.includes('prawn')) return '🍗';
  if (n.includes('paneer') || n.includes('dal') || n.includes('curry') || n.includes('rogan') || n.includes('kadai')) return '🍛';
  if (n.includes('dessert') || n.includes('jamun') || n.includes('rasmalai') || n.includes('brownie') || n.includes('custard') || n.includes('chikki') || n.includes('kheer')) return '🍮';
  if (n.includes('salad') || n.includes('quinoa') || n.includes('sprouts') || n.includes('khichdi')) return '🥗';
  if (n.includes('dosa') || n.includes('upma') || n.includes('idli') || n.includes('vada') || n.includes('poori') || n.includes('bhature') || n.includes('paratha')) return '🥞';
  if (n.includes('chaat') || n.includes('pani puri') || n.includes('bhel') || n.includes('dabeli')) return '🍢';
  return '🍽️';
}

const VEGETARIAN_DOT = { veg: '🟢', egg: '🟡', nonveg: '🔴' };

export default function DishCard({ dish, restaurantName, restaurantOpen }) {
  const { addToCart } = useStore();
  const disabled = restaurantOpen === false;
  return (
    <div className="dish-card">
      <div className="dish-emoji">{dishEmoji(dish.name)}</div>
      <div className="dish-info">
        <div className="dish-top">
          <h4>{dish.name} <span className={`veg-dot ${dish.veg_type}`}>{VEGETARIAN_DOT[dish.veg_type]}</span></h4>
          <span className="rating">★ {dish.rating.toFixed(1)}</span>
        </div>
        <p className="dish-meta">
          ₹{dish.price} · {dish.prep_minutes} min · spice {'🌶️'.repeat(Math.min(dish.spice_level, 5)) || '–'}
        </p>
        <p className="dish-meta dim">
          {dish.jain_friendly && <span className="tag jain">Jain</span>}
          {dish.allergens?.length > 0 && <span className="tag allergen">Contains: {dish.allergens.join(', ')}</span>}
        </p>
        {restaurantName && <p className="dish-meta dim">{restaurantName}</p>}
      </div>
      <button
        className="add-btn"
        disabled={disabled}
        onClick={() => addToCart(dish, 1)}
        title={disabled ? 'Restaurant is closed' : 'Add to cart'}
      >
        {disabled ? 'Closed' : '+ Add'}
      </button>
    </div>
  );
}
