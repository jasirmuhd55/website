import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Heart,
  Leaf,
  Loader2,
  Minus,
  Plus,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Star,
  Truck
} from 'lucide-react';
import { api } from '../api/client';
import { useCart } from '../context/CartContext';
import ProductCard from '../components/ProductCard';

export default function ProductDetailPage() {
  const { id } = useParams();
  const { items, updatingIds, addItem, wishlist, toggleWishlist } = useCart();

  const [product, setProduct] = useState(null);
  const [related, setRelated] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [qty, setQty] = useState(1);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setProduct(null);
    setRelated([]);
    setQty(1);
    window.scrollTo({ top: 0, behavior: 'smooth' });

    api
      .getProduct(id)
      .then((res) => {
        if (!active) return;
        const found = res.product || null;
        setProduct(found);

        if (found?.category_slug) {
          api
            .getProducts({ category: found.category_slug, sort: 'featured' })
            .then((relRes) => {
              if (!active) return;
              const list = (relRes.products || [])
                .filter((p) => Number(p.id) !== Number(found.id))
                .slice(0, 4);
              setRelated(list);
            })
            .catch(() => {});
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || 'Product not found.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return (
      <main className="section-block">
        <div className="container">
          <div className="panel-card" style={{ textAlign: 'center', padding: 64 }}>
            <Loader2 size={28} className="spin" color="var(--pg-olive-deep)" style={{ margin: '0 auto 12px' }} />
            <div style={{ color: 'var(--pg-muted)' }}>Loading product details...</div>
          </div>
        </div>
      </main>
    );
  }

  if (error || !product) {
    return (
      <main className="section-block">
        <div className="container" style={{ maxWidth: 640, textAlign: 'center' }}>
          <div className="panel-card" style={{ padding: 48 }}>
            <h1 className="font-serif" style={{ fontSize: 34, margin: '0 0 10px' }}>
              Product Not Found
            </h1>
            <p style={{ color: 'var(--pg-muted)', margin: '0 0 22px' }}>
              {error || 'This product may have been removed or is currently unavailable.'}
            </p>
            <Link to="/products" className="btn btn-primary">
              <ArrowLeft size={16} /> Back to Products
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const stockCount = Number(product.stock_quantity) || 0;
  const outOfStock = stockCount <= 0;
  const lowStock = !outOfStock && stockCount <= 8;
  const inCartQty = items.find((i) => i.id === product.id)?.quantity || 0;
  const remainingAvailable = Math.max(0, stockCount - inCartQty);
  const maxSelectable = Math.max(1, remainingAvailable);
  const isUpdating = updatingIds.includes(product.id);
  const isWishlisted = wishlist.includes(product.id);

  const priceNum = Number(product.price) || 0;
  const compareNum = product.compare_at_price ? Number(product.compare_at_price) : 0;
  const hasDiscount = compareNum > priceNum;
  const discountPct = hasDiscount ? Math.round(((compareNum - priceNum) / compareNum) * 100) : 0;

  return (
    <main className="section-block" style={{ paddingTop: 30 }}>
      <div className="container">
        {/* Breadcrumb */}
        <nav className="detail-breadcrumb" aria-label="Breadcrumb">
          <Link to="/">Home</Link>
          <span>/</span>
          <Link to="/products">Products</Link>
          {product.category_slug && (
            <>
              <span>/</span>
              <Link to={`/products?category=${encodeURIComponent(product.category_slug)}`}>
                {product.category_name}
              </Link>
            </>
          )}
          <span>/</span>
          <span className="detail-breadcrumb-current">{product.name}</span>
        </nav>

        {/* Main Detail Card */}
        <section className="product-detail-card panel-card">
          <div className="product-detail-grid">
            {/* Image Column */}
            <div className="product-detail-media">
              <img src={product.image_url} alt={product.name} />
              {outOfStock ? (
                <span className="product-tag soldout">Out of Stock</span>
              ) : product.is_best_seller ? (
                <span className="product-tag">Best Seller</span>
              ) : hasDiscount ? (
                <span className="product-tag">Save {discountPct}%</span>
              ) : null}
            </div>

            {/* Info Column */}
            <div className="product-detail-info">
              <div className="detail-meta-top">
                <Link
                  to={
                    product.category_slug
                      ? `/products?category=${encodeURIComponent(product.category_slug)}`
                      : '/products'
                  }
                  className="detail-category-link"
                >
                  {product.category_name}
                </Link>
                {product.size_label && <span className="detail-meta-dot">·</span>}
                {product.size_label && <span>{product.size_label}</span>}
                {product.sku && <span className="detail-sku">SKU: {product.sku}</span>}
              </div>

              <h1 className="font-serif detail-title">{product.name}</h1>

              <div className="detail-rating-row">
                <span className="rating-pill">
                  <Star size={14} fill="#C89D54" color="#C89D54" />
                  {Number(product.rating || 4.8).toFixed(1)}
                </span>
                <span style={{ fontSize: 13.5, color: 'var(--pg-muted)' }}>
                  {product.review_count || 0} customer reviews
                </span>
              </div>

              <div className="detail-price-row">
                <strong className="detail-price">₹{priceNum.toFixed(2)}</strong>
                {hasDiscount && (
                  <>
                    <span className="detail-compare-price">₹{compareNum.toFixed(2)}</span>
                    <span className="detail-discount-badge">{discountPct}% OFF</span>
                  </>
                )}
              </div>

              {product.short_description && (
                <p className="detail-short-desc">{product.short_description}</p>
              )}

              {product.description && product.description !== product.short_description && (
                <div className="detail-description">
                  <h3>About this Product</h3>
                  <p>{product.description}</p>
                </div>
              )}

              {product.ingredients && (
                <div className="detail-ingredients-box">
                  <div className="detail-ingredients-title">
                    <Leaf size={15} color="var(--pg-olive-deep)" /> Key Botanical Ingredients
                  </div>
                  <p>{product.ingredients}</p>
                </div>
              )}

              <div
                className={`detail-stock-line ${
                  outOfStock ? 'out' : lowStock || remainingAvailable === 0 ? 'low' : 'ok'
                }`}
              >
                {outOfStock
                  ? 'Currently out of stock'
                  : remainingAvailable === 0
                  ? `All ${stockCount} available unit(s) are already in your bag`
                  : lowStock
                  ? `Only ${stockCount} left in stock — Order soon`
                  : `${stockCount} in stock — Ready to ship`}
              </div>

              {/* Quantity & CTA */}
              <div className="detail-actions-row">
                <div className="qty-stepper">
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    disabled={outOfStock || qty <= 1 || isUpdating}
                    aria-label="Decrease quantity"
                  >
                    <Minus size={15} />
                  </button>
                  <span className="qty-value">{qty}</span>
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.min(maxSelectable, q + 1))}
                    disabled={outOfStock || remainingAvailable === 0 || qty >= maxSelectable || isUpdating}
                    aria-label="Increase quantity"
                  >
                    <Plus size={15} />
                  </button>
                </div>

                <button
                  type="button"
                  className="btn btn-primary detail-add-btn"
                  disabled={outOfStock || remainingAvailable === 0 || isUpdating}
                  onClick={() => addItem(product, qty)}
                >
                  {isUpdating ? <Loader2 size={16} className="spin" /> : <ShoppingBag size={16} />}
                  {outOfStock
                    ? 'Out of Stock'
                    : remainingAvailable === 0
                    ? 'Max in Bag'
                    : isUpdating
                    ? 'Checking Stock...'
                    : `Add to Bag — ₹${(priceNum * qty).toFixed(2)}`}
                </button>

                <button
                  type="button"
                  className={`detail-wishlist-btn ${isWishlisted ? 'active' : ''}`}
                  onClick={() => toggleWishlist(product.id)}
                  aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
                  title={isWishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
                >
                  <Heart
                    size={18}
                    fill={isWishlisted ? '#b5453b' : 'none'}
                    color={isWishlisted ? '#b5453b' : 'var(--pg-olive-deep)'}
                  />
                </button>
              </div>

              {/* Trust Highlights */}
              <div className="detail-trust-grid">
                <div className="detail-trust-item">
                  <Truck size={16} color="var(--pg-olive-deep)" />
                  <span>Free shipping on ₹50+</span>
                </div>
                <div className="detail-trust-item">
                  <ShieldCheck size={16} color="var(--pg-olive-deep)" />
                  <span>Secure Razorpay checkout</span>
                </div>
                <div className="detail-trust-item">
                  <RefreshCw size={16} color="var(--pg-olive-deep)" />
                  <span>Easy 30-day returns</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Related Products */}
        {related.length > 0 && (
          <section style={{ marginTop: 48 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 20 }}>
              <h2 className="font-serif" style={{ fontSize: 30, margin: 0 }}>
                You May Also Like
              </h2>
              <Link
                to={
                  product.category_slug
                    ? `/products?category=${encodeURIComponent(product.category_slug)}`
                    : '/products'
                }
                style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--pg-olive-deep)', textDecoration: 'underline' }}
              >
                View all in {product.category_name}
              </Link>
            </div>

            <div className="product-grid">
              {related.map((relProduct) => (
                <ProductCard key={relProduct.id} product={relProduct} />
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
