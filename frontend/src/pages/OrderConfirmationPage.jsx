import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function OrderConfirmationPage() {
  const location = useLocation();
  const { customer } = useAuth();
  const order = location.state?.order || null;

  if (!order) {
    return (
      <main className="section-block">
        <div className="container" style={{ maxWidth: 640, textAlign: 'center' }}>
          <div className="panel-card" style={{ padding: 42 }}>
            <h1 className="font-serif" style={{ fontSize: 34, margin: '0 0 10px' }}>
              Order Confirmation
            </h1>
            <p style={{ color: 'var(--pg-muted)', margin: '0 0 22px' }}>
              Your recent order receipt is no longer in this tab&apos;s session history.
            </p>
            <div style={{ display: 'flex', justifyContent: 'center', gap: 12, flexWrap: 'wrap' }}>
              <Link to="/" className="btn btn-primary">
                <ArrowLeft size={16} /> Back to Shop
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
            Order <strong>{order.order_number}</strong> has been saved to our system and will ship to your delivery address shortly.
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
                <strong>{order.customer_name}</strong>
                <br />
                {order.address_line1}
                {order.address_line2 ? `, ${order.address_line2}` : ''}
                <br />
                {order.city}, {order.state} {order.postal_code}
                <br />
                {order.country} · {order.customer_phone}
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
                <div>Txn ID: {order.payment?.transaction_id}</div>
                <div>
                  Method: {order.payment?.payment_method?.toUpperCase()}
                  {order.payment?.card_last4
                    ? ` (${order.payment.card_brand} •••• ${order.payment.card_last4})`
                    : order.payment?.upi_id
                    ? ` (${order.payment.upi_id})`
                    : ''}
                </div>
                <div>
                  Total Paid: <strong>₹{Number(order.total_amount).toFixed(2)}</strong>
                </div>
              </div>
            </div>
          </div>

          <div style={{ textAlign: 'left', marginBottom: 24 }}>
            <h3 className="font-serif" style={{ fontSize: 22, margin: '0 0 10px' }}>
              Ordered Products
            </h3>
            {order.items?.map((it) => (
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
                  {it.product_name}
                  {it.variant_label ? ` (${it.variant_label})` : ''} × {it.quantity}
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
