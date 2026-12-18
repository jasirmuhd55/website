import React, { useEffect, useState } from 'react';
import { Loader2, Minus, Plus, ShoppingBag, Star, X, Leaf } from 'lucide-react';
import { useCart } from '../context/CartContext';

export default function ProductModal({ product, onClose }) {
  const { items, updatingIds, addItem } = useCart();
  const [qty, setQty] = useState(1);

  useEffect(() => {
    setQty(1);
  }, [product?.id]);

  if (!product) return null;

  const stockCount = Number(product.stock_quantity) || 0;
  const outOfStock = stockCount <= 0;
  const inCartQty = items.find((i) => i.id === product.id)?.quantity || 0;
  const remainingAvailable = Math.max(0, stockCount - inCartQty);
  const isUpdating = updatingIds.includes(product.id);
  const maxSelectable = Math.max(1, remainingAvailable);

  return (
    <div className="overlay-center" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))' }}>
          <div style={{ background: 'var(--pg-cream)', minHeight: 320 }}>
            <img
              src={product.image_url}
              alt={product.name}
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          </div>
          <div style={{ padding: 28, position: 'relative', display: 'flex', flexDirection: 'column', gap: 12 }}>
            <button
              onClick={onClose}
              className="icon-btn"
              style={{ position: 'absolute', top: 16, right: 16 }}
              aria-label="Close modal"
            >
              <X size={18} />
            </button>

            <span style={{ fontSize: 12, textTransform: 'uppercase', letterSpacing: '0.1em', color: 'var(--pg-sage)' }}>
              {product.category_name} · {product.size_label}
            </span>
            <h2 className="font-serif" style={{ margin: 0, fontSize: 32, lineHeight: 1.1 }}>
              {product.name}
            </h2>

            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <strong style={{ fontSize: 22 }}>₹{Number(product.price).toFixed(2)}</strong>
              {product.compare_at_price && Number(product.compare_at_price) > Number(product.price) && (
                <span style={{ textDecoration: 'line-through', color: 'var(--pg-muted)' }}>
                  ₹{Number(product.compare_at_price).toFixed(2)}
                </span>
              )}
              <span className="rating-pill" style={{ marginLeft: 'auto' }}>
                <Star size={14} fill="#C89D54" color="#C89D54" />
                {Number(product.rating || 4.8).toFixed(1)} ({product.review_count || 24} reviews)
              </span>
            </div>

            <p style={{ margin: 0, fontSize: 14, color: 'var(--pg-muted)' }}>
              {product.description || product.short_description}
            </p>

            {product.ingredients && (
              <div style={{ background: 'var(--pg-cream)', padding: 12, borderRadius: 10, fontSize: 12.5 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, marginBottom: 4 }}>
                  <Leaf size={14} color="var(--pg-olive-deep)" /> Key Botanical Ingredients
                </div>
                <span style={{ color: 'var(--pg-muted)' }}>{product.ingredients}</span>
              </div>
            )}

            <div style={{ fontSize: 13, fontWeight: 600, color: outOfStock ? 'var(--pg-danger)' : 'var(--pg-success)' }}>
              {outOfStock
                ? 'Out of stock'
                : remainingAvailable === 0
                ? `All ${stockCount} available unit(s) already in your bag`
                : `${product.stock_quantity} in stock — Ready to ship`}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 'auto', paddingTop: 8 }}>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  border: '1px solid var(--pg-border)',
                  borderRadius: 999,
                  background: 'var(--pg-white)'
                }}
              >
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  disabled={outOfStock || qty <= 1 || isUpdating}
                  style={{ border: 'none', background: 'none', padding: '10px 14px', cursor: qty <= 1 ? 'not-allowed' : 'pointer' }}
                >
                  <Minus size={14} />
                </button>
                <span style={{ minWidth: 24, textAlign: 'center', fontWeight: 600 }}>{qty}</span>
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.min(maxSelectable, q + 1))}
                  disabled={outOfStock || remainingAvailable === 0 || qty >= maxSelectable || isUpdating}
                  style={{
                    border: 'none',
                    background: 'none',
                    padding: '10px 14px',
                    cursor: outOfStock || qty >= maxSelectable ? 'not-allowed' : 'pointer',
                    opacity: outOfStock || qty >= maxSelectable ? 0.4 : 1
                  }}
                >
                  <Plus size={14} />
                </button>
              </div>

              <button
                type="button"
                className="btn btn-primary"
                style={{ flex: 1 }}
                disabled={outOfStock || remainingAvailable === 0 || isUpdating}
                onClick={async () => {
                  const ok = await addItem(product, qty);
                  if (ok) onClose();
                }}
              >
                {isUpdating ? <Loader2 size={16} className="spin" /> : <ShoppingBag size={16} />}
                {outOfStock
                  ? 'Out of Stock'
                  : remainingAvailable === 0
                  ? 'Max in Bag'
                  : isUpdating
                  ? 'Checking Stock...'
                  : 'Add to Bag'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
