import React, { useEffect, useState } from 'react';
import { PackageSearch, MapPin, CreditCard, Clock } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function OrderTrackingPage() {
  const { customer } = useAuth();
  const [orderNumber, setOrderNumber] = useState('');
  const [email, setEmail] = useState(customer?.email || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [order, setOrder] = useState(null);
  const [myOrders, setMyOrders] = useState([]);

  useEffect(() => {
    if (!customer) {
      setMyOrders([]);
      return;
    }
    setEmail((prev) => prev || customer.email || '');
    api
      .getMyOrders()
      .then((res) => setMyOrders(res.orders || []))
      .catch(() => setMyOrders([]));
  }, [customer]);

  const lookupOrder = async (num, mail) => {
    setError('');
    setOrder(null);
    setLoading(true);
    try {
      const res = await api.trackOrder(num.trim(), mail.trim());
      setOrder(res.order);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleTrack = async (e) => {
    e.preventDefault();
    await lookupOrder(orderNumber, email);
  };

  return (
    <main className="section-block">
      <div className="container" style={{ maxWidth: 780 }}>
        <div className="section-header" style={{ marginBottom: 28 }}>
          <h1 className="font-serif" style={{ fontSize: 40, margin: '0 0 6px' }}>
            Track Your PureGlow Order
          </h1>
          <p className="section-subtitle">
            Enter your Order Number (e.g. PG-20261216-XXXX) and checkout email to see live fulfillment status.
          </p>
        </div>

        {customer && myOrders.length > 0 && (
          <div className="panel-card" style={{ marginBottom: 22 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
              <Clock size={17} color="var(--pg-olive-deep)" />
              <h2 className="font-serif" style={{ margin: 0, fontSize: 22 }}>
                Your Recent Orders
              </h2>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {myOrders.map((ord) => (
                <button
                  key={ord.id}
                  type="button"
                  className="recent-order-row"
                  onClick={() => {
                    setOrderNumber(ord.order_number);
                    setEmail(customer.email);
                    lookupOrder(ord.order_number, customer.email);
                  }}
                >
                  <div>
                    <strong>{ord.order_number}</strong>
                    <div style={{ fontSize: 12, color: 'var(--pg-muted)' }}>
                      {new Date(ord.created_at).toLocaleDateString()} · ${Number(ord.total_amount).toFixed(2)}
                    </div>
                  </div>
                  <span className={`status-badge status-${ord.order_status}`}>{ord.order_status}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        <form onSubmit={handleTrack} className="panel-card" style={{ marginBottom: 24 }}>
          <div className="form-grid-2">
            <div className="field-group">
              <label>Order Number *</label>
              <input
                className="input-control"
                required
                placeholder="PG-20261216-AB12"
                value={orderNumber}
                onChange={(e) => setOrderNumber(e.target.value)}
              />
            </div>
            <div className="field-group">
              <label>Checkout Email *</label>
              <input
                type="email"
                className="input-control"
                required
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
          </div>
          <button type="submit" className="btn btn-primary" disabled={loading}>
            <PackageSearch size={16} />
            {loading ? 'Searching...' : 'Track Order'}
          </button>
        </form>

        {error && <div className="alert-box alert-error">{error}</div>}

        {order && (
          <div className="panel-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, marginBottom: 18 }}>
              <div>
                <div style={{ fontSize: 12, color: 'var(--pg-sage)', fontWeight: 700 }}>ORDER NUMBER</div>
                <h2 className="font-serif" style={{ margin: 0, fontSize: 28 }}>
                  {order.order_number}
                </h2>
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <span className={`status-badge status-${order.order_status}`}>{order.order_status}</span>
                <span className={`status-badge status-${order.payment_status}`}>{order.payment_status}</span>
              </div>
            </div>

            <div className="form-grid-2" style={{ marginBottom: 18 }}>
              <div style={{ background: 'var(--pg-cream)', padding: 14, borderRadius: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: 13, marginBottom: 6 }}>
                  <MapPin size={15} /> Delivery Address
                </div>
                <div style={{ fontSize: 13.5 }}>
                  {order.customer_name}
                  <br />
                  {order.address_line1}
                  {order.address_line2 ? `, ${order.address_line2}` : ''}
                  <br />
                  {order.city}, {order.state} {order.postal_code}
                  <br />
                  {order.country}
                </div>
              </div>

              <div style={{ background: 'var(--pg-cream)', padding: 14, borderRadius: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: 13, marginBottom: 6 }}>
                  <CreditCard size={15} /> Online Payment
                </div>
                <div style={{ fontSize: 13.5 }}>
                  <div>Txn: {order.payment?.transaction_id || 'Recorded'}</div>
                  <div>
                    Method: {order.payment?.payment_method?.toUpperCase() || 'CARD'}
                    {order.payment?.card_last4 ? ` •••• ${order.payment.card_last4}` : ''}
                  </div>
                  <div>
                    Total Paid: <strong>${Number(order.total_amount).toFixed(2)}</strong>
                  </div>
                </div>
              </div>
            </div>

            <h3 className="font-serif" style={{ fontSize: 22, margin: '0 0 10px' }}>
              Items in This Order
            </h3>
            {order.items?.map((item) => (
              <div
                key={item.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  padding: '8px 0',
                  borderBottom: '1px solid var(--pg-border)',
                  fontSize: 14
                }}
              >
                <span>
                  {item.product_name} × {item.quantity}
                </span>
                <strong>${Number(item.line_total).toFixed(2)}</strong>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
