import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Heart, LogIn, LogOut, Search, ShoppingBag, ShieldCheck, Flower2, User, X } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';

export default function Navbar({ onSearchSubmit }) {
  const { itemCount, wishlist, setIsDrawerOpen } = useCart();
  const { user, isAdmin, logout } = useAuth();
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const navigate = useNavigate();

  const handleSearch = (e) => {
    e.preventDefault();
    if (onSearchSubmit) {
      onSearchSubmit(query);
    } else {
      navigate(`/?search=${encodeURIComponent(query)}#shop-catalog`);
    }
    setSearchOpen(false);
  };

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const firstName = user?.name ? user.name.trim().split(/\s+/)[0] : '';

  return (
    <>
      <div className="promo-bar">
        Free Shipping on Orders Above <strong>$50</strong> &nbsp;|&nbsp; Get <strong>15% Off</strong> — Use Code:{' '}
        <strong>GLOW15</strong>
      </div>
      <header className="navbar">
        <div className="container navbar-inner">
          <Link to="/" className="brand-logo">
            <span className="brand-mark">
              <Flower2 size={20} strokeWidth={1.8} />
            </span>
            <span className="brand-text-wrap">
              <span className="brand-name">PureGlow</span>
              <span className="brand-sub">Beauty &amp; Skincare</span>
            </span>
          </Link>

          <nav className="nav-links">
            <NavLink to="/" end>
              Home
            </NavLink>
            <a href="/#shop-catalog">Shop</a>
            <a href="/#beauty-story">About</a>
            <a href="/#beauty-blog">Blog</a>
            <NavLink to="/track-order">Track Order</NavLink>
            <NavLink to="/checkout">Checkout</NavLink>
          </nav>

          <div className="nav-actions">
            {searchOpen ? (
              <form onSubmit={handleSearch} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <input
                  type="text"
                  className="input-control"
                  placeholder="Search serums, creams..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  autoFocus
                  style={{ width: 190, padding: '7px 12px' }}
                />
                <button type="button" className="icon-btn" onClick={() => setSearchOpen(false)} aria-label="Close search">
                  <X size={16} />
                </button>
              </form>
            ) : (
              <button
                type="button"
                className="icon-btn"
                onClick={() => setSearchOpen(true)}
                aria-label="Search products"
              >
                <Search size={18} />
              </button>
            )}

            <Link to="/track-order" className="icon-btn" title="Saved wishlist & track order" aria-label="Wishlist">
              <Heart size={18} />
              {wishlist.length > 0 && <span className="badge-count">{wishlist.length}</span>}
            </Link>

            <button
              type="button"
              className="icon-btn"
              onClick={() => setIsDrawerOpen(true)}
              aria-label="Open shopping cart"
            >
              <ShoppingBag size={18} />
              {itemCount > 0 && <span className="badge-count">{itemCount}</span>}
            </button>

            {user ? (
              <div className="nav-account-group">
                {isAdmin ? (
                  <Link to="/admin" className="nav-login-btn nav-login-btn-active" title="Open Admin Panel">
                    <ShieldCheck size={15} />
                    <span>Admin Panel</span>
                  </Link>
                ) : (
                  <Link to="/track-order" className="nav-login-btn nav-login-btn-active" title={`Signed in as ${user.email}`}>
                    <User size={15} />
                    <span>{firstName || 'Account'}</span>
                  </Link>
                )}
                <button
                  type="button"
                  className="icon-btn"
                  onClick={handleLogout}
                  title="Sign Out"
                  aria-label="Sign Out"
                >
                  <LogOut size={16} />
                </button>
              </div>
            ) : (
              <Link to="/login" className="nav-login-btn">
                <LogIn size={15} />
                <span>Login</span>
              </Link>
            )}
          </div>
        </div>
      </header>
    </>
  );
}
