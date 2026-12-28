import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  ChevronDown,
  Flower2,
  Heart,
  LogIn,
  LogOut,
  MapPin,
  Menu,
  Package,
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
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [query, setQuery] = useState('');
  const navigate = useNavigate();
  const location = useLocation();
  const accountMenuRef = useRef(null);

  useEffect(() => {
    setAccountMenuOpen(false);
    setMobileMenuOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!accountMenuOpen) return undefined;

    const handleClickOutside = (event) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(event.target)) {
        setAccountMenuOpen(false);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setAccountMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [accountMenuOpen]);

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
    setAccountMenuOpen(false);
    setMobileMenuOpen(false);
    await logout();
    navigate('/');
  };

  const closeMenu = () => setMobileMenuOpen(false);
  const closeAccountMenu = () => setAccountMenuOpen(false);
  const displayName = user?.name ? user.name.trim() : isAdmin ? 'Admin' : 'Account';
  const firstName = displayName.split(/\s+/)[0];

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
          <NavLink to="/contact">Contact</NavLink>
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
            <div className="nav-account-dropdown nav-desktop-only" ref={accountMenuRef}>
              <button
                type="button"
                className="nav-login-btn nav-login-btn-active"
                onClick={() => setAccountMenuOpen((prev) => !prev)}
                aria-expanded={accountMenuOpen}
                aria-haspopup="menu"
              >
                {isAdmin ? <ShieldCheck size={15} /> : <User size={15} />}
                <span className="nav-account-name">{firstName}</span>
                <ChevronDown
                  size={14}
                  style={{
                    transform: accountMenuOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                    transition: 'transform 0.18s ease'
                  }}
                />
              </button>

              {accountMenuOpen && (
                <div className="nav-dropdown-menu" role="menu">
                  <div className="nav-dropdown-header">
                    <div className="nav-dropdown-name">{displayName}</div>
                    <div className="nav-dropdown-email">{user.email}</div>
                  </div>

                  {isAdmin ? (
                    <Link
                      to="/admin"
                      className="nav-dropdown-item"
                      role="menuitem"
                      onClick={closeAccountMenu}
                    >
                      <ShieldCheck size={16} />
                      <span>Admin Panel</span>
                    </Link>
                  ) : (
                    <>
                      <Link
                        to="/orders"
                        className="nav-dropdown-item"
                        role="menuitem"
                        onClick={closeAccountMenu}
                      >
                        <Package size={16} />
                        <span>My Orders</span>
                      </Link>
                      <Link
                        to="/profile"
                        className="nav-dropdown-item"
                        role="menuitem"
                        onClick={closeAccountMenu}
                      >
                        <MapPin size={16} />
                        <span>Edit Profile &amp; Address</span>
                      </Link>
                    </>
                  )}

                  <div className="nav-dropdown-divider" />

                  <button
                    type="button"
                    className="nav-dropdown-item nav-dropdown-logout"
                    role="menuitem"
                    onClick={handleLogout}
                  >
                    <LogOut size={16} />
                    <span>Logout</span>
                  </button>
                </div>
              )}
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
              <NavLink to="/contact" onClick={closeMenu}>
                Contact
              </NavLink>
            </nav>

            <div className="mobile-nav-account">
              {user ? (
                <>
                  <div className="nav-dropdown-header" style={{ padding: '4px 6px 8px' }}>
                    <div className="nav-dropdown-name">{displayName}</div>
                    <div className="nav-dropdown-email">{user.email}</div>
                  </div>
                  {isAdmin ? (
                    <Link to="/admin" className="btn btn-primary" onClick={closeMenu} style={{ width: '100%' }}>
                      <ShieldCheck size={16} /> Admin Panel
                    </Link>
                  ) : (
                    <div className="mobile-nav-links" style={{ paddingTop: 0 }}>
                      <Link to="/orders" onClick={closeMenu} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <Package size={16} /> My Orders
                      </Link>
                      <Link to="/profile" onClick={closeMenu} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <MapPin size={16} /> Edit Profile &amp; Address
                      </Link>
                    </div>
                  )}
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={handleLogout}
                    style={{ width: '100%', color: 'var(--pg-danger)', borderColor: '#d9b5b1' }}
                  >
                    <LogOut size={16} /> Logout
                  </button>
                </>
              ) : (
                <Link to="/login" className="btn btn-primary" onClick={closeMenu} style={{ width: '100%' }}>
                  <LogIn size={16} /> Login
                </Link>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
