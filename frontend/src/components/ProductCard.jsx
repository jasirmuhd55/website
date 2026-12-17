import React from 'react';
import { Heart, ShoppingBag, Star } from 'lucide-react';
import { useCart } from '../context/CartContext';

export default function ProductCard({ product, onQuickView }) {
  const { addItem, wishlist, toggleWishlist } = useCart();
  const isWishlisted = wishlist.includes(product.id);
  const outOfStock = Number(product.stock_quantity) <= 0;
  const lowStock = !outOfStock && Number(product.stock_quantity) <= 8;

  return (
    <article className="product-card">
      <div className="product-img-box" onClick={() => onQuickView(product)}>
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
      </div>

      <div className="product-body">
        <div className="product-cat">{product.category_name}</div>
        <h3 className="product-title" onClick={() => onQuickView(product)}>
          {product.name}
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
          disabled={outOfStock}
          onClick={() => addItem(product, 1)}
          style={{ width: '100%' }}
        >
          <ShoppingBag size={15} />
          {outOfStock ? 'Sold Out' : 'Add to Bag'}
        </button>
      </div>
    </article>
  );
}
