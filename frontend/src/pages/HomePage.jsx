import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  Droplets,
  Headphones,
  Heart,
  Leaf,
  Rabbit,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Truck
} from 'lucide-react';
import { api } from '../api/client';
import { useCart } from '../context/CartContext';
import ProductCard from '../components/ProductCard';

const BLOG_POSTS = [
  {
    id: 1,
    date: 'Nov 18',
    title: '5 Skincare Habits for Healthy & Glowing Skin',
    excerpt: 'Layer lightweight botanical serums before sealing with plant ceramides.',
    image: '/images/prod-radiant-serum.jpg',
    content:
      'Consistent morning and evening rituals matter far more than complicated routines. Start with a pH-balanced botanical cleanser, apply Vitamin C or rosehip serum onto damp skin, and lock in hydration with a ceramide moisturizer and broad-spectrum mineral SPF.'
  },
  {
    id: 2,
    date: 'Nov 16',
    title: 'Makeup Essentials for Every Occasion',
    excerpt: 'Build an effortless 5-minute everyday glow using clean mineral tints.',
    image: '/images/cat-makeup.jpg',
    content:
      'Clean beauty starts with breathable skin prep. Buff a drop of Radiant Glow Serum into cheekbones, sweep a multi-use botanical lip & cheek tint with soft vegan taklon brushes, and finish with a mist of rosewater.'
  },
  {
    id: 3,
    date: 'Nov 12',
    title: 'Easy Hair Care Tips for Strong & Shiny Hair',
    excerpt: 'Nourish your scalp weekly with cold-pressed rosemary and argan botanicals.',
    image: '/images/cat-haircare.jpg',
    content:
      'Healthy shine begins at the scalp. Massage rosemary and argan botanical elixir gently for 3 minutes before cleansing with lukewarm water to boost micro-circulation and prevent moisture loss.'
  }
];

export default function HomePage({ externalSearch }) {
  const location = useLocation();
  const { wishlist } = useCart();
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [latestProducts, setLatestProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selectedCategory, setSelectedCategory] = useState('all');
  const [wishlistOnly, setWishlistOnly] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState('featured');
  const [selectedBlog, setSelectedBlog] = useState(null);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const q = params.get('search');
    if (q !== null) setSearchTerm(q);
    const wl = params.get('wishlist');
    setWishlistOnly(wl === '1');
    if (wl === '1') {
      const el = document.getElementById('shop-catalog');
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    }
  }, [location.search]);

  useEffect(() => {
    if (externalSearch !== undefined) {
      setSearchTerm(externalSearch);
    }
  }, [externalSearch]);

  useEffect(() => {
    api
      .getCategories()
      .then((res) => setCategories(res.categories || []))
      .catch(() => {});

    api
      .getProducts({ sort: 'newest' })
      .then((res) => setLatestProducts((res.products || []).slice(0, 4)))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    setProducts([]);

    api
      .getProducts(
        {
          category: selectedCategory,
          search: searchTerm,
          sort: sortBy
        },
        { signal: controller.signal }
      )
      .then((res) => {
        if (controller.signal.aborted) return;
        setProducts(res.products || []);
        setError('');
      })
      .catch((err) => {
        if (err.name === 'AbortError' || controller.signal.aborted) return;
        setError(err.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => {
      controller.abort();
    };
  }, [selectedCategory, searchTerm, sortBy]);

  const displayedProducts = wishlistOnly
    ? products.filter((p) => wishlist.includes(p.id))
    : products;

  return (
    <main>
      {/* Full-Viewport Above-the-Fold Wrapper (Navbar + Hero + Trust Strip = 100svh on laptop) */}
      <div className="hero-viewport">
        {/* Hero Banner */}
        <section className="hero-section">
          <div className="container hero-grid">
            <div className="hero-content">
              <p className="hero-eyebrow">NATURAL BEAUTY</p>
              <h1 className="hero-title">
                Glow Naturally,
                <br />
                Live Beautifully
              </h1>
              <p className="hero-subtitle">
                Premium skincare &amp; botanical beauty products crafted for healthy, radiant, and confident skin—delivered straight to your doorstep.
              </p>

              <div className="hero-cta-row">
                <Link to="/products" className="btn btn-primary hero-shop-btn">
                  Shop the Collection <ArrowRight size={16} />
                </Link>
              </div>

              <div className="hero-mini-trust">
                <span className="hero-mini-item">
                  <Leaf size={15} strokeWidth={1.6} /> 100% Botanical
                </span>
                <span className="hero-mini-item">
                  <Droplets size={15} strokeWidth={1.6} /> Dermatologist Tested
                </span>
                <span className="hero-mini-item">
                  <Rabbit size={15} strokeWidth={1.6} /> Cruelty-Free
                </span>
              </div>
            </div>

            <div className="hero-collage">
              <span className="hero-arch-outline" aria-hidden="true" />
              <div className="hero-arch-secondary">
                <img src="/images/cat-skincare.jpg" alt="PureGlow Botanical Skincare Bottles" />
              </div>
              <div className="hero-arch-primary">
                <img src="/images/hero-beauty.jpg" alt="PureGlow Natural Beauty Skincare" />
              </div>
              <div className="hero-stamp-badge" aria-label="100% Natural, Organic Sourced">
                <svg viewBox="0 0 110 110" className="hero-stamp-svg" aria-hidden="true">
                  <defs>
                    <path
                      id="hero-stamp-top"
                      d="M 16,55 A 39,39 0 0,1 94,55"
                    />
                    <path
                      id="hero-stamp-bottom"
                      d="M 94,55 A 39,39 0 0,1 16,55"
                    />
                  </defs>
                  <circle cx="55" cy="55" r="52" fill="#efe7dc" stroke="#5d5c50" strokeWidth="1.2" />
                  <circle cx="55" cy="55" r="32" fill="none" stroke="rgba(93,92,80,0.2)" strokeWidth="0.8" />
                  <text fill="#2d3124" fontSize="9.6" fontWeight="600" letterSpacing="1.1">
                    <textPath href="#hero-stamp-top" startOffset="50%" textAnchor="middle">
                      100% Natural
                    </textPath>
                  </text>
                  <text fill="#2d3124" fontSize="8.8" fontWeight="600" letterSpacing="0.9">
                    <textPath href="#hero-stamp-bottom" startOffset="50%" textAnchor="middle">
                      Organic Sourced
                    </textPath>
                  </text>
                </svg>
                <Leaf size={20} strokeWidth={1.6} className="hero-stamp-leaf" />
              </div>
            </div>
          </div>
        </section>

        {/* Trust Strip */}
        <section id="trust-strip" className="trust-strip">
          <div className="container trust-grid">
            <div className="trust-item">
              <Truck size={26} className="trust-icon" strokeWidth={1.6} />
              <div>
                <p className="trust-title">Free Shipping</p>
                <p className="trust-desc">On Orders ₹50+</p>
              </div>
            </div>
            <div className="trust-item">
              <ShieldCheck size={26} className="trust-icon" strokeWidth={1.6} />
              <div>
                <p className="trust-title">Secure Payment</p>
                <p className="trust-desc">100% Protected Checkout</p>
              </div>
            </div>
            <div className="trust-item">
              <Headphones size={26} className="trust-icon" strokeWidth={1.6} />
              <div>
                <p className="trust-title">24/7 Support</p>
                <p className="trust-desc">Always Here For You</p>
              </div>
            </div>
            <div className="trust-item">
              <RefreshCw size={26} className="trust-icon" strokeWidth={1.6} />
              <div>
                <p className="trust-title">Easy Returns</p>
                <p className="trust-desc">Hassle Free Guarantee</p>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Shop by Category */}
      <section className="section-block">
        <div className="container">
          <div className="section-header">
            <div className="section-title-row">
              <h2 className="section-title">Shop by Category</h2>
            </div>
            <p className="section-subtitle">Find Your Perfect Beauty Essentials</p>
          </div>

          <div className="category-grid">
            {categories.map((cat) => (
              <Link
                key={cat.id}
                to={`/products?category=${encodeURIComponent(cat.slug)}`}
                className={`category-card ${selectedCategory === cat.slug ? 'active' : ''}`}
              >
                <div className="category-img-wrap">
                  <img src={cat.image_url} alt={cat.name} />
                </div>
                <div className="category-name">{cat.name}</div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Special Offer Banner */}
      <section className="container">
        <div className="offer-banner">
          <img src="/images/offer-banner.jpg" alt="Special Offer Up to 40% Off" className="offer-bg" />
          <div className="offer-overlay">
            <p className="offer-script">Special Offer</p>
            <h2 className="offer-title">
              Up to <span>40% OFF</span>
            </h2>
            <p className="offer-sub">
              Your Favorite Beauty Products · Handpicked Botanical Favorites
            </p>
            <Link to="/products" className="btn btn-cream">
              Shop Now <ArrowRight size={16} />
            </Link>
          </div>
          <div className="glow-circle-badge">
            <span>
              Glow
              <br />
              More ♡
            </span>
          </div>
        </div>
      </section>

      {/* Latest Products Showcase (when viewing All & no search filter) */}
      {selectedCategory === 'all' && !searchTerm && latestProducts.length > 0 && (
        <section className="section-block" style={{ paddingBottom: 16 }}>
          <div className="container">
            <div className="section-header">
              <div className="section-title-row">
                <h2 className="section-title">Latest Products</h2>
              </div>
              <p className="section-subtitle">Fresh Botanical Arrivals from PureGlow</p>
            </div>

            <div className="product-grid">
              {latestProducts.map((prod) => (
                <ProductCard key={`latest-${prod.id}`} product={prod} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Full Interactive Catalog */}
      <section id="shop-catalog" className="section-block">
        <div className="container">
          <div className="section-header">
            <div className="section-title-row">
              <h2 className="section-title">Explore PureGlow Collection</h2>
            </div>
            <p className="section-subtitle">
              Real-time stock &amp; pricing synced live from our MySQL catalog
            </p>
          </div>

          <div className="catalog-toolbar">
            <div className="filter-pills">
              <button
                className={`filter-pill ${selectedCategory === 'all' && !wishlistOnly ? 'active' : ''}`}
                onClick={() => {
                  setWishlistOnly(false);
                  setSelectedCategory('all');
                }}
              >
                All Products
              </button>
              {wishlist.length > 0 && (
                <button
                  className={`filter-pill ${wishlistOnly ? 'active' : ''}`}
                  onClick={() => {
                    setWishlistOnly((prev) => !prev);
                    setSelectedCategory('all');
                  }}
                >
                  Saved Wishlist ({wishlist.length})
                </button>
              )}
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  className={`filter-pill ${selectedCategory === cat.slug && !wishlistOnly ? 'active' : ''}`}
                  onClick={() => {
                    setWishlistOnly(false);
                    setSelectedCategory(cat.slug);
                  }}
                >
                  {cat.name}
                </button>
              ))}
            </div>

            <div className="catalog-controls">
              <input
                type="text"
                className="input-control"
                placeholder="Search products..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
              <select
                className="select-control"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
              >
                <option value="featured">Featured</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="rating">Top Rated</option>
              </select>
            </div>
          </div>

          {error && <div className="alert-box alert-error">{error}</div>}

          {loading ? (
            <div style={{ textAlign: 'center', padding: 48, color: 'var(--pg-muted)' }}>
              Loading botanical collection...
            </div>
          ) : displayedProducts.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 48, background: 'var(--pg-white)', borderRadius: 16, border: '1px solid var(--pg-border)' }}>
              <p style={{ margin: '0 0 12px', color: 'var(--pg-muted)' }}>
                {wishlistOnly
                  ? 'Your wishlist has no matching products right now.'
                  : 'No cosmetics matched your search or filter.'}
              </p>
              <button
                className="btn btn-outline btn-sm"
                onClick={() => {
                  setWishlistOnly(false);
                  setSelectedCategory('all');
                  setSearchTerm('');
                }}
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="product-grid">
              {displayedProducts.map((prod) => (
                <ProductCard key={prod.id} product={prod} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Our Beauty Story */}
      <section id="beauty-story" className="section-block story-section">
        <div className="container story-grid">
          <div className="story-photo">
            <img src="/images/story-spa.jpg" alt="PureGlow Botanical Spa Story" />
          </div>

          <div>
            <p className="script-accent" style={{ fontSize: 26, margin: '0 0 4px' }}>
              Our Beauty Story
            </p>
            <h2 className="font-serif" style={{ fontSize: 38, margin: '0 0 14px', lineHeight: 1.1 }}>
              Pure Care. Lasting Glow.
            </h2>
            <p style={{ color: 'var(--pg-muted)', margin: '0 0 22px', fontSize: 15 }}>
              At PureGlow, we believe true beauty comes from clean botanical care. Every serum, cream, and elixir is thoughtfully formulated without harsh parabens or sulfates to nourish your skin barrier and awaken your natural radiance.
            </p>
            <Link to="/products" className="btn btn-primary">
              Learn More &amp; Shop <ArrowRight size={16} />
            </Link>
          </div>

          <div className="story-pillars">
            <div className="pillar-card">
              <div className="pillar-icon">
                <Leaf size={20} />
              </div>
              <div>
                <strong style={{ display: 'block', fontSize: 14 }}>100% Natural Ingredients</strong>
                <span style={{ fontSize: 12.5, color: 'var(--pg-muted)' }}>Cold-pressed plant actives</span>
              </div>
            </div>
            <div className="pillar-card">
              <div className="pillar-icon">
                <Award size={20} />
              </div>
              <div>
                <strong style={{ display: 'block', fontSize: 14 }}>Trusted by 1M+ Customers</strong>
                <span style={{ fontSize: 12.5, color: 'var(--pg-muted)' }}>Dermatologist tested formulas</span>
              </div>
            </div>
            <div className="pillar-card">
              <div className="pillar-icon">
                <Heart size={20} />
              </div>
              <div>
                <strong style={{ display: 'block', fontSize: 14 }}>Beauty for a Better Tomorrow</strong>
                <span style={{ fontSize: 12.5, color: 'var(--pg-muted)' }}>Cruelty-free &amp; recyclable glass</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Beauty Tips & Blog */}
      <section id="beauty-blog" className="section-block">
        <div className="container">
          <div className="section-header">
            <div className="section-title-row">
              <h2 className="section-title">Beauty Tips &amp; Blog</h2>
            </div>
            <p className="section-subtitle">Tips, Trends and Self-Care Ideas</p>
          </div>

          <div className="blog-grid">
            {BLOG_POSTS.map((post) => (
              <article key={post.id} className="blog-card">
                <img src={post.image} alt={post.title} className="blog-thumb" />
                <div>
                  <span style={{ fontSize: 11.5, color: 'var(--pg-sage)', fontWeight: 700 }}>
                    {post.date}
                  </span>
                  <h3 className="font-serif" style={{ margin: '2px 0 4px', fontSize: 19, lineHeight: 1.2 }}>
                    {post.title}
                  </h3>
                  <p style={{ margin: '0 0 8px', fontSize: 12.5, color: 'var(--pg-muted)' }}>
                    {post.excerpt}
                  </p>
                  <button
                    onClick={() => setSelectedBlog(post)}
                    style={{
                      background: 'none',
                      border: 'none',
                      padding: 0,
                      color: 'var(--pg-olive-deep)',
                      fontWeight: 700,
                      fontSize: 12.5,
                      cursor: 'pointer'
                    }}
                  >
                    Read More →
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Blog Reader Modal */}
      {selectedBlog && (
        <div className="overlay-center" onClick={() => setSelectedBlog(null)}>
          <div className="modal-card" style={{ maxWidth: 560, padding: 28 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--pg-sage)', fontSize: 12.5, marginBottom: 8 }}>
              <Sparkles size={15} /> PureGlow Beauty Journal · {selectedBlog.date}
            </div>
            <h2 className="font-serif" style={{ margin: '0 0 14px', fontSize: 30 }}>
              {selectedBlog.title}
            </h2>
            <img
              src={selectedBlog.image}
              alt={selectedBlog.title}
              style={{ width: '100%', height: 220, objectFit: 'cover', borderRadius: 14, marginBottom: 16 }}
            />
            <p style={{ color: 'var(--pg-muted)', margin: '0 0 20px' }}>{selectedBlog.content}</p>
            <button className="btn btn-primary btn-sm" onClick={() => setSelectedBlog(null)}>
              Close Article
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
