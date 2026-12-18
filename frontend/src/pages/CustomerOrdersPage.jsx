import React, { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, CreditCard, MapPin, Package, RefreshCw, ShoppingBag } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../api/client';

export default function CustomerOrdersPage() {
  const { user, isAdmin, loading: authLoading } = useAuth();
  const location = useLocation();
  const recentOrder = location.state?.recentOrder || null;
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getMyOrders();
      setOrders(res.orders || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user && !isAdmin) {
      loadOrders();
    }
  }, [user, isAdmin, loadOrders]);

  if (authLoading) {
    return <div className="container section-block">Loading your account...</div>;
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: '/orders' }} replace />;
  }

  if (isAdmin) {
    return <Navigate to="/admin" replace />;
  }

  return (
    <main className="section-block" style={{ paddingTop: 32 }}>
      <div className="container" style={{ maxWidth: 940 }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-end',
            flexWrap: 'wrap',
            gap: 16,
            marginBottom: 24
          }}
        >
          <div>
            <Link to="/" style={{ fontSize: 13.5, color: 'var(--pg-sage)', fontWeight: 600 }}>
              ← Back to Shop
            </Link>
            <h1 className="font-serif" style={{ fontSize: 38, margin: '6px 0 4px' }}>
              My Orders &amp; Account
            </h1>
            <p style={{ margin: 0, color: 'var(--pg-muted)', fontSize: 14 }}>
              Signed in as <strong>{user.name}</strong> ({user.email})
              {user.phone ? ` · ${user.phone}` : ''}
            </p>
          </div>

          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={loadOrders}
            disabled={loading}
          >
            <RefreshCw size={14} /> {loading ? 'Refreshing...' : 'Refresh Orders'}
          </button>
        </div>

        {recentOrder && (
          <div className="alert-box alert-success" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <CheckCircle2 size={18} />
            <span>
              Order <strong>{recentOrder.order_number}</strong> confirmed! Payment of{' '}
              <strong>₹{Number(recentOrder.total_amount).toFixed(2)}</strong> was received.
            </span>
          </div>
        )}

        {error && <div className="alert-box alert-error">{error}</div>}

        {loading ? (
          <div className="panel-card" style={{ textAlign: 'center', padding: 48, color: 'var(--pg-muted)' }}>
            Loading your order history...
          </div>
        ) : orders.length === 0 ? (
          <div className="panel-card" style={{ textAlign: 'center', padding: 48 }}>
            <ShoppingBag size={42} strokeWidth={1.3} style={{ margin: '0 auto 12px', color: 'var(--pg-sage)' }} />
            <h2 className="font-serif" style={{ fontSize: 28, margin: '0 0 8px' }}>
              No Orders Yet
            </h2>
            <p style={{ color: 'var(--pg-muted)', margin: '0 0 20px' }}>
              Once you place an order using <strong>{user.email}</strong>, your live status and receipts will appear here.
            </p>
            <Link to="/" className="btn btn-primary">
              <ArrowLeft size={16} /> Explore PureGlow Collection
            </Link>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            {orders.map((order) => (
              <article key={order.id} className="panel-card">
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 12,
                    paddingBottom: 14,
                    borderBottom: '1px solid var(--pg-border)',
                    marginBottom: 14
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                      <strong style={{ fontSize: 16 }}>{order.order_number}</strong>
                      <span className={`status-badge status-${order.order_status}`}>
                        {order.order_status}
                      </span>
                      <span className={`status-badge status-${order.payment_status}`}>
                        {order.payment_status}
                      </span>
                    </div>
                    <div style={{ fontSize: 12.5, color: 'var(--pg-muted)', marginTop: 4 }}>
                      Placed on {new Date(order.created_at).toLocaleString()}
                    </div>
                  </div>

                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: 12, color: 'var(--pg-muted)' }}>Order Total</div>
                    <strong className="font-serif" style={{ fontSize: 24 }}>
                      ₹{Number(order.total_amount).toFixed(2)}
                    </strong>
                  </div>
                </div>

                {Array.isArray(order.items) && order.items.length > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 14 }}>
                    {order.items.map((item) => (
                      <div
                        key={item.id}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 12
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                          {item.product_image ? (
                            <img
                              src={item.product_image}
                              alt={item.product_name}
                              style={{ width: 48, height: 48, borderRadius: 8, objectFit: 'cover' }}
                            />
                          ) : (
                            <div
                              style={{
                                width: 48,
                                height: 48,
                                borderRadius: 8,
                                background: 'var(--pg-cream)',
                                display: 'grid',
                                placeItems: 'center'
                              }}
                            >
                              <Package size={18} color="var(--pg-sage)" />
                            </div>
                          )}
                          <div>
                            <div style={{ fontWeight: 600, fontSize: 14 }}>{item.product_name}</div>
                            <div style={{ fontSize: 12, color: 'var(--pg-muted)' }}>
                              Qty: {item.quantity} × ₹{Number(item.unit_price).toFixed(2)}
                              {item.size_label ? ` · ${item.size_label}` : ''}
                            </div>
                          </div>
                        </div>
                        <strong style={{ fontSize: 14 }}>₹{Number(item.line_total).toFixed(2)}</strong>
                      </div>
                    ))}
                  </div>
                )}

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                    gap: 12,
                    background: 'var(--pg-cream)',
                    borderRadius: 12,
                    padding: 12,
                    fontSize: 12.5
                  }}
                >
                  <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                    <MapPin size={15} color="var(--pg-olive-deep)" style={{ flexShrink: 0, marginTop: 2 }} />
                    <div>
                      <div style={{ fontWeight: 700, marginBottom: 2 }}>Delivery Address</div>
                      <div style={{ color: 'var(--pg-muted)' }}>
                        {order.address_line1}
                        {order.address_line2 ? `, ${order.address_line2}` : ''}, {order.city},{' '}
                        {order.state} {order.postal_code}, {order.country}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                    <CreditCard size={15} color="var(--pg-olive-deep)" style={{ flexShrink: 0, marginTop: 2 }} />
                    <div>
                      <div style={{ fontWeight: 700, marginBottom: 2 }}>Payment &amp; Breakdown</div>
                      <div style={{ color: 'var(--pg-muted)' }}>
                        {order.payment_method ? order.payment_method.toUpperCase() : 'ONLINE'}
                        {order.card_last4 ? ` •••• ${order.card_last4}` : order.upi_id ? ` (${order.upi_id})` : ''}
                        {order.transaction_id ? ` · ${order.transaction_id}` : ''}
                      </div>
                      <div style={{ color: 'var(--pg-muted)' }}>
                        Subtotal: ₹{Number(order.subtotal || 0).toFixed(2)} · Shipping:{' '}
                        {Number(order.shipping_amount || 0) === 0
                          ? 'Free'
                          : `₹${Number(order.shipping_amount).toFixed(2)}`}
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
