import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useStore } from '../context/StoreContext';

export default function Navbar() {
  const { cart, setCartOpen, profile } = useStore();
  const nav = useNavigate();
  const count = cart?.item_count || 0;
  return (
    <header className="navbar">
      <Link to="/" className="logo">🍽️ Twiggy <span>Genie</span></Link>
      <nav>
        <NavLink to="/" end>Home</NavLink>
        <NavLink to="/restaurants">Restaurants</NavLink>
        <NavLink to="/assistant">AI Assistant</NavLink>
        <NavLink to="/orders">Orders</NavLink>
      </nav>
      <div className="nav-right">
        {profile?.city && <span className="city-chip">📍 {profile.city}</span>}
        <button className="cart-btn" onClick={() => setCartOpen(true)}>
          🛒 Cart{count > 0 && <b>{count}</b>}
        </button>
      </div>
    </header>
  );
}
