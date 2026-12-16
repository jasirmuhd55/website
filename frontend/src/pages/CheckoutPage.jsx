import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  CreditCard,
  Lock,
  MapPin,
  ShieldCheck,
  Smartphone,
  Wallet,
  ArrowLeft,
  PackageCheck
} from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { api } from '../api/client';

function formatCardNumber(value) {
  return value
    .replace(/\D/g, '')
    .slice(0, 16)
    .replace(/(\d{4})(?=\d)/g, '$1 ');
}

function formatExpiry(value) {
  const digits = value.replace(/\D/g, '').slice(0, 4);
  if (digits.length >= 3) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return digits;
}

export default function CheckoutPage() {
  const { items, subtotal, discount, shipping, total, promo, clearCart } = useCart();
  const { customer } = useAuth();

  const [shippingForm, setShippingForm] = useState({
    customer_name: customer?.name || '',
    customer_email: customer?.email || '',
    customer_phone: customer?.phone || '',
    address_line1: '',
    address_line2: '',
    city: '',
    state: '',
    postal_code: '',
    country: 'United States',
    delivery_notes: ''
  });

  useEffect(() => {
    if (!customer) return;
    setShippingForm((prev) => ({
      ...prev,
      customer_name: prev.customer_name || customer.name || '',
      customer_email: prev.customer_email || customer.email || '',
      customer_phone: prev.customer_phone || customer.phone || ''
    }));
  }, [customer]);

  const [paymentMethod, setPaymentMethod] = useState('card');
  const [paymentForm, setPaymentForm] = useState({
    cardHolder: '',
    cardNumber: '',
    expiry: '',
    cvv: '',
    upiId: ''
  });

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState(null);

  const handleShippingChange = (field, value) => {
    setShippingForm((prev) => ({ ...prev, [field]: value }));
  };

  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const payload = {
        items: items.map((i) => ({ productId: i.id, quantity: i.quantity })),
        shipping: shippingForm,
        promoCode: promo?.code || null,
        payment: {
          method: paymentMethod,
          cardHolder: paymentForm.cardHolder,
          cardNumber: paymentForm.cardNumber.replace(/\s/g, ''),
          expiry: paymentForm.expiry,
          cvv: paymentForm.cvv,
          upiId: paymentForm.upiId
        }
      };

      const res = await api.checkout(payload);
      setReceipt(res.order);
      clearCart();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (receipt) {
    return (
      <main className="section-block">
        <div className="container" style={{ maxWidth: 760 }}>
          <div className="panel-card" style={{ textAlign: 'center', padding: 36 }}>
            <CheckCircle2 size={54} color="#2f6d43" style={{ margin: '0 auto 14px' }} />
            <p className="script-accent" style={{ fontSize: 26, margin: 0 }}>
              Thank You for Your Order
            </p>
            <h1 className="font-serif" style={{ fontSize: 38, margin: '4px 0 8px' }}>
              Payment Confirmed &amp; Order Placed
            </h1>
            <p style={{ color: 'var(--pg-muted)', margin: '0 0 24px' }}>
              Order <strong>{receipt.order_number}</strong> has been saved to our system and will ship to your delivery address shortly.
            </p>

            <div
              style={{
                textAlign: 'left',
                background: 'var(--pg-cream)',
                borderRadius: 14,
                padding: 20,
                marginBottom: 24,
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                gap: 16
              }}
            >
              <div>
                <div style={{ fontSize: 12, textTransform: 'uppercase', color: 'var(--pg-sage)', fontWeight: 700 }}>
                  Shipping Address
                </div>
                <div style={{ fontSize: 14, marginTop: 4 }}>
                  <strong>{receipt.customer_name}</strong>
                  <br />
                  {receipt.address_line1}
                  {receipt.address_line2 ? `, ${receipt.address_line2}` : ''}
                  <br />
                  {receipt.city}, {receipt.state} {receipt.postal_code}
                  <br />
                  {receipt.country} · {receipt.customer_phone}
                </div>
              </div>

              <div>
                <div style={{ fontSize: 12, textTransform: 'uppercase', color: 'var(--pg-sage)', fontWeight: 700 }}>
                  Online Payment Receipt
                </div>
                <div style={{ fontSize: 14, marginTop: 4 }}>
                  <div>
                    Status: <strong style={{ color: 'var(--pg-success)' }}>PAID</strong>
                  </div>
                  <div>Txn ID: {receipt.payment?.transaction_id}</div>
                  <div>
                    Method: {receipt.payment?.payment_method?.toUpperCase()}
                    {receipt.payment?.card_last4
                      ? ` (${receipt.payment.card_brand} •••• ${receipt.payment.card_last4})`
                      : receipt.payment?.upi_id
                      ? ` (${receipt.payment.upi_id})`
                      : ''}
                  </div>
                  <div>
                    Total Paid: <strong>${Number(receipt.total_amount).toFixed(2)}</strong>
                  </div>
                </div>
              </div>
            </div>

            <div style={{ textAlign: 'left', marginBottom: 24 }}>
              <h3 className="font-serif" style={{ fontSize: 22, margin: '0 0 10px' }}>
                Ordered Products
              </h3>
              {receipt.items?.map((it) => (
                <div
                  key={it.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    padding: '8px 0',
                    borderBottom: '1px solid var(--pg-border)',
                    fontSize: 14
                  }}
                >
                  <span>
                    {it.product_name} × {it.quantity}
                  </span>
                  <strong>${Number(it.line_total).toFixed(2)}</strong>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', justifyContent: 'center', gap: 12, flexWrap: 'wrap' }}>
              <Link to="/track-order" className="btn btn-outline">
                <PackageCheck size={16} /> Track Order
              </Link>
              <Link to="/" className="btn btn-primary">
                Continue Shopping
              </Link>
            </div>
          </div>
        </div>
      </main>
    );
  }

  if (items.length === 0) {
    return (
      <main className="section-block">
        <div className="container" style={{ maxWidth: 640, textAlign: 'center' }}>
          <div className="panel-card" style={{ padding: 42 }}>
            <h1 className="font-serif" style={{ fontSize: 34, margin: '0 0 10px' }}>
              Your Beauty Bag is Empty
            </h1>
            <p style={{ color: 'var(--pg-muted)', margin: '0 0 22px' }}>
              Add your favorite skincare or cosmetics products before checking out.
            </p>
            <Link to="/" className="btn btn-primary">
              <ArrowLeft size={16} /> Back to Shop
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="section-block">
      <div className="container">
        <div style={{ marginBottom: 24 }}>
          <Link to="/" style={{ fontSize: 13.5, color: 'var(--pg-sage)', fontWeight: 600 }}>
            ← Continue Shopping
          </Link>
          <h1 className="font-serif" style={{ fontSize: 40, margin: '6px 0 4px' }}>
            Secure Checkout &amp; Online Payment
          </h1>
          <p style={{ color: 'var(--pg-muted)', margin: 0 }}>
            Enter your delivery address and complete your payment safely right here on PureGlow.
          </p>
        </div>

        {error && <div className="alert-box alert-error">{error}</div>}

        <form onSubmit={handlePlaceOrder} className="checkout-grid">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
            {/* Shipping Address Panel */}
            <div className="panel-card">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 18 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <MapPin size={20} color="var(--pg-olive-deep)" />
                  <h2 className="font-serif" style={{ margin: 0, fontSize: 26 }}>
                    1. Customer &amp; Delivery Address
                  </h2>
                </div>
                {!customer && (
                  <Link
                    to="/login"
                    state={{ from: '/checkout' }}
                    style={{ fontSize: 13, fontWeight: 600, color: 'var(--pg-olive-deep)', textDecoration: 'underline' }}
                  >
                    Have an account? Sign in
                  </Link>
                )}
              </div>

              <div className="form-grid-2">
                <div className="field-group">
                  <label>Full Name *</label>
                  <input
                    className="input-control"
                    required
                    placeholder="Ayesha Khan"
                    value={shippingForm.customer_name}
                    onChange={(e) => handleShippingChange('customer_name', e.target.value)}
                  />
                </div>
                <div className="field-group">
                  <label>Email Address *</label>
                  <input
                    type="email"
                    className="input-control"
                    required
                    placeholder="ayesha@example.com"
                    value={shippingForm.customer_email}
                    onChange={(e) => handleShippingChange('customer_email', e.target.value)}
                  />
                </div>
              </div>

              <div className="form-grid-2">
                <div className="field-group">
                  <label>Phone Number *</label>
                  <input
                    className="input-control"
                    required
                    placeholder="+1 (555) 234-5678"
                    value={shippingForm.customer_phone}
                    onChange={(e) => handleShippingChange('customer_phone', e.target.value)}
                  />
                </div>
                <div className="field-group">
                  <label>Country *</label>
                  <input
                    className="input-control"
                    required
                    value={shippingForm.country}
                    onChange={(e) => handleShippingChange('country', e.target.value)}
                  />
                </div>
              </div>

              <div className="field-group">
                <label>Street Address *</label>
                <input
                  className="input-control"
                  required
                  placeholder="House / Flat No., Street Name"
                  value={shippingForm.address_line1}
                  onChange={(e) => handleShippingChange('address_line1', e.target.value)}
                />
              </div>

              <div className="field-group">
                <label>Apartment, Suite, Landmark (Optional)</label>
                <input
                  className="input-control"
                  placeholder="Apt 4B, Near Botanical Park"
                  value={shippingForm.address_line2}
                  onChange={(e) => handleShippingChange('address_line2', e.target.value)}
                />
              </div>

              <div className="form-grid-2">
                <div className="field-group">
                  <label>City *</label>
                  <input
                    className="input-control"
                    required
                    value={shippingForm.city}
                    onChange={(e) => handleShippingChange('city', e.target.value)}
                  />
                </div>
                <div className="field-group">
                  <label>State / Province *</label>
                  <input
                    className="input-control"
                    required
                    value={shippingForm.state}
                    onChange={(e) => handleShippingChange('state', e.target.value)}
                  />
                </div>
              </div>

              <div className="form-grid-2">
                <div className="field-group">
                  <label>Postal / ZIP Code *</label>
                  <input
                    className="input-control"
                    required
                    value={shippingForm.postal_code}
                    onChange={(e) => handleShippingChange('postal_code', e.target.value)}
                  />
                </div>
                <div className="field-group">
                  <label>Delivery Instructions (Optional)</label>
                  <input
                    className="input-control"
                    placeholder="Leave with concierge"
                    value={shippingForm.delivery_notes}
                    onChange={(e) => handleShippingChange('delivery_notes', e.target.value)}
                  />
                </div>
              </div>
            </div>

            {/* Online Payment Panel */}
            <div className="panel-card">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <Lock size={20} color="var(--pg-olive-deep)" />
                  <h2 className="font-serif" style={{ margin: 0, fontSize: 26 }}>
                    2. Online Payment
                  </h2>
                </div>
                <span style={{ fontSize: 12, color: 'var(--pg-success)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 4 }}>
                  <ShieldCheck size={15} /> 256-bit Encrypted
                </span>
              </div>

              <div className="payment-tabs">
                <button
                  type="button"
                  className={`payment-tab ${paymentMethod === 'card' ? 'active' : ''}`}
                  onClick={() => setPaymentMethod('card')}
                >
                  <CreditCard size={16} /> Credit / Debit Card
                </button>
                <button
                  type="button"
                  className={`payment-tab ${paymentMethod === 'upi' ? 'active' : ''}`}
                  onClick={() => setPaymentMethod('upi')}
                >
                  <Smartphone size={16} /> UPI Instant Pay
                </button>
                <button
                  type="button"
                  className={`payment-tab ${paymentMethod === 'wallet' ? 'active' : ''}`}
                  onClick={() => setPaymentMethod('wallet')}
                >
                  <Wallet size={16} /> Express Wallet
                </button>
              </div>

              {paymentMethod === 'card' && (
                <div>
                  <div className="field-group">
                    <label>Cardholder Name *</label>
                    <input
                      className="input-control"
                      required
                      placeholder="Name on card"
                      value={paymentForm.cardHolder}
                      onChange={(e) => setPaymentForm({ ...paymentForm, cardHolder: e.target.value })}
                    />
                  </div>
                  <div className="field-group">
                    <label>Card Number *</label>
                    <input
                      className="input-control"
                      required
                      placeholder="4242 4242 4242 4242"
                      value={paymentForm.cardNumber}
                      onChange={(e) =>
                        setPaymentForm({ ...paymentForm, cardNumber: formatCardNumber(e.target.value) })
                      }
                    />
                  </div>
                  <div className="form-grid-2">
                    <div className="field-group">
                      <label>Expiry (MM/YY) *</label>
                      <input
                        className="input-control"
                        required
                        placeholder="12/28"
                        value={paymentForm.expiry}
                        onChange={(e) =>
                          setPaymentForm({ ...paymentForm, expiry: formatExpiry(e.target.value) })
                        }
                      />
                    </div>
                    <div className="field-group">
                      <label>CVV *</label>
                      <input
                        type="password"
                        className="input-control"
                        required
                        maxLength={4}
                        placeholder="123"
                        value={paymentForm.cvv}
                        onChange={(e) =>
                          setPaymentForm({ ...paymentForm, cvv: e.target.value.replace(/\D/g, '').slice(0, 4) })
                        }
                      />
                    </div>
                  </div>
                </div>
              )}

              {paymentMethod === 'upi' && (
                <div className="field-group">
                  <label>UPI ID *</label>
                  <input
                    className="input-control"
                    required
                    placeholder="yourname@okaxis"
                    value={paymentForm.upiId}
                    onChange={(e) => setPaymentForm({ ...paymentForm, upiId: e.target.value })}
                  />
                  <span style={{ fontSize: 12, color: 'var(--pg-muted)' }}>
                    Instant online authorization will be recorded for your order.
                  </span>
                </div>
              )}

              {paymentMethod === 'wallet' && (
                <div style={{ background: 'var(--pg-cream)', padding: 16, borderRadius: 12, fontSize: 13.5 }}>
                  <strong>PureGlow One-Click Express Wallet</strong>
                  <p style={{ margin: '6px 0 0', color: 'var(--pg-muted)' }}>
                    Your order will be authorized immediately via our integrated online payment processor upon confirmation.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Order Summary Sidebar */}
          <aside className="panel-card" style={{ position: 'sticky', top: 96 }}>
            <h2 className="font-serif" style={{ margin: '0 0 16px', fontSize: 26 }}>
              Order Summary
            </h2>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 18 }}>
              {items.map((item) => (
                <div key={item.id} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <img
                    src={item.image_url}
                    alt={item.name}
                    style={{ width: 54, height: 54, borderRadius: 10, objectFit: 'cover' }}
                  />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 600, fontSize: 14 }}>{item.name}</div>
                    <div style={{ fontSize: 12, color: 'var(--pg-muted)' }}>
                      Qty: {item.quantity} × ${Number(item.price).toFixed(2)}
                    </div>
                  </div>
                  <strong style={{ fontSize: 14 }}>${(item.price * item.quantity).toFixed(2)}</strong>
                </div>
              ))}
            </div>

            <div
              style={{
                borderTop: '1px solid var(--pg-border)',
                paddingTop: 14,
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
                fontSize: 14,
                marginBottom: 20
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--pg-muted)' }}>Subtotal</span>
                <span>${subtotal.toFixed(2)}</span>
              </div>
              {discount > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--pg-success)' }}>
                  <span>Promo ({promo?.code})</span>
                  <span>-${discount.toFixed(2)}</span>
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--pg-muted)' }}>Shipping</span>
                <span>{shipping === 0 ? 'Free' : `$${shipping.toFixed(2)}`}</span>
              </div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: 18,
                  fontWeight: 700,
                  paddingTop: 10,
                  borderTop: '1px solid var(--pg-border)'
                }}
              >
                <span>Total to Pay</span>
                <span>${total.toFixed(2)}</span>
              </div>
            </div>

            <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={submitting}>
              <Lock size={16} />
              {submitting ? 'Processing Payment...' : `Pay $${total.toFixed(2)} & Place Order`}
            </button>
          </aside>
        </form>
      </div>
    </main>
  );
}
