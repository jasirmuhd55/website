import React from 'react';
import { Link } from 'react-router-dom';
import { Heart, Loader2, ShoppingBag, Star } from 'lucide-react';
import { useCart } from '../context/CartContext';

export default function ProductCard({ product }) {
  const { items, updatingIds, addItem, wishlist, toggleWishlist } = useCart();
  const isWishlisted = wishlist.includes(product.id);
  const stockCount = Number(product.stock_quantity) || 0;
  const outOfStock = stockCount <= 0;
  const lowStock = !outOfStock && stockCount <= 8;
  const inCartQty = items.find((i) => i.id === product.id)?.quantity || 0;
  const maxInCart = !outOfStock && inCartQty >= stockCount;
  const isUpdating = updatingIds.includes(product.id);

  return (
    <article className="product-card">
      <Link to={`/products/${product.id}`} className="product-img-box" style={{ display: 'block' }}>
        <img src={product.image_url} alt={product.name} loading="lazy" />
        {outOfStock ? (
          <span className="product-tag soldout">Out of Stock</span>
        ) : product.is_best_seller ? (
          <span className="product-tag">Best Seller</span>
        ) : null}
        <button
          type="button"
          className="wishlist-btn"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            toggleWishlist(product.id);
          }}
          aria-label="Toggle wishlist"
        >
          <Heart
            size={16}
            fill={isWishlisted ? '#b5453b' : 'none'}
            color={isWishlisted ? '#b5453b' : 'var(--pg-olive-deep)'}
          />
        </button>
      </Link>

      <div className="product-body">
        <div className="product-cat">{product.category_name}</div>
        <h3 className="product-title">
          <Link to={`/products/${product.id}`} style={{ color: 'inherit', textDecoration: 'none' }}>
            {product.name}
          </Link>
        </h3>
        <p className="product-short">{product.short_description}</p>

        <div className="product-price-row">
          <div className="price-group">
            <span className="price-now">₹{Number(product.price).toFixed(2)}</span>
            {product.compare_at_price && Number(product.compare_at_price) > Number(product.price) && (
              <span className="price-old">₹{Number(product.compare_at_price).toFixed(2)}</span>
            )}
          </div>
          <span className="rating-pill">
            <Star size={13} fill="#C89D54" color="#C89D54" />
            {Number(product.rating || 4.8).toFixed(1)}
          </span>
        </div>

        <div className={`stock-note ${outOfStock ? 'out' : lowStock ? 'low' : ''}`}>
          {outOfStock
            ? 'Currently out of stock'
            : lowStock
            ? `Only ${product.stock_quantity} left in stock`
            : `${product.stock_quantity} available · ${product.size_label || 'Standard'}`}
        </div>

        <button
          type="button"
          className="btn btn-primary btn-sm"
          disabled={outOfStock || maxInCart || isUpdating}
          onClick={() => addItem(product, 1)}
          style={{ width: '100%' }}
        >
          {isUpdating ? <Loader2 size={15} className="spin" /> : <ShoppingBag size={15} />}
          {outOfStock
            ? 'Sold Out'
            : isUpdating
            ? 'Checking Stock...'
            : maxInCart
            ? 'Max in Bag'
            : 'Add to Bag'}
        </button>
      </div>
    </article>
  );
}
