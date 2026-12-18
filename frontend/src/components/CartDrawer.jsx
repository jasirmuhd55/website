import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2, Minus, Plus, ShoppingBag, Trash2, X, ArrowRight } from 'lucide-react';
import { useCart } from '../context/CartContext';

export default function CartDrawer() {
  const {
    items,
    isDrawerOpen,
    setIsDrawerOpen,
    updatingIds,
    cartNotice,
    syncCartWithServer,
    updateQuantity,
    removeItem,
    subtotal,
    shipping,
    total
  } = useCart();

  const navigate = useNavigate();

  useEffect(() => {
    if (isDrawerOpen && items.length > 0) {
      syncCartWithServer();
    }
  }, [isDrawerOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!isDrawerOpen) return null;

  const remainingForFreeShipping = Math.max(0, 50 - subtotal);

  const goToCheckout = () => {
    setIsDrawerOpen(false);
    navigate('/checkout');
  };

  return (
    <div className="overlay-backdrop" onClick={() => setIsDrawerOpen(false)}>
      <aside className="cart-drawer" onClick={(e) => e.stopPropagation()}>
        <div
          style={{
            padding: '18px 22px',
            borderBottom: '1px solid var(--pg-border)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            background: 'var(--pg-white)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <ShoppingBag size={20} color="var(--pg-olive-deep)" />
            <h3 className="font-serif" style={{ margin: 0, fontSize: 24 }}>
              Your Beauty Bag
            </h3>
          </div>
          <button className="icon-btn" onClick={() => setIsDrawerOpen(false)} aria-label="Close bag">
            <X size={18} />
          </button>
        </div>

        <div style={{ padding: '12px 22px', background: 'var(--pg-almond)', fontSize: 13 }}>
          {items.length === 0
            ? 'Add botanical favorites to unlock free shipping over ₹50.'
            : remainingForFreeShipping === 0
            ? 'You unlocked FREE Express Shipping on this order!'
            : `Add ₹${remainingForFreeShipping.toFixed(2)} more to enjoy FREE shipping.`}
        </div>

        {cartNotice && (
          <div
            style={{
              padding: '9px 22px',
              background: '#fff8eb',
              borderBottom: '1px solid #eed9b0',
              color: '#6b4e16',
              fontSize: 12.5,
              fontWeight: 600
            }}
          >
            {cartNotice}
          </div>
        )}

        <div style={{ flex: 1, overflowY: 'auto', padding: '18px 22px' }}>
          {items.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '48px 16px', color: 'var(--pg-muted)' }}>
              <ShoppingBag size={42} strokeWidth={1.3} style={{ margin: '0 auto 12px', opacity: 0.5 }} />
              <p style={{ margin: '0 0 16px' }}>Your shopping bag is currently empty.</p>
              <button className="btn btn-primary btn-sm" onClick={() => setIsDrawerOpen(false)}>
                Explore Collection
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {items.map((item) => {
                const isUpdating = updatingIds.includes(item.id);
                const atStockLimit = item.quantity >= item.stock_quantity;

                return (
                  <div
                    key={item.id}
                    style={{
                      display: 'flex',
                      gap: 12,
                      background: 'var(--pg-white)',
                      border: '1px solid var(--pg-border)',
                      borderRadius: 12,
                      padding: 10
                    }}
                  >
                    <img
                      src={item.image_url}
                      alt={item.name}
                      style={{ width: 72, height: 72, borderRadius: 10, objectFit: 'cover', flexShrink: 0 }}
                    />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                        <strong style={{ fontSize: 14 }}>{item.name}</strong>
                        <button
                          onClick={() => removeItem(item.id)}
                          disabled={isUpdating}
                          style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#8a8275' }}
                          aria-label={`Remove ${item.name}`}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--pg-muted)', marginBottom: 8 }}>
                        {item.size_label || 'Standard'} · ₹{Number(item.price).toFixed(2)}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <div
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            border: '1px solid var(--pg-border)',
                            borderRadius: 999,
                            background: 'var(--pg-ivory)',
                            opacity: isUpdating ? 0.7 : 1
                          }}
                        >
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.id, item.quantity - 1)}
                            disabled={isUpdating}
                            style={{ border: 'none', background: 'none', padding: '4px 10px', cursor: isUpdating ? 'wait' : 'pointer' }}
                            aria-label="Decrease quantity"
                          >
                            <Minus size={13} />
                          </button>
                          <span style={{ fontSize: 13, fontWeight: 600, minWidth: 24, textAlign: 'center', display: 'inline-flex', justifyContent: 'center' }}>
                            {isUpdating ? <Loader2 size={13} className="spin" /> : item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.id, item.quantity + 1)}
                            disabled={atStockLimit || isUpdating}
                            style={{
                              border: 'none',
                              background: 'none',
                              padding: '4px 10px',
                              cursor: atStockLimit || isUpdating ? 'not-allowed' : 'pointer',
                              opacity: atStockLimit ? 0.4 : 1
                            }}
                            aria-label="Increase quantity"
                          >
                            <Plus size={13} />
                          </button>
                        </div>
                        <strong style={{ fontSize: 14 }}>
                          ₹{(Number(item.price) * item.quantity).toFixed(2)}
                        </strong>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {items.length > 0 && (
          <div
            style={{
              padding: '18px 22px',
              borderTop: '1px solid var(--pg-border)',
              background: 'var(--pg-white)'
            }}
          >
            <div style={{ fontSize: 13.5, display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--pg-muted)' }}>Subtotal</span>
                <span>₹{subtotal.toFixed(2)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--pg-muted)' }}>Shipping</span>
                <span>{shipping === 0 ? 'Free' : `₹${shipping.toFixed(2)}`}</span>
              </div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontWeight: 700,
                  fontSize: 16,
                  paddingTop: 8,
                  borderTop: '1px solid var(--pg-border)'
                }}
              >
                <span>Total</span>
                <span>₹{total.toFixed(2)}</span>
              </div>
            </div>

            <button
              className="btn btn-primary"
              style={{ width: '100%' }}
              onClick={goToCheckout}
              disabled={updatingIds.length > 0}
            >
              Checkout &amp; Pay Online <ArrowRight size={16} />
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
