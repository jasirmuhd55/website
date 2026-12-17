import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  CreditCard,
  KeyRound,
  Lock,
  Mail,
  MapPin,
  ShieldCheck,
  Smartphone,
  Wallet,
  ArrowLeft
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

function loadRazorpayScript() {
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const existing = document.querySelector('script[src="https://checkout.razorpay.com/v1/checkout.js"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(Boolean(window.Razorpay)), { once: true });
      existing.addEventListener('error', () => resolve(false), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

const EMPTY_PAYMENT_FORM = {
  cardHolder: '',
  cardNumber: '',
  expiry: '',
  cvv: '',
  upiId: ''
};

function createShippingForm(customer) {
  return {
    customer_name: customer?.name || '',
    customer_email: customer?.email || '',
    customer_phone: customer?.phone || '',
    address_line1: '',
    address_line2: '',
    city: '',
    state: '',
    postal_code: '',
    country: 'India',
    delivery_notes: ''
  };
}

export default function CheckoutPage() {
  const { items, subtotal, shipping, total, clearCart } = useCart();
  const { customer } = useAuth();

  const [shippingForm, setShippingForm] = useState(() => createShippingForm(customer));
  const prevCustomerEmailRef = useRef(
    customer?.email ? String(customer.email).trim().toLowerCase() : ''
  );

  const [paymentConfig, setPaymentConfig] = useState({
    loading: true,
    provider: 'sandbox',
    razorpayConfigured: false
  });
  const [paymentMethod, setPaymentMethod] = useState('card');
  const [paymentForm, setPaymentForm] = useState(EMPTY_PAYMENT_FORM);

  useEffect(() => {
    api
      .getPaymentConfig()
      .then((cfg) => {
        setPaymentConfig({
          loading: false,
          provider: cfg.provider || 'sandbox',
          razorpayConfigured: Boolean(cfg.razorpayConfigured)
        });
        if (cfg.razorpayConfigured) {
          setPaymentMethod('razorpay');
        }
      })
      .catch(() => {
        setPaymentConfig({ loading: false, provider: 'sandbox', razorpayConfigured: false });
      });
  }, []);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState(null);

  const [verificationId, setVerificationId] = useState(null);
  const [verificationCode, setVerificationCode] = useState('');
  const [verificationToken, setVerificationToken] = useState('');
  const [verifiedEmail, setVerifiedEmail] = useState('');
  const [sandboxCode, setSandboxCode] = useState('');
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [otpError, setOtpError] = useState('');
  const [otpNotice, setOtpNotice] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);

  useEffect(() => {
    if (resendCooldown <= 0) return undefined;
    const timer = setTimeout(() => setResendCooldown((sec) => sec - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  const normalizedEmail = shippingForm.customer_email.trim().toLowerCase();
  const isEmailVerified = Boolean(
    verificationToken && verifiedEmail && verifiedEmail === normalizedEmail
  );

  const resetEmailVerification = () => {
    setVerificationId(null);
    setVerificationCode('');
    setVerificationToken('');
    setVerifiedEmail('');
    setSandboxCode('');
    setOtpError('');
    setOtpNotice('');
  };

  useEffect(() => {
    const nextEmail = customer?.email ? String(customer.email).trim().toLowerCase() : '';
    if (nextEmail !== prevCustomerEmailRef.current) {
      prevCustomerEmailRef.current = nextEmail;
      setShippingForm(createShippingForm(customer));
      setPaymentForm(EMPTY_PAYMENT_FORM);
      setError('');
      setReceipt(null);
      resetEmailVerification();
    }
  }, [customer]);

  const handleShippingChange = (field, value) => {
    setShippingForm((prev) => ({ ...prev, [field]: value }));
    if (field === 'customer_email') {
      const nextNormalized = value.trim().toLowerCase();
      if (nextNormalized !== verifiedEmail) {
        resetEmailVerification();
      }
    }
  };

  const handleSendOtp = async () => {
    setOtpError('');
    setOtpNotice('');
    if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setOtpError('Please enter a valid email address first.');
      return;
    }

    setSendingOtp(true);
    try {
      const res = await api.sendCheckoutEmailOtp(normalizedEmail);
      setVerificationId(res.verificationId);
      setVerificationCode('');
      setVerificationToken('');
      setVerifiedEmail('');
      setSandboxCode(res.sandboxCode || '');
      setResendCooldown(30);
      setOtpNotice(`Verification code sent to ${res.maskedEmail}. Valid for 10 minutes.`);
    } catch (err) {
      setOtpError(err.message);
    } finally {
      setSendingOtp(false);
    }
  };

  const handleVerifyOtp = async () => {
    setOtpError('');
    setOtpNotice('');
    if (!verificationId) {
      setOtpError('Please request a verification code first.');
      return;
    }
    if (!/^\d{6}$/.test(verificationCode.trim())) {
      setOtpError('Enter the 6-digit verification code.');
      return;
    }

    setVerifyingOtp(true);
    try {
      const res = await api.verifyCheckoutEmailOtp({
        verificationId,
        email: normalizedEmail,
        code: verificationCode.trim()
      });
      setVerificationToken(res.verificationToken);
      setVerifiedEmail(res.email);
      setSandboxCode('');
      setOtpNotice('Email verified for this order.');
    } catch (err) {
      setOtpError(err.message);
    } finally {
      setVerifyingOtp(false);
    }
  };

  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    setError('');

    if (!isEmailVerified) {
      setError('Please verify your email address with a 6-digit code before placing your order.');
      return;
    }

    setSubmitting(true);

    try {
      const basePayload = {
        items: items.map((i) => ({ productId: i.id, quantity: i.quantity })),
        shipping: shippingForm,
        verificationToken
      };

      if (paymentConfig.razorpayConfigured) {
        const sdkLoaded = await loadRazorpayScript();
        if (!sdkLoaded || !window.Razorpay) {
          throw new Error('Failed to load Razorpay Checkout. Please check your internet connection and try again.');
        }

        const rpOrder = await api.createRazorpayOrder(basePayload);

        const options = {
          key: rpOrder.keyId,
          amount: rpOrder.amountInPaise,
          currency: rpOrder.currency || 'INR',
          name: 'PureGlow Beauty & Skincare',
          description: `Order Payment (₹${Number(rpOrder.amount).toFixed(2)})`,
          order_id: rpOrder.razorpayOrderId,
          prefill: rpOrder.prefill,
          theme: { color: '#4B5B40' },
          modal: {
            ondismiss: () => {
              setSubmitting(false);
              setError('Razorpay payment was cancelled before completion.');
            }
          },
          handler: async (response) => {
            try {
              const res = await api.checkout({
                ...basePayload,
                payment: {
                  method: 'razorpay',
                  razorpay_order_id: response.razorpay_order_id,
                  razorpay_payment_id: response.razorpay_payment_id,
                  razorpay_signature: response.razorpay_signature
                }
              });
              setReceipt(res.order);
              resetEmailVerification();
              clearCart();
            } catch (verifyErr) {
              setError(verifyErr.message);
            } finally {
              setSubmitting(false);
            }
          }
        };

        const rzp = new window.Razorpay(options);
        rzp.on('payment.failed', (failureRes) => {
          setSubmitting(false);
          setError(
            failureRes?.error?.description ||
              failureRes?.error?.reason ||
              'Razorpay payment failed. Please try again.'
          );
        });
        rzp.open();
        return;
      }

      const payload = {
        ...basePayload,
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
      resetEmailVerification();
      clearCart();
    } catch (err) {
      setError(err.message);
    } finally {
      if (!paymentConfig.razorpayConfigured) {
        setSubmitting(false);
      }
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
                    Total Paid: <strong>₹{Number(receipt.total_amount).toFixed(2)}</strong>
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
                  <strong>₹{Number(it.line_total).toFixed(2)}</strong>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', justifyContent: 'center', gap: 12, flexWrap: 'wrap' }}>
              <Link to="/" className="btn btn-primary">
                Continue Shopping
              </Link>
              {customer && (
                <Link to="/orders" className="btn btn-outline">
                  View My Orders
                </Link>
              )}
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

              {/* Per-Order Email Privacy Verification */}
              <div
                style={{
                  background: isEmailVerified ? '#eef6f0' : 'var(--pg-cream)',
                  border: `1px solid ${isEmailVerified ? '#b7d7c0' : 'var(--pg-border)'}`,
                  borderRadius: 12,
                  padding: 14,
                  marginBottom: 16
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: 10
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    {isEmailVerified ? (
                      <CheckCircle2 size={18} color="#2f6d43" />
                    ) : (
                      <Mail size={18} color="var(--pg-olive-deep)" />
                    )}
                    <div>
                      <div style={{ fontSize: 13.5, fontWeight: 700 }}>
                        {isEmailVerified
                          ? 'Checkout Email Verified'
                          : 'Email Privacy Verification (Required for Every Order)'}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--pg-muted)' }}>
                        {isEmailVerified
                          ? `${verifiedEmail} is verified for this purchase only.`
                          : 'Verify your email with a one-time 6-digit code to protect your order history and identity.'}
                      </div>
                    </div>
                  </div>

                  {!isEmailVerified && (
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={handleSendOtp}
                      disabled={sendingOtp || resendCooldown > 0}
                    >
                      <KeyRound size={14} />
                      {sendingOtp
                        ? 'Sending...'
                        : resendCooldown > 0
                        ? `Resend (${resendCooldown}s)`
                        : verificationId
                        ? 'Resend Code'
                        : 'Send Verification Code'}
                    </button>
                  )}
                </div>

                {!isEmailVerified && verificationId && (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      flexWrap: 'wrap',
                      marginTop: 12
                    }}
                  >
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      className="input-control"
                      placeholder="Enter 6-digit code"
                      value={verificationCode}
                      onChange={(e) =>
                        setVerificationCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                      }
                      style={{ width: 170, letterSpacing: '0.18em', fontWeight: 600 }}
                    />
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={handleVerifyOtp}
                      disabled={verifyingOtp || verificationCode.length !== 6}
                    >
                      {verifyingOtp ? 'Verifying...' : 'Verify Email'}
                    </button>
                  </div>
                )}

                {sandboxCode && !isEmailVerified && (
                  <div style={{ marginTop: 8, fontSize: 12.5, color: 'var(--pg-olive-deep)' }}>
                    Sandbox email preview code: <strong>{sandboxCode}</strong>
                  </div>
                )}
                {otpNotice && (
                  <div style={{ marginTop: 8, fontSize: 12.5, color: '#2f6d43', fontWeight: 600 }}>
                    {otpNotice}
                  </div>
                )}
                {otpError && (
                  <div style={{ marginTop: 8, fontSize: 12.5, color: 'var(--pg-danger)', fontWeight: 600 }}>
                    {otpError}
                  </div>
                )}
              </div>

              <div className="form-grid-2">
                <div className="field-group">
                  <label>Phone Number *</label>
                  <input
                    className="input-control"
                    required
                    placeholder="+91 98765 43210"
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
                  <ShieldCheck size={15} /> {paymentConfig.razorpayConfigured ? 'Razorpay Secured' : '256-bit Encrypted'}
                </span>
              </div>

              {paymentConfig.razorpayConfigured ? (
                <div style={{ background: 'var(--pg-cream)', padding: 18, borderRadius: 12, fontSize: 14 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, marginBottom: 6 }}>
                    <CreditCard size={18} color="var(--pg-olive-deep)" />
                    Razorpay Secure Checkout (Cards · UPI · Netbanking · Wallets)
                  </div>
                  <p style={{ margin: 0, color: 'var(--pg-muted)', fontSize: 13.5 }}>
                    Click <strong>Pay ₹{total.toFixed(2)} with Razorpay</strong> to open the Razorpay checkout popup and complete your payment using UPI (GPay, PhonePe, Paytm), Credit/Debit Card, Netbanking, or Wallet.
                  </p>
                </div>
              ) : (
                <>
                  {!paymentConfig.loading && (
                    <div
                      style={{
                        background: '#fff8eb',
                        border: '1px solid #eed9b0',
                        borderRadius: 10,
                        padding: '10px 14px',
                        fontSize: 12.5,
                        color: '#6b4e16',
                        marginBottom: 14
                      }}
                    >
                      Razorpay keys are not set in <code>backend/.env</code> yet, so checkout is running in local sandbox mode. Add <code>RAZORPAY_KEY_ID</code> and <code>RAZORPAY_KEY_SECRET</code> to enable live/test Razorpay Checkout.
                    </div>
                  )}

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
                </>
              )}
            </div>
          </div>

          {/* Order Summary Sidebar */}
          <aside className="panel-card" style={{ position: 'sticky', top: 96 }}>
            <h2 className="font-serif" style={{ margin: '0 0 8px', fontSize: 26 }}>
              Order Summary
            </h2>
            {(normalizedEmail || customer?.email) && (
              <div
                style={{
                  fontSize: 12.5,
                  color: 'var(--pg-muted)',
                  marginBottom: 14,
                  padding: '6px 10px',
                  borderRadius: 8,
                  background: 'var(--pg-cream)',
                  border: '1px solid var(--pg-border)'
                }}
              >
                Email in use: <strong style={{ color: 'var(--pg-ink)' }}>{normalizedEmail || customer.email}</strong>
              </div>
            )}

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
                      Qty: {item.quantity} × ₹{Number(item.price).toFixed(2)}
                    </div>
                  </div>
                  <strong style={{ fontSize: 14 }}>₹{(item.price * item.quantity).toFixed(2)}</strong>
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
                  fontSize: 18,
                  fontWeight: 700,
                  paddingTop: 10,
                  borderTop: '1px solid var(--pg-border)'
                }}
              >
                <span>Total to Pay</span>
                <span>₹{total.toFixed(2)}</span>
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              style={{ width: '100%' }}
              disabled={submitting || !isEmailVerified}
            >
              <Lock size={16} />
              {submitting
                ? 'Processing Payment...'
                : !isEmailVerified
                ? 'Verify Email to Place Order'
                : paymentConfig.razorpayConfigured
                ? `Pay ₹${total.toFixed(2)} with Razorpay`
                : `Pay ₹${total.toFixed(2)} & Place Order`}
            </button>
          </aside>
        </form>
      </div>
    </main>
  );
}
