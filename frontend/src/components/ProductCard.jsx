import React from 'react';
import { Link } from 'react-router-dom';
import { Heart, Loader2, Star } from 'lucide-react';
import { useCart } from '../context/CartContext';

function formatPrice(val) {
  const num = Number(val);
  if (!Number.isFinite(num)) return '0';
  return Number.isInteger(num) ? num.toFixed(0) : num.toFixed(2);
}

function renderStars(rating) {
  const filledCount = Math.round(Math.max(0, Math.min(5, rating)));
  return [1, 2, 3, 4, 5].map((i) => (
    <Star
      key={i}
      size={13}
      fill={i <= filledCount ? '#e0a943' : 'transparent'}
      color={i <= filledCount ? '#e0a943' : '#d6cabd'}
      strokeWidth={1.6}
    />
  ));
}

export default function ProductCard({ product, viewMode = 'grid' }) {
  const { items, updatingIds, addItem, wishlist, toggleWishlist } = useCart();
  const isWishlisted = wishlist.includes(product.id);
  const stockCount = Number(product.stock_quantity) || 0;
  const outOfStock = stockCount <= 0;
  const inCartQty = items.find((i) => i.id === product.id)?.quantity || 0;
  const maxInCart = !outOfStock && inCartQty >= stockCount;
  const isUpdating = updatingIds.includes(product.id);

  const hasRating = product.rating !== null && product.rating !== undefined && Number(product.rating) > 0;
  const ratingNum = hasRating ? Number(product.rating) : 0;
  const reviewCount = Number(product.review_count) || 0;
  const subtitle = product.short_description || product.size_label || product.category_name || '';

  return (
    <article className={`ed-card ${viewMode === 'list' ? 'ed-card-list' : ''}`}>
      <div className="ed-card-media">
        <Link to={`/products/${product.id}`} className="ed-card-img-link" aria-label={product.name}>
          <img src={product.image_url} alt={product.name} loading="lazy" />
        </Link>

        {outOfStock && <span className="ed-stock-badge">Out of Stock</span>}

        <button
          type="button"
          className={`ed-wish-btn ${isWishlisted ? 'active' : ''}`}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            toggleWishlist(product.id);
          }}
          aria-label={isWishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
        >
          <Heart
            size={15}
            fill={isWishlisted ? '#b5453b' : 'none'}
            color={isWishlisted ? '#b5453b' : '#333824'}
          />
        </button>

        {viewMode === 'grid' && (
          <div className="ed-card-actions">
            <button
              type="button"
              className="ed-pill-btn ed-pill-dark"
              disabled={outOfStock || maxInCart || isUpdating}
              onClick={() => addItem(product, 1)}
            >
              {isUpdating && <Loader2 size={13} className="spin" />}
              {outOfStock
                ? 'Sold Out'
                : isUpdating
                ? 'Checking...'
                : maxInCart
                ? 'Max in Bag'
                : 'Add to Bag'}
            </button>
          </div>
        )}
      </div>

      <div className="ed-card-info">
        {hasRating && (
          <div className="ed-card-rating">
            <span className="ed-stars">{renderStars(ratingNum)}</span>
            <strong className="ed-rating-num">{ratingNum.toFixed(1)}</strong>
            {reviewCount > 0 && <span className="ed-review-count">({reviewCount})</span>}
          </div>
        )}

        <div className="ed-card-title-row">
          <h3 className="ed-card-title">
            <Link to={`/products/${product.id}`}>{product.name}</Link>
          </h3>
          <div className="ed-card-price-wrap">
            <span className="ed-card-price">₹{formatPrice(product.price)}</span>
            {product.compare_at_price && Number(product.compare_at_price) > Number(product.price) && (
              <span className="ed-card-compare">₹{formatPrice(product.compare_at_price)}</span>
            )}
          </div>
        </div>

        {subtitle && <p className="ed-card-sub">{subtitle}</p>}

        {viewMode === 'list' && (
          <div className="ed-list-footer">
            <span className={`ed-list-stock ${outOfStock ? 'out' : ''}`}>
              {outOfStock ? 'Out of stock' : `${stockCount} in stock`}
            </span>
            <div className="ed-list-btns">
              <button
                type="button"
                className="ed-pill-btn ed-pill-dark"
                disabled={outOfStock || maxInCart || isUpdating}
                onClick={() => addItem(product, 1)}
              >
                {isUpdating && <Loader2 size={13} className="spin" />}
                {outOfStock
                  ? 'Sold Out'
                  : isUpdating
                  ? 'Checking...'
                  : maxInCart
                  ? 'Max in Bag'
                  : 'Add to Bag'}
              </button>
            </div>
          </div>
        )}
      </div>
    </article>
  );
}
