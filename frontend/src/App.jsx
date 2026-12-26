import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { StoreProvider } from './context/StoreContext';
import Navbar from './components/Navbar';
import CartDrawer from './components/CartDrawer';
import Home from './pages/Home';
import Browse from './pages/Browse';
import Restaurant from './pages/Restaurant';
import Checkout from './pages/Checkout';
import Orders from './pages/Orders';
import Assistant from './pages/Assistant';

export default function App() {
  return (
    <StoreProvider>
      <BrowserRouter>
        <Navbar />
        <main>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/restaurants" element={<Browse />} />
            <Route path="/restaurants/:id" element={<Restaurant />} />
            <Route path="/checkout" element={<Checkout />} />
            <Route path="/orders" element={<Orders />} />
            <Route path="/assistant" element={<Assistant />} />
            <Route path="*" element={<Home />} />
          </Routes>
        </main>
        <CartDrawer />
      </BrowserRouter>
    </StoreProvider>
  );
}
