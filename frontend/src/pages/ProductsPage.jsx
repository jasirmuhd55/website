import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  List,
  Loader2,
  Search,
  SlidersHorizontal,
  X
} from 'lucide-react';
import { api } from '../api/client';
import { useCart } from '../context/CartContext';
import ProductCard from '../components/ProductCard';

const PRODUCTS_PER_PAGE = 8;

function getPageNumbers(current, total) {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  if (start > 2) pages.push('...');
  for (let i = start; i <= end; i += 1) {
    pages.push(i);
  }
  if (end < total - 1) pages.push('...');
  pages.push(total);
  return pages;
}

export default function ProductsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const searchInputRef = useRef(null);
  const { wishlist } = useCart();

  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [serverPagination, setServerPagination] = useState({
    page: 1,
    limit: PRODUCTS_PER_PAGE,
    total: 0,
    totalPages: 1,
    hasPrev: false,
    hasNext: false
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [viewMode, setViewMode] = useState('grid');

  const selectedCategory = searchParams.get('category') || 'all';
  const minPriceParam = searchParams.get('minPrice') || '';
  const maxPriceParam = searchParams.get('maxPrice') || '';
  const searchParam = searchParams.get('search') || '';
  const sortBy = searchParams.get('sort') || 'featured';
  const wishlistOnly = searchParams.get('wishlist') === '1';
  const rawPage = parseInt(searchParams.get('page') || '1', 10);
  const currentPage = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;

  const [searchInput, setSearchInput] = useState(searchParam);
  const [minInput, setMinInput] = useState(minPriceParam);
  const [maxInput, setMaxInput] = useState(maxPriceParam);

  useEffect(() => {
    setSearchInput(searchParam);
  }, [searchParam]);

  // Focus the search input when navigated from the navbar search button
  useEffect(() => {
    if (location.state?.focusSearch && searchInputRef.current) {
      searchInputRef.current.focus();
      searchInputRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [location.state?.focusSearch]);

  useEffect(() => {
    setMinInput(minPriceParam);
    setMaxInput(maxPriceParam);
  }, [minPriceParam, maxPriceParam]);

  const updateFilters = (updates) => {
    const next = new URLSearchParams(searchParams);
    const isPageOnlyChange = Object.keys(updates).length === 1 && 'page' in updates;

    Object.entries(updates).forEach(([key, value]) => {
      if (
        value === undefined ||
        value === null ||
        value === '' ||
        (key === 'category' && value === 'all') ||
        (key === 'sort' && value === 'featured') ||
        (key === 'wishlist' && !value) ||
        (key === 'page' && Number(value) <= 1)
      ) {
        next.delete(key);
      } else {
        next.set(key, String(value));
      }
    });

    if (!isPageOnlyChange && !('page' in updates)) {
      next.delete('page');
    }

    setSearchParams(next, { replace: !isPageOnlyChange });
  };

  const goToPage = (nextPage) => {
    updateFilters({ page: nextPage });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      const trimmed = searchInput.trim();
      if (trimmed !== searchParam) {
        updateFilters({ search: trimmed });
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]); // eslint-disable-line react-hooks/exhaustive-deps

  // Load dynamic categories with real product_count from Prisma
  useEffect(() => {
    api
      .getCategories()
      .then((res) => setCategories(res.categories || []))
      .catch(() => {});
  }, []);

  // Load filtered & paginated products dynamically from Prisma
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');

    const params = {
      category: selectedCategory,
      search: searchParam,
      minPrice: minPriceParam,
      maxPrice: maxPriceParam,
      sort: sortBy
    };

    if (!wishlistOnly) {
      params.page = currentPage;
      params.limit = PRODUCTS_PER_PAGE;
    }

    api
      .getProducts(params, { signal: controller.signal })
      .then((res) => {
        if (controller.signal.aborted) return;
        const list = res.products || [];
        setProducts(list);
        if (res.pagination) {
          setServerPagination(res.pagination);
        } else {
          setServerPagination({
            page: 1,
            limit: PRODUCTS_PER_PAGE,
            total: list.length,
            totalPages: Math.max(1, Math.ceil(list.length / PRODUCTS_PER_PAGE)),
            hasPrev: false,
            hasNext: list.length > PRODUCTS_PER_PAGE
          });
        }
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
  }, [selectedCategory, searchParam, minPriceParam, maxPriceParam, sortBy, currentPage, wishlistOnly]);

  const { displayedProducts, pagination } = useMemo(() => {
    if (!wishlistOnly) {
      return {
        displayedProducts: products,
        pagination: serverPagination
      };
    }

    const filtered = products.filter((p) => wishlist.includes(p.id));
    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / PRODUCTS_PER_PAGE));
    const safePage = Math.min(currentPage, totalPages);
    const startIdx = (safePage - 1) * PRODUCTS_PER_PAGE;
    return {
      displayedProducts: filtered.slice(startIdx, startIdx + PRODUCTS_PER_PAGE),
      pagination: {
        page: safePage,
        limit: PRODUCTS_PER_PAGE,
        total,
        totalPages,
        hasPrev: safePage > 1,
        hasNext: safePage < totalPages
      }
    };
  }, [products, wishlistOnly, wishlist, serverPagination, currentPage]);

  const showingFrom = pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1;
  const showingTo = Math.min(pagination.total, showingFrom + displayedProducts.length - 1);

  const totalCatalogCount = useMemo(
    () => categories.reduce((sum, c) => sum + (Number(c.product_count) || 0), 0),
    [categories]
  );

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

    if (
      (minNum !== null && (Number.isNaN(minNum) || minNum < 0)) ||
      (maxNum !== null && (Number.isNaN(maxNum) || maxNum < 0))
    ) {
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

  const priceChipLabel = () => {
    if (minPriceParam && maxPriceParam) return `₹${minPriceParam} – ₹${maxPriceParam}`;
    if (minPriceParam) return `From ₹${minPriceParam}`;
    if (maxPriceParam) return `Up to ₹${maxPriceParam}`;
    return '';
  };

  return (
    <main className="ed-products-page">
      <div className="container">
        {/* Mobile Filter Toggle */}
        <div className="mobile-filter-bar">
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => setMobileFiltersOpen((prev) => !prev)}
          >
            <SlidersHorizontal size={15} />
            {mobileFiltersOpen ? 'Hide Filters' : 'Filter By'}
          </button>
          {hasActiveFilters && (
            <button type="button" className="filter-reset-link" onClick={handleClearAll}>
              Clear all
            </button>
          )}
        </div>

        <div className="ed-products-layout">
          {/* Left Minimalist Filter Sidebar */}
          <aside className={`ed-sidebar ${mobileFiltersOpen ? 'open' : ''}`}>
            <div className="ed-sidebar-head">
              <span className="ed-sidebar-heading">FILTER BY</span>
              {hasActiveFilters && (
                <button type="button" className="filter-reset-link" onClick={handleClearAll}>
                  Clear
                </button>
              )}
            </div>

            {/* Categories Checkbox List (Dynamic Counts from Prisma) */}
            <div className="ed-filter-section">
              <h2 className="ed-filter-title">Categories</h2>
              <div className="ed-checkbox-list">
                <button
                  type="button"
                  className={`ed-checkbox-row ${selectedCategory === 'all' && !wishlistOnly ? 'active' : ''}`}
                  onClick={() => updateFilters({ category: 'all', wishlist: false })}
                >
                  <span className="ed-checkbox-box">
                    {selectedCategory === 'all' && !wishlistOnly && <Check size={11} strokeWidth={3} />}
                  </span>
                  <span className="ed-checkbox-label">
                    All Products{totalCatalogCount > 0 ? ` (${totalCatalogCount})` : ''}
                  </span>
                </button>

                {categories.map((cat) => {
                  const isActive = selectedCategory === cat.slug && !wishlistOnly;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      className={`ed-checkbox-row ${isActive ? 'active' : ''}`}
                      onClick={() => updateFilters({ category: cat.slug, wishlist: false })}
                    >
                      <span className="ed-checkbox-box">
                        {isActive && <Check size={11} strokeWidth={3} />}
                      </span>
                      <span className="ed-checkbox-label">
                        {cat.name} ({Number(cat.product_count) || 0})
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Dynamic Price Filter */}
            <div className="ed-filter-section">
              <h2 className="ed-filter-title">Price (₹)</h2>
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
                <button type="submit" className="ed-apply-btn">
                  Apply Price
                </button>
              </form>
            </div>

            {/* Wishlist Filter (only when customer has saved items) */}
            {wishlist.length > 0 && (
              <div className="ed-filter-section" style={{ borderBottom: 'none' }}>
                <button
                  type="button"
                  className={`ed-checkbox-row ${wishlistOnly ? 'active' : ''}`}
                  onClick={() => updateFilters({ wishlist: wishlistOnly ? false : '1', category: 'all' })}
                >
                  <span className="ed-checkbox-box">
                    {wishlistOnly && <Check size={11} strokeWidth={3} />}
                  </span>
                  <span className="ed-checkbox-label">Saved Wishlist ({wishlist.length})</span>
                </button>
              </div>
            )}
          </aside>

          {/* Right Product Section */}
          <section className="ed-products-main">
            {/* Minimal Top Toolbar */}
            <div className="ed-toolbar">
              <div className="ed-toolbar-left">
                <span className="ed-count-text">
                  {loading
                    ? 'Loading products...'
                    : pagination.total === 0
                    ? 'Showing 0 products'
                    : pagination.totalPages > 1
                    ? `Showing ${showingFrom}–${showingTo} of ${pagination.total} products`
                    : `Showing ${pagination.total} product${pagination.total === 1 ? '' : 's'}`}
                </span>
                {activeCategoryObj && (
                  <span className="ed-toolbar-cat-crumb">
                    · <Link to="/products">All</Link> / {activeCategoryObj.name}
                  </span>
                )}
              </div>

              <div className="ed-toolbar-right">
                <div className="ed-search-inline">
                  <Search size={14} color="var(--pg-muted)" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    placeholder="Search..."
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
                      <X size={13} />
                    </button>
                  )}
                </div>

                <label className="ed-sort-wrap">
                  <span>Sort by:</span>
                  <select
                    value={sortBy}
                    onChange={(e) => updateFilters({ sort: e.target.value })}
                    aria-label="Sort products"
                  >
                    <option value="featured">Featured</option>
                    <option value="rating">Top Rated</option>
                    <option value="price_asc">Price: Low to High</option>
                    <option value="price_desc">Price: High to Low</option>
                    <option value="newest">Newest</option>
                  </select>
                </label>

                <div className="ed-view-toggle" role="group" aria-label="Product view mode">
                  <button
                    type="button"
                    className={`ed-view-btn ${viewMode === 'grid' ? 'active' : ''}`}
                    onClick={() => setViewMode('grid')}
                    aria-label="Grid view"
                  >
                    <LayoutGrid size={16} />
                  </button>
                  <button
                    type="button"
                    className={`ed-view-btn ${viewMode === 'list' ? 'active' : ''}`}
                    onClick={() => setViewMode('list')}
                    aria-label="List view"
                  >
                    <List size={16} />
                  </button>
                </div>
              </div>
            </div>

            {/* Active Filter Chips */}
            {hasActiveFilters && (
              <div className="active-filters-row" style={{ marginBottom: 20 }}>
                {selectedCategory !== 'all' && (
                  <button
                    type="button"
                    className="active-filter-chip"
                    onClick={() => updateFilters({ category: 'all' })}
                  >
                    {activeCategoryObj?.name || selectedCategory} <X size={13} />
                  </button>
                )}
                {(minPriceParam || maxPriceParam) && (
                  <button
                    type="button"
                    className="active-filter-chip"
                    onClick={() => updateFilters({ minPrice: '', maxPrice: '' })}
                  >
                    {priceChipLabel()} <X size={13} />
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
                    “{searchParam}” <X size={13} />
                  </button>
                )}
                {wishlistOnly && (
                  <button
                    type="button"
                    className="active-filter-chip"
                    onClick={() => updateFilters({ wishlist: false })}
                  >
                    Wishlist <X size={13} />
                  </button>
                )}
              </div>
            )}

            {error && <div className="alert-box alert-error">{error}</div>}

            {loading ? (
              <div style={{ textAlign: 'center', padding: 64 }}>
                <Loader2
                  size={24}
                  className="spin"
                  color="var(--pg-olive-deep)"
                  style={{ margin: '0 auto 10px' }}
                />
                <div style={{ color: 'var(--pg-muted)', fontSize: 14 }}>Loading products...</div>
              </div>
            ) : displayedProducts.length === 0 ? (
              <div style={{ textAlign: 'center', padding: 60, border: '1px dashed var(--pg-border)', borderRadius: 14 }}>
                <h2 className="font-serif" style={{ fontSize: 28, margin: '0 0 8px' }}>
                  No products found
                </h2>
                <p style={{ color: 'var(--pg-muted)', margin: '0 0 18px', fontSize: 14 }}>
                  Try adjusting your category, price range, or search filter.
                </p>
                {hasActiveFilters && (
                  <button type="button" className="ed-pill-btn ed-pill-dark" onClick={handleClearAll}>
                    Reset Filters
                  </button>
                )}
              </div>
            ) : (
              <>
                <div className={viewMode === 'list' ? 'ed-products-list' : 'ed-products-grid'}>
                  {displayedProducts.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      viewMode={viewMode}
                    />
                  ))}
                </div>

                {pagination.totalPages > 1 && (
                  <nav className="ed-pagination" aria-label="Product pagination">
                    <button
                      type="button"
                      className="ed-page-btn ed-page-nav"
                      disabled={!pagination.hasPrev}
                      onClick={() => goToPage(pagination.page - 1)}
                    >
                      <ChevronLeft size={16} />
                      <span>Previous</span>
                    </button>

                    <div className="ed-page-numbers">
                      {getPageNumbers(pagination.page, pagination.totalPages).map((entry, idx) =>
                        entry === '...' ? (
                          <span key={`ellipsis-${idx}`} className="ed-page-ellipsis">
                            …
                          </span>
                        ) : (
                          <button
                            key={entry}
                            type="button"
                            className={`ed-page-btn ${pagination.page === entry ? 'active' : ''}`}
                            aria-current={pagination.page === entry ? 'page' : undefined}
                            onClick={() => goToPage(entry)}
                          >
                            {entry}
                          </button>
                        )
                      )}
                    </div>

                    <button
                      type="button"
                      className="ed-page-btn ed-page-nav"
                      disabled={!pagination.hasNext}
                      onClick={() => goToPage(pagination.page + 1)}
                    >
                      <span>Next</span>
                      <ChevronRight size={16} />
                    </button>
                  </nav>
                )}
              </>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
