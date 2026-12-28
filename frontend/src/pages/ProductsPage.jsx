import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Heart, Loader2, Search, SlidersHorizontal, X } from 'lucide-react';
import { api } from '../api/client';
import { useCart } from '../context/CartContext';
import ProductCard from '../components/ProductCard';
import ProductModal from '../components/ProductModal';

const PRICE_PRESETS = [
  { id: 'all', label: 'All Prices', min: '', max: '' },
  { id: 'under-20', label: 'Under ₹20', min: '', max: '20' },
  { id: '20-35', label: '₹20 – ₹35', min: '20', max: '35' },
  { id: '35-50', label: '₹35 – ₹50', min: '35', max: '50' },
  { id: 'over-50', label: '₹50+', min: '50', max: '' }
];

export default function ProductsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { wishlist } = useCart();

  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const selectedCategory = searchParams.get('category') || 'all';
  const minPriceParam = searchParams.get('minPrice') || '';
  const maxPriceParam = searchParams.get('maxPrice') || '';
  const searchParam = searchParams.get('search') || '';
  const sortBy = searchParams.get('sort') || 'featured';
  const wishlistOnly = searchParams.get('wishlist') === '1';

  const [searchInput, setSearchInput] = useState(searchParam);
  const [minInput, setMinInput] = useState(minPriceParam);
  const [maxInput, setMaxInput] = useState(maxPriceParam);

  // Sync local inputs when URL params change externally (e.g. navbar search / reset)
  useEffect(() => {
    setSearchInput(searchParam);
  }, [searchParam]);

  useEffect(() => {
    setMinInput(minPriceParam);
    setMaxInput(maxPriceParam);
  }, [minPriceParam, maxPriceParam]);

  const updateFilters = (updates) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(updates).forEach(([key, value]) => {
      if (value === undefined || value === null || value === '' || (key === 'category' && value === 'all') || (key === 'sort' && value === 'featured') || (key === 'wishlist' && !value)) {
        next.delete(key);
      } else {
        next.set(key, String(value));
      }
    });
    setSearchParams(next, { replace: true });
  };

  // Debounce search text into URL query params
  useEffect(() => {
    const timer = setTimeout(() => {
      const trimmed = searchInput.trim();
      if (trimmed !== searchParam) {
        updateFilters({ search: trimmed });
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]); // eslint-disable-line react-hooks/exhaustive-deps

  // Load dynamic categories from database
  useEffect(() => {
    api
      .getCategories()
      .then((res) => setCategories(res.categories || []))
      .catch(() => {});
  }, []);

  // Load filtered products dynamically from backend (Prisma)
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');

    api
      .getProducts(
        {
          category: selectedCategory,
          search: searchParam,
          minPrice: minPriceParam,
          maxPrice: maxPriceParam,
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
        setError(err.message || 'Failed to load products.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [selectedCategory, searchParam, minPriceParam, maxPriceParam, sortBy]);

  const displayedProducts = useMemo(() => {
    if (!wishlistOnly) return products;
    return products.filter((p) => wishlist.includes(p.id));
  }, [products, wishlistOnly, wishlist]);

  const activeCategoryObj = useMemo(
    () => categories.find((c) => c.slug === selectedCategory) || null,
    [categories, selectedCategory]
  );

  const hasActiveFilters = Boolean(
    selectedCategory !== 'all' ||
      minPriceParam !== '' ||
      maxPriceParam !== '' ||
      searchParam !== '' ||
      wishlistOnly
  );

  const handleApplyPrice = (e) => {
    e.preventDefault();
    const minClean = minInput.trim();
    const maxClean = maxInput.trim();
    const minNum = minClean === '' ? null : Number(minClean);
    const maxNum = maxClean === '' ? null : Number(maxClean);

    if ((minNum !== null && (Number.isNaN(minNum) || minNum < 0)) || (maxNum !== null && (Number.isNaN(maxNum) || maxNum < 0))) {
      return;
    }
    if (minNum !== null && maxNum !== null && minNum > maxNum) {
      updateFilters({ minPrice: String(maxNum), maxPrice: String(minNum) });
      return;
    }
    updateFilters({ minPrice: minClean, maxPrice: maxClean });
  };

  const handleClearAll = () => {
    setSearchInput('');
    setMinInput('');
    setMaxInput('');
    setSearchParams({}, { replace: true });
  };

  const isPresetActive = (preset) =>
    minPriceParam === preset.min && maxPriceParam === preset.max;

  const priceChipLabel = () => {
    if (minPriceParam && maxPriceParam) return `₹${minPriceParam} – ₹${maxPriceParam}`;
    if (minPriceParam) return `From ₹${minPriceParam}`;
    if (maxPriceParam) return `Up to ₹${maxPriceParam}`;
    return '';
  };

  return (
    <main className="section-block" style={{ paddingTop: 34 }}>
      <div className="container">
        {/* Page Heading */}
        <div className="products-page-header">
          <div>
            <div style={{ fontSize: 13, color: 'var(--pg-sage)', marginBottom: 6 }}>
              <Link to="/">Home</Link> / <span>Products</span>
            </div>
            <h1 className="font-serif" style={{ fontSize: 40, margin: 0, lineHeight: 1.1 }}>
              {wishlistOnly
                ? 'Saved Wishlist'
                : activeCategoryObj
                ? activeCategoryObj.name
                : 'All Products'}
            </h1>
            <p style={{ color: 'var(--pg-muted)', margin: '6px 0 0', fontSize: 14.5 }}>
              {activeCategoryObj?.description ||
                'Explore our botanical skincare & beauty collection filtered by category and price.'}
            </p>
          </div>

          <div style={{ fontSize: 13.5, color: 'var(--pg-muted)', fontWeight: 600 }}>
            {loading
              ? 'Loading...'
              : `${displayedProducts.length} product${displayedProducts.length === 1 ? '' : 's'}`}
          </div>
        </div>

        {/* Mobile Filter Toggle */}
        <div className="mobile-filter-bar">
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => setMobileFiltersOpen((prev) => !prev)}
          >
            <SlidersHorizontal size={15} />
            {mobileFiltersOpen ? 'Hide Filters' : 'Filters (Category & Price)'}
          </button>
          {hasActiveFilters && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={handleClearAll}>
              Clear All
            </button>
          )}
        </div>

        <div className="products-layout">
          {/* Left Filter Sidebar */}
          <aside className={`filters-sidebar panel-card ${mobileFiltersOpen ? 'open' : ''}`}>
            <div className="filters-sidebar-head">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <SlidersHorizontal size={17} color="var(--pg-olive-deep)" />
                <h2 className="font-serif" style={{ margin: 0, fontSize: 22 }}>
                  Filters
                </h2>
              </div>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleClearAll}
                  className="filter-reset-link"
                >
                  Clear all
                </button>
              )}
            </div>

            {/* Category Filter */}
            <div className="filter-group">
              <h3 className="filter-group-title">Category</h3>
              <div className="filter-list">
                <button
                  type="button"
                  className={`filter-list-item ${selectedCategory === 'all' && !wishlistOnly ? 'active' : ''}`}
                  onClick={() => updateFilters({ category: 'all', wishlist: false })}
                >
                  <span>All Categories</span>
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    className={`filter-list-item ${selectedCategory === cat.slug && !wishlistOnly ? 'active' : ''}`}
                    onClick={() => updateFilters({ category: cat.slug, wishlist: false })}
                  >
                    <span>{cat.name}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Price Filter */}
            <div className="filter-group">
              <h3 className="filter-group-title">Price Range (₹)</h3>

              <div className="filter-pills" style={{ marginBottom: 12 }}>
                {PRICE_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    className={`filter-pill ${isPresetActive(preset) ? 'active' : ''}`}
                    style={{ padding: '6px 12px', fontSize: 12.5 }}
                    onClick={() => updateFilters({ minPrice: preset.min, maxPrice: preset.max })}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <form onSubmit={handleApplyPrice} className="price-range-form">
                <div className="price-inputs-row">
                  <div className="price-input-wrap">
                    <label htmlFor="filter-min-price">Min</label>
                    <input
                      id="filter-min-price"
                      type="number"
                      min="0"
                      step="1"
                      className="input-control"
                      placeholder="0"
                      value={minInput}
                      onChange={(e) => setMinInput(e.target.value)}
                    />
                  </div>
                  <span className="price-sep">–</span>
                  <div className="price-input-wrap">
                    <label htmlFor="filter-max-price">Max</label>
                    <input
                      id="filter-max-price"
                      type="number"
                      min="0"
                      step="1"
                      className="input-control"
                      placeholder="Any"
                      value={maxInput}
                      onChange={(e) => setMaxInput(e.target.value)}
                    />
                  </div>
                </div>
                <button type="submit" className="btn btn-primary btn-sm" style={{ width: '100%' }}>
                  Apply Price
                </button>
              </form>
            </div>

            {/* Wishlist Filter */}
            {wishlist.length > 0 && (
              <div className="filter-group" style={{ borderBottom: 'none', paddingBottom: 0 }}>
                <button
                  type="button"
                  className={`filter-list-item ${wishlistOnly ? 'active' : ''}`}
                  onClick={() => updateFilters({ wishlist: wishlistOnly ? false : '1', category: 'all' })}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <Heart size={14} /> Saved Wishlist ({wishlist.length})
                  </span>
                </button>
              </div>
            )}
          </aside>

          {/* Right Product Area */}
          <section className="products-main">
            {/* Search & Sort Toolbar */}
            <div className="products-toolbar">
              <div className="products-search-box">
                <Search size={16} color="var(--pg-muted)" />
                <input
                  type="text"
                  placeholder="Search products by name, SKU, or category..."
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  aria-label="Search products"
                />
                {searchInput && (
                  <button
                    type="button"
                    className="products-search-clear"
                    onClick={() => {
                      setSearchInput('');
                      updateFilters({ search: '' });
                    }}
                    aria-label="Clear search"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              <select
                className="select-control"
                value={sortBy}
                onChange={(e) => updateFilters({ sort: e.target.value })}
                aria-label="Sort products"
              >
                <option value="featured">Sort: Featured</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="rating">Top Rated</option>
                <option value="newest">Newest Arrivals</option>
              </select>
            </div>

            {/* Active Filter Chips */}
            {hasActiveFilters && (
              <div className="active-filters-row">
                {selectedCategory !== 'all' && (
                  <button
                    type="button"
                    className="active-filter-chip"
                    onClick={() => updateFilters({ category: 'all' })}
                  >
                    Category: {activeCategoryObj?.name || selectedCategory} <X size={13} />
                  </button>
                )}
                {(minPriceParam || maxPriceParam) && (
                  <button
                    type="button"
                    className="active-filter-chip"
                    onClick={() => updateFilters({ minPrice: '', maxPrice: '' })}
                  >
                    Price: {priceChipLabel()} <X size={13} />
                  </button>
                )}
                {searchParam && (
                  <button
                    type="button"
                    className="active-filter-chip"
                    onClick={() => {
                      setSearchInput('');
                      updateFilters({ search: '' });
                    }}
                  >
                    Search: “{searchParam}” <X size={13} />
                  </button>
                )}
                {wishlistOnly && (
                  <button
                    type="button"
                    className="active-filter-chip"
                    onClick={() => updateFilters({ wishlist: false })}
                  >
                    Wishlist Only <X size={13} />
                  </button>
                )}
              </div>
            )}

            {error && <div className="alert-box alert-error">{error}</div>}

            {loading ? (
              <div className="panel-card" style={{ textAlign: 'center', padding: 60 }}>
                <Loader2 size={26} className="spin" color="var(--pg-olive-deep)" style={{ margin: '0 auto 10px' }} />
                <div style={{ color: 'var(--pg-muted)' }}>Loading products...</div>
              </div>
            ) : displayedProducts.length === 0 ? (
              <div className="panel-card" style={{ textAlign: 'center', padding: 54 }}>
                <h2 className="font-serif" style={{ fontSize: 28, margin: '0 0 8px' }}>
                  No products found
                </h2>
                <p style={{ color: 'var(--pg-muted)', margin: '0 0 18px' }}>
                  Try adjusting your category, price range, or search query.
                </p>
                {hasActiveFilters && (
                  <button type="button" className="btn btn-primary btn-sm" onClick={handleClearAll}>
                    Reset All Filters
                  </button>
                )}
              </div>
            ) : (
              <div className="products-grid-3">
                {displayedProducts.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    onQuickView={setSelectedProduct}
                  />
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      {selectedProduct && (
        <ProductModal
          product={selectedProduct}
          onClose={() => setSelectedProduct(null)}
        />
      )}
    </main>
  );
}
