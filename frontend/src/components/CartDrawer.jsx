import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Minus, Plus, ShoppingBag, Tag, Trash2, X, ArrowRight } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { api } from '../api/client';

export default function CartDrawer() {
  const {
    items,
    isDrawerOpen,
    setIsDrawerOpen,
    updateQuantity,
    removeItem,
    subtotal,
    discount,
    shipping,
    total,
    promo,
    setPromo
  } = useCart();

  const [promoInput, setPromoInput] = useState(promo?.code || '');
  const [promoError, setPromoError] = useState('');
  const [applying, setApplying] = useState(false);
  const navigate = useNavigate();

  if (!isDrawerOpen) return null;

  const remainingForFreeShipping = Math.max(0, 50 - Math.max(0, subtotal - discount));

  const handleApplyPromo = async (e) => {
    e.preventDefault();
    if (!promoInput.trim()) return;
    setApplying(true);
    setPromoError('');
    try {
      const res = await api.validatePromo(promoInput.trim(), subtotal);
      setPromo(res.promo);
    } catch (err) {
      setPromo(null);
      setPromoError(err.message);
    } finally {
      setApplying(false);
    }
  };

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
              {items.map((item) => (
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
                          background: 'var(--pg-ivory)'
                        }}
                      >
                        <button
                          onClick={() => updateQuantity(item.id, item.quantity - 1)}
                          style={{ border: 'none', background: 'none', padding: '4px 10px', cursor: 'pointer' }}
                        >
                          <Minus size={13} />
                        </button>
                        <span style={{ fontSize: 13, fontWeight: 600, minWidth: 20, textAlign: 'center' }}>
                          {item.quantity}
                        </span>
                        <button
                          onClick={() => updateQuantity(item.id, item.quantity + 1)}
                          disabled={item.quantity >= item.stock_quantity}
                          style={{ border: 'none', background: 'none', padding: '4px 10px', cursor: 'pointer' }}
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
              ))}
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
            <form onSubmit={handleApplyPromo} style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
              <div style={{ position: 'relative', flex: 1 }}>
                <Tag
                  size={14}
                  style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: '#7a7469' }}
                />
                <input
                  type="text"
                  className="input-control"
                  placeholder="Promo code (try GLOW15)"
                  value={promoInput}
                  onChange={(e) => setPromoInput(e.target.value)}
                  style={{ width: '100%', paddingLeft: 30, paddingTop: 8, paddingBottom: 8 }}
                />
              </div>
              <button type="submit" className="btn btn-outline btn-sm" disabled={applying}>
                {applying ? '...' : 'Apply'}
              </button>
            </form>

            {promoError && (
              <div style={{ color: 'var(--pg-danger)', fontSize: 12, marginBottom: 8 }}>{promoError}</div>
            )}
            {promo && (
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: 12.5,
                  color: 'var(--pg-success)',
                  marginBottom: 8
                }}
              >
                <span>Code {promo.code} applied</span>
                <button
                  onClick={() => {
                    setPromo(null);
                    setPromoInput('');
                  }}
                  style={{ background: 'none', border: 'none', color: 'inherit', textDecoration: 'underline', cursor: 'pointer' }}
                >
                  Remove
                </button>
              </div>
            )}

            <div style={{ fontSize: 13.5, display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--pg-muted)' }}>Subtotal</span>
                <span>₹{subtotal.toFixed(2)}</span>
              </div>
              {discount > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--pg-success)' }}>
                  <span>Discount</span>
                  <span>-₹{discount.toFixed(2)}</span>
                </div>
              )}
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

            <button className="btn btn-primary" style={{ width: '100%' }} onClick={goToCheckout}>
              Checkout &amp; Pay Online <ArrowRight size={16} />
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
