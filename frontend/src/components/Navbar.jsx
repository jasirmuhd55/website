import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Flower2,
  Heart,
  LogIn,
  LogOut,
  Menu,
  Search,
  ShieldCheck,
  ShoppingBag,
  User,
  X
} from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';

export default function Navbar({ onSearchSubmit }) {
  const { itemCount, wishlist, setIsDrawerOpen } = useCart();
  const { user, isAdmin, logout } = useAuth();
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [query, setQuery] = useState('');
  const navigate = useNavigate();

  const submitSearchQuery = (e) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (onSearchSubmit) {
      onSearchSubmit(trimmed);
    } else {
      navigate(trimmed ? `/products?search=${encodeURIComponent(trimmed)}` : '/products');
    }
    setSearchOpen(false);
    setMobileMenuOpen(false);
  };

  const handleLogout = async () => {
    setMobileMenuOpen(false);
    await logout();
    navigate('/');
  };

  const closeMenu = () => setMobileMenuOpen(false);
  const firstName = user?.name ? user.name.trim().split(/\s+/)[0] : '';

  return (
    <header className="navbar">
      <div className="container navbar-inner">
        <Link to="/" className="brand-logo" onClick={closeMenu}>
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
          <NavLink to="/products">Products</NavLink>
          <a href="/#beauty-story">About</a>
          <a href="/#beauty-blog">Blog</a>
          <NavLink to="/checkout">Checkout</NavLink>
        </nav>

        <div className="nav-actions">
          {searchOpen ? (
            <form onSubmit={submitSearchQuery} className="nav-search-form">
              <input
                type="text"
                className="input-control nav-search-input"
                placeholder="Search serums, creams..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                autoFocus
              />
              <button
                type="button"
                className="icon-btn"
                onClick={() => setSearchOpen(false)}
                aria-label="Close search"
              >
                <X size={16} />
              </button>
            </form>
          ) : (
            <button
              type="button"
              className="icon-btn nav-desktop-search-btn"
              onClick={() => setSearchOpen(true)}
              aria-label="Search products"
            >
              <Search size={18} />
            </button>
          )}

          <Link
            to={wishlist.length > 0 ? '/products?wishlist=1' : '/products'}
            className="icon-btn nav-wishlist-link"
            title="Saved wishlist"
            aria-label="Wishlist"
          >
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
            <div className="nav-account-group nav-desktop-only">
              {isAdmin ? (
                <Link to="/admin" className="nav-login-btn nav-login-btn-active" title="Open Admin Panel">
                  <ShieldCheck size={15} />
                  <span>Admin Panel</span>
                </Link>
              ) : (
                <Link to="/orders" className="nav-login-btn nav-login-btn-active" title={`View orders for ${user.email}`}>
                  <User size={15} />
                  <span>{firstName || 'My Orders'}</span>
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
            <Link to="/login" className="nav-login-btn nav-desktop-only">
              <LogIn size={15} />
              <span>Login</span>
            </Link>
          )}

          <button
            type="button"
            className="icon-btn nav-mobile-toggle"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X size={19} /> : <Menu size={19} />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div className="mobile-nav-panel">
          <div className="container mobile-nav-inner">
            <form onSubmit={submitSearchQuery} className="mobile-nav-search">
              <Search size={16} color="var(--pg-muted)" />
              <input
                type="text"
                placeholder="Search serums, creams..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Search products"
              />
              <button type="submit" className="btn btn-primary btn-sm">
                Go
              </button>
            </form>

            <nav className="mobile-nav-links">
              <NavLink to="/" end onClick={closeMenu}>
                Home
              </NavLink>
              <NavLink to="/products" onClick={closeMenu}>
                Products
              </NavLink>
              <Link to={wishlist.length > 0 ? '/products?wishlist=1' : '/products'} onClick={closeMenu}>
                Wishlist{wishlist.length > 0 ? ` (${wishlist.length})` : ''}
              </Link>
              <a href="/#beauty-story" onClick={closeMenu}>
                About
              </a>
              <a href="/#beauty-blog" onClick={closeMenu}>
                Blog
              </a>
              <NavLink to="/checkout" onClick={closeMenu}>
                Checkout
              </NavLink>
            </nav>

            <div className="mobile-nav-footer">
              {user ? (
                <>
                  {isAdmin ? (
                    <Link to="/admin" className="btn btn-primary" onClick={closeMenu} style={{ flex: 1 }}>
                      <ShieldCheck size={16} /> Admin Panel
                    </Link>
                  ) : (
                    <Link to="/orders" className="btn btn-primary" onClick={closeMenu} style={{ flex: 1 }}>
                      <User size={16} /> {firstName || 'My Orders'}
                    </Link>
                  )}
                  <button type="button" className="btn btn-outline" onClick={handleLogout}>
                    <LogOut size={16} /> Sign Out
                  </button>
                </>
              ) : (
                <Link to="/login" className="btn btn-primary" onClick={closeMenu} style={{ width: '100%' }}>
                  <LogIn size={16} /> Login / Register
                </Link>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
