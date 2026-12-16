import React, { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import {
  AlertTriangle,
  Check,
  DollarSign,
  Edit3,
  LogOut,
  Package,
  Plus,
  ShoppingCart,
  Tag,
  Trash2,
  Upload,
  X
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../api/client';

const EMPTY_PRODUCT = {
  category_id: 1,
  name: '',
  sku: '',
  size_label: '30 ml',
  price: '24.99',
  compare_at_price: '',
  stock_quantity: 25,
  short_description: '',
  description: '',
  ingredients: '',
  image_url: '/images/prod-radiant-serum.jpg',
  is_best_seller: false,
  is_featured: false,
  is_active: true
};

const IMAGE_PRESETS = [
  { label: 'Radiant Serum', url: '/images/prod-radiant-serum.jpg' },
  { label: 'Hydra Cream', url: '/images/prod-hydra-cream.jpg' },
  { label: 'Face Wash', url: '/images/prod-face-wash.jpg' },
  { label: 'Vitamin C Serum', url: '/images/prod-vitc-serum.jpg' },
  { label: 'Skincare Set', url: '/images/cat-skincare.jpg' },
  { label: 'Makeup Brushes', url: '/images/cat-makeup.jpg' },
  { label: 'Perfume Bottle', url: '/images/cat-perfumes.jpg' },
  { label: 'Hair Elixir', url: '/images/cat-haircare.jpg' },
  { label: 'Body Butter', url: '/images/cat-bodycare.jpg' },
  { label: 'Jade Roller', url: '/images/cat-tools.jpg' }
];

export default function AdminDashboardPage() {
  const { admin, loading: authLoading, logout } = useAuth();

  const [tab, setTab] = useState('products');
  const [dashboard, setDashboard] = useState(null);
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [orders, setOrders] = useState([]);
  const [promos, setPromos] = useState([]);

  const [inlineDrafts, setInlineDrafts] = useState({});
  const [savingRowId, setSavingRowId] = useState(null);
  const [toast, setToast] = useState({ type: '', text: '' });

  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProductId, setEditingProductId] = useState(null);
  const [productForm, setProductForm] = useState(EMPTY_PRODUCT);
  const [uploadingImage, setUploadingImage] = useState(false);

  const [newPromo, setNewPromo] = useState({
    code: '',
    discount_type: 'percent',
    discount_value: 15,
    min_order_amount: 0
  });

  const [newCategory, setNewCategory] = useState({
    name: '',
    description: '',
    image_url: '/images/cat-skincare.jpg'
  });

  const notify = (text, type = 'success') => {
    setToast({ text, type });
    setTimeout(() => setToast({ type: '', text: '' }), 4000);
  };

  const loadAllAdminData = async () => {
    try {
      const [dashRes, prodRes, catRes, ordRes, promoRes] = await Promise.all([
        api.getAdminDashboard(),
        api.getProducts({ includeInactive: '1' }),
        api.getCategories(),
        api.getAdminOrders('all'),
        api.getPromos()
      ]);

      setDashboard(dashRes);
      setProducts(prodRes.products || []);
      setCategories(catRes.categories || []);
      setOrders(ordRes.orders || []);
      setPromos(promoRes.promos || []);

      const drafts = {};
      (prodRes.products || []).forEach((p) => {
        drafts[p.id] = {
          price: String(p.price),
          compare_at_price: p.compare_at_price ? String(p.compare_at_price) : '',
          stock_quantity: String(p.stock_quantity),
          is_active: Boolean(p.is_active)
        };
      });
      setInlineDrafts(drafts);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  useEffect(() => {
    if (admin) {
      loadAllAdminData();
    }
  }, [admin]);

  if (authLoading) {
    return <div className="container section-block">Checking admin session...</div>;
  }

  if (!admin) {
    return <Navigate to="/login" replace />;
  }

  const handleDraftChange = (id, field, value) => {
    setInlineDrafts((prev) => ({
      ...prev,
      [id]: {
        ...prev[id],
        [field]: value
      }
    }));
  };

  const saveInlineRow = async (productId) => {
    const draft = inlineDrafts[productId];
    if (!draft) return;
    setSavingRowId(productId);
    try {
      await api.patchInventory(productId, {
        price: Number(draft.price),
        compare_at_price: draft.compare_at_price === '' ? null : Number(draft.compare_at_price),
        stock_quantity: Math.max(0, parseInt(draft.stock_quantity, 10) || 0),
        is_active: draft.is_active
      });
      notify('Product price & quantity updated in MySQL.');
      await loadAllAdminData();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSavingRowId(null);
    }
  };

  const openCreateModal = () => {
    setEditingProductId(null);
    setProductForm({
      ...EMPTY_PRODUCT,
      category_id: categories[0]?.id || 1
    });
    setProductModalOpen(true);
  };

  const openEditModal = (product) => {
    setEditingProductId(product.id);
    setProductForm({
      category_id: product.category_id,
      name: product.name,
      sku: product.sku,
      size_label: product.size_label || '30 ml',
      price: String(product.price),
      compare_at_price: product.compare_at_price ? String(product.compare_at_price) : '',
      stock_quantity: product.stock_quantity,
      short_description: product.short_description || '',
      description: product.description || '',
      ingredients: product.ingredients || '',
      image_url: product.image_url,
      is_best_seller: Boolean(product.is_best_seller),
      is_featured: Boolean(product.is_featured),
      is_active: Boolean(product.is_active)
    });
    setProductModalOpen(true);
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImage(true);
    try {
      const res = await api.uploadProductImage(file);
      setProductForm((prev) => ({ ...prev, image_url: res.image_url }));
      notify('Image uploaded successfully.');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSaveProductModal = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...productForm,
        category_id: Number(productForm.category_id),
        price: Number(productForm.price),
        compare_at_price: productForm.compare_at_price === '' ? null : Number(productForm.compare_at_price),
        stock_quantity: Math.max(0, parseInt(productForm.stock_quantity, 10) || 0)
      };

      if (editingProductId) {
        await api.updateProduct(editingProductId, payload);
        notify('Product updated.');
      } else {
        await api.createProduct(payload);
        notify('New product created.');
      }
      setProductModalOpen(false);
      await loadAllAdminData();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleDeleteProduct = async (product) => {
    if (!window.confirm(`Delete or archive "${product.name}"?`)) return;
    try {
      const res = await api.deleteProduct(product.id);
      notify(res.message || 'Product removed.');
      await loadAllAdminData();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleOrderStatusChange = async (orderId, nextStatus) => {
    try {
      await api.updateOrderStatus(orderId, nextStatus);
      notify(`Order updated to "${nextStatus}".`);
      await loadAllAdminData();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleCreatePromo = async (e) => {
    e.preventDefault();
    try {
      await api.createPromo(newPromo);
      setNewPromo({ code: '', discount_type: 'percent', discount_value: 15, min_order_amount: 0 });
      notify('Promo code created.');
      await loadAllAdminData();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleCreateCategory = async (e) => {
    e.preventDefault();
    try {
      await api.createCategory(newCategory);
      setNewCategory({ name: '', description: '', image_url: '/images/cat-skincare.jpg' });
      notify('Category created.');
      await loadAllAdminData();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const stats = dashboard?.stats || {};

  return (
    <main className="section-block" style={{ paddingTop: 32 }}>
      <div className="container">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 16,
            marginBottom: 24
          }}
        >
          <div>
            <span style={{ fontSize: 12, textTransform: 'uppercase', letterSpacing: '0.1em', color: 'var(--pg-sage)' }}>
              PureGlow Store Management
            </span>
            <h1 className="font-serif" style={{ fontSize: 38, margin: 0 }}>
              Admin Dashboard
            </h1>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ fontSize: 13.5, color: 'var(--pg-muted)' }}>
              Signed in as <strong>{admin.email}</strong>
            </span>
            <button className="btn btn-outline btn-sm" onClick={logout}>
              <LogOut size={15} /> Sign Out
            </button>
          </div>
        </div>

        {toast.text && (
          <div className={`alert-box ${toast.type === 'error' ? 'alert-error' : 'alert-success'}`}>
            {toast.text}
          </div>
        )}

        {/* KPI Cards */}
        <div className="kpi-grid">
          <div className="kpi-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--pg-sage)', fontSize: 13 }}>
              <span>Total Revenue</span>
              <DollarSign size={18} />
            </div>
            <div className="font-serif" style={{ fontSize: 32, fontWeight: 700, marginTop: 6 }}>
              ${Number(stats.total_revenue || 0).toFixed(2)}
            </div>
          </div>

          <div className="kpi-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--pg-sage)', fontSize: 13 }}>
              <span>Total Orders</span>
              <ShoppingCart size={18} />
            </div>
            <div className="font-serif" style={{ fontSize: 32, fontWeight: 700, marginTop: 6 }}>
              {stats.total_orders || 0}
            </div>
          </div>

          <div className="kpi-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--pg-sage)', fontSize: 13 }}>
              <span>Products / Total Stock</span>
              <Package size={18} />
            </div>
            <div className="font-serif" style={{ fontSize: 32, fontWeight: 700, marginTop: 6 }}>
              {stats.active_products || 0} <span style={{ fontSize: 16, fontWeight: 400 }}>({stats.total_units || 0} units)</span>
            </div>
          </div>

          <div className="kpi-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', color: '#b45309', fontSize: 13 }}>
              <span>Low Stock Alerts (&le;10)</span>
              <AlertTriangle size={18} />
            </div>
            <div className="font-serif" style={{ fontSize: 32, fontWeight: 700, marginTop: 6, color: stats.low_stock_count ? '#b45309' : 'inherit' }}>
              {stats.low_stock_count || 0}
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="catalog-toolbar" style={{ marginBottom: 20 }}>
          <div className="filter-pills">
            <button className={`filter-pill ${tab === 'products' ? 'active' : ''}`} onClick={() => setTab('products')}>
              Products &amp; Stock ({products.length})
            </button>
            <button className={`filter-pill ${tab === 'orders' ? 'active' : ''}`} onClick={() => setTab('orders')}>
              Customer Orders ({orders.length})
            </button>
            <button className={`filter-pill ${tab === 'categories' ? 'active' : ''}`} onClick={() => setTab('categories')}>
              Categories ({categories.length})
            </button>
            <button className={`filter-pill ${tab === 'promos' ? 'active' : ''}`} onClick={() => setTab('promos')}>
              Promo Codes ({promos.length})
            </button>
          </div>

          {tab === 'products' && (
            <button className="btn btn-primary btn-sm" onClick={openCreateModal}>
              <Plus size={16} /> Add New Product
            </button>
          )}
        </div>

        {/* PRODUCTS & INVENTORY TAB */}
        {tab === 'products' && (
          <div className="data-table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Category</th>
                  <th>Price ($)</th>
                  <th>Original ($)</th>
                  <th>Quantity (Stock)</th>
                  <th>Visible</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {products.map((p) => {
                  const draft = inlineDrafts[p.id] || {};
                  return (
                    <tr key={p.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <img
                            src={p.image_url}
                            alt={p.name}
                            style={{ width: 46, height: 46, borderRadius: 8, objectFit: 'cover' }}
                          />
                          <div>
                            <strong>{p.name}</strong>
                            <div style={{ fontSize: 11.5, color: 'var(--pg-muted)' }}>
                              {p.sku} · {p.size_label}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td>{p.category_name}</td>
                      <td>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          className="input-control"
                          style={{ width: 92, padding: '6px 8px' }}
                          value={draft.price ?? p.price}
                          onChange={(e) => handleDraftChange(p.id, 'price', e.target.value)}
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          placeholder="-"
                          className="input-control"
                          style={{ width: 92, padding: '6px 8px' }}
                          value={draft.compare_at_price ?? ''}
                          onChange={(e) => handleDraftChange(p.id, 'compare_at_price', e.target.value)}
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          min="0"
                          className="input-control"
                          style={{
                            width: 82,
                            padding: '6px 8px',
                            borderColor: Number(draft.stock_quantity) <= 5 ? '#b45309' : undefined
                          }}
                          value={draft.stock_quantity ?? p.stock_quantity}
                          onChange={(e) => handleDraftChange(p.id, 'stock_quantity', e.target.value)}
                        />
                      </td>
                      <td>
                        <input
                          type="checkbox"
                          checked={Boolean(draft.is_active)}
                          onChange={(e) => handleDraftChange(p.id, 'is_active', e.target.checked)}
                        />
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button
                            className="btn btn-primary btn-sm"
                            disabled={savingRowId === p.id}
                            onClick={() => saveInlineRow(p.id)}
                            title="Save price & quantity"
                          >
                            <Check size={14} /> {savingRowId === p.id ? '...' : 'Save'}
                          </button>
                          <button
                            className="btn btn-outline btn-sm"
                            onClick={() => openEditModal(p)}
                            title="Edit full product details"
                          >
                            <Edit3 size={14} />
                          </button>
                          <button
                            className="btn btn-outline btn-sm"
                            onClick={() => handleDeleteProduct(p)}
                            title="Delete or archive"
                            style={{ color: 'var(--pg-danger)', borderColor: '#e5b8b4' }}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* ORDERS TAB */}
        {tab === 'orders' && (
          <div className="data-table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Order #</th>
                  <th>Customer &amp; Shipping Address</th>
                  <th>Items</th>
                  <th>Payment</th>
                  <th>Total</th>
                  <th>Order Status</th>
                </tr>
              </thead>
              <tbody>
                {orders.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', padding: 32, color: 'var(--pg-muted)' }}>
                      No customer orders placed yet.
                    </td>
                  </tr>
                ) : (
                  orders.map((ord) => (
                    <tr key={ord.id}>
                      <td>
                        <strong>{ord.order_number}</strong>
                        <div style={{ fontSize: 11.5, color: 'var(--pg-muted)' }}>
                          {new Date(ord.created_at).toLocaleString()}
                        </div>
                      </td>
                      <td style={{ maxWidth: 260 }}>
                        <strong>{ord.customer_name}</strong>
                        <div style={{ fontSize: 12, color: 'var(--pg-muted)' }}>
                          {ord.customer_email} · {ord.customer_phone}
                        </div>
                        <div style={{ fontSize: 12, marginTop: 4 }}>
                          {ord.address_line1}
                          {ord.address_line2 ? `, ${ord.address_line2}` : ''}, {ord.city}, {ord.state}{' '}
                          {ord.postal_code}, {ord.country}
                        </div>
                      </td>
                      <td>
                        {ord.items?.map((it) => (
                          <div key={it.id} style={{ fontSize: 12.5 }}>
                            {it.product_name} × <strong>{it.quantity}</strong>
                          </div>
                        ))}
                      </td>
                      <td>
                        <span className={`status-badge status-${ord.payment_status}`}>{ord.payment_status}</span>
                        <div style={{ fontSize: 11.5, color: 'var(--pg-muted)', marginTop: 4 }}>
                          {ord.payment_method?.toUpperCase()} {ord.card_last4 ? `•••• ${ord.card_last4}` : ord.upi_id || ''}
                          <br />
                          {ord.transaction_id}
                        </div>
                      </td>
                      <td>
                        <strong>${Number(ord.total_amount).toFixed(2)}</strong>
                      </td>
                      <td>
                        <select
                          className="select-control"
                          value={ord.order_status}
                          onChange={(e) => handleOrderStatusChange(ord.id, e.target.value)}
                          style={{ padding: '6px 10px', fontSize: 13 }}
                        >
                          <option value="pending">Pending</option>
                          <option value="confirmed">Confirmed</option>
                          <option value="processing">Processing</option>
                          <option value="shipped">Shipped</option>
                          <option value="delivered">Delivered</option>
                          <option value="cancelled">Cancelled (Restores Stock)</option>
                        </select>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* CATEGORIES TAB */}
        {tab === 'categories' && (
          <div className="checkout-grid">
            <div className="data-table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Category</th>
                    <th>Slug</th>
                    <th>Products</th>
                  </tr>
                </thead>
                <tbody>
                  {categories.map((c) => (
                    <tr key={c.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <img src={c.image_url} alt={c.name} style={{ width: 38, height: 38, borderRadius: 8, objectFit: 'cover' }} />
                          <strong>{c.name}</strong>
                        </div>
                      </td>
                      <td>{c.slug}</td>
                      <td>{c.product_count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <form onSubmit={handleCreateCategory} className="panel-card">
              <h3 className="font-serif" style={{ fontSize: 24, margin: '0 0 14px' }}>
                Add New Category
              </h3>
              <div className="field-group">
                <label>Category Name *</label>
                <input
                  className="input-control"
                  required
                  value={newCategory.name}
                  onChange={(e) => setNewCategory({ ...newCategory, name: e.target.value })}
                />
              </div>
              <div className="field-group">
                <label>Description</label>
                <input
                  className="input-control"
                  value={newCategory.description}
                  onChange={(e) => setNewCategory({ ...newCategory, description: e.target.value })}
                />
              </div>
              <div className="field-group">
                <label>Thumbnail Preset</label>
                <select
                  className="select-control"
                  value={newCategory.image_url}
                  onChange={(e) => setNewCategory({ ...newCategory, image_url: e.target.value })}
                >
                  {IMAGE_PRESETS.map((preset) => (
                    <option key={preset.url} value={preset.url}>
                      {preset.label}
                    </option>
                  ))}
                </select>
              </div>
              <button type="submit" className="btn btn-primary btn-sm">
                <Plus size={15} /> Create Category
              </button>
            </form>
          </div>
        )}

        {/* PROMO CODES TAB */}
        {tab === 'promos' && (
          <div className="checkout-grid">
            <div className="data-table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Discount</th>
                    <th>Min Order</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {promos.map((pr) => (
                    <tr key={pr.id}>
                      <td>
                        <strong>{pr.code}</strong>
                      </td>
                      <td>
                        {pr.discount_type === 'percent'
                          ? `${Number(pr.discount_value)}% OFF`
                          : `$${Number(pr.discount_value).toFixed(2)} OFF`}
                      </td>
                      <td>${Number(pr.min_order_amount).toFixed(2)}</td>
                      <td>
                        <span className={`status-badge ${pr.is_active ? 'status-confirmed' : 'status-cancelled'}`}>
                          {pr.is_active ? 'Active' : 'Disabled'}
                        </span>
                      </td>
                      <td>
                        <button
                          className="btn btn-outline btn-sm"
                          onClick={async () => {
                            await api.togglePromo(pr.id, !pr.is_active);
                            await loadAllAdminData();
                          }}
                        >
                          {pr.is_active ? 'Disable' : 'Enable'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <form onSubmit={handleCreatePromo} className="panel-card">
              <h3 className="font-serif" style={{ fontSize: 24, margin: '0 0 14px' }}>
                <Tag size={18} /> Create Promo Code
              </h3>
              <div className="field-group">
                <label>Code *</label>
                <input
                  className="input-control"
                  required
                  placeholder="SPRING20"
                  value={newPromo.code}
                  onChange={(e) => setNewPromo({ ...newPromo, code: e.target.value.toUpperCase() })}
                />
              </div>
              <div className="form-grid-2">
                <div className="field-group">
                  <label>Type</label>
                  <select
                    className="select-control"
                    value={newPromo.discount_type}
                    onChange={(e) => setNewPromo({ ...newPromo, discount_type: e.target.value })}
                  >
                    <option value="percent">Percent (%)</option>
                    <option value="fixed">Fixed ($)</option>
                  </select>
                </div>
                <div className="field-group">
                  <label>Value *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="1"
                    className="input-control"
                    required
                    value={newPromo.discount_value}
                    onChange={(e) => setNewPromo({ ...newPromo, discount_value: e.target.value })}
                  />
                </div>
              </div>
              <div className="field-group">
                <label>Minimum Order ($)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  className="input-control"
                  value={newPromo.min_order_amount}
                  onChange={(e) => setNewPromo({ ...newPromo, min_order_amount: e.target.value })}
                />
              </div>
              <button type="submit" className="btn btn-primary btn-sm">
                <Plus size={15} /> Create Promo Code
              </button>
            </form>
          </div>
        )}
      </div>

      {/* Add / Edit Product Modal */}
      {productModalOpen && (
        <div className="overlay-center" onClick={() => setProductModalOpen(false)}>
          <div
            className="modal-card"
            style={{ maxWidth: 720, padding: 28, maxHeight: '92vh', overflowY: 'auto' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
              <h2 className="font-serif" style={{ margin: 0, fontSize: 30 }}>
                {editingProductId ? 'Edit Product' : 'Add New Cosmetics Product'}
              </h2>
              <button className="icon-btn" onClick={() => setProductModalOpen(false)}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveProductModal}>
              <div className="form-grid-2">
                <div className="field-group">
                  <label>Product Name *</label>
                  <input
                    className="input-control"
                    required
                    value={productForm.name}
                    onChange={(e) => setProductForm({ ...productForm, name: e.target.value })}
                  />
                </div>
                <div className="field-group">
                  <label>Category *</label>
                  <select
                    className="select-control"
                    value={productForm.category_id}
                    onChange={(e) => setProductForm({ ...productForm, category_id: e.target.value })}
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="form-grid-2">
                <div className="field-group">
                  <label>SKU (Auto-generated if blank)</label>
                  <input
                    className="input-control"
                    placeholder="PG-SKN-099"
                    value={productForm.sku}
                    onChange={(e) => setProductForm({ ...productForm, sku: e.target.value })}
                  />
                </div>
                <div className="field-group">
                  <label>Size / Volume Label</label>
                  <input
                    className="input-control"
                    placeholder="30 ml / 1.0 fl oz"
                    value={productForm.size_label}
                    onChange={(e) => setProductForm({ ...productForm, size_label: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-grid-2">
                <div className="field-group">
                  <label>Selling Price ($) *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    className="input-control"
                    required
                    value={productForm.price}
                    onChange={(e) => setProductForm({ ...productForm, price: e.target.value })}
                  />
                </div>
                <div className="field-group">
                  <label>Original Compare-At Price ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    className="input-control"
                    placeholder="Optional strikethrough price"
                    value={productForm.compare_at_price}
                    onChange={(e) => setProductForm({ ...productForm, compare_at_price: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-grid-2">
                <div className="field-group">
                  <label>Stock Quantity *</label>
                  <input
                    type="number"
                    min="0"
                    className="input-control"
                    required
                    value={productForm.stock_quantity}
                    onChange={(e) => setProductForm({ ...productForm, stock_quantity: e.target.value })}
                  />
                </div>
                <div className="field-group">
                  <label>Image URL or Upload</label>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <select
                      className="select-control"
                      style={{ flex: 1 }}
                      value={productForm.image_url}
                      onChange={(e) => setProductForm({ ...productForm, image_url: e.target.value })}
                    >
                      {IMAGE_PRESETS.map((p) => (
                        <option key={p.url} value={p.url}>
                          {p.label}
                        </option>
                      ))}
                      {!IMAGE_PRESETS.some((p) => p.url === productForm.image_url) && (
                        <option value={productForm.image_url}>Custom: {productForm.image_url}</option>
                      )}
                    </select>
                    <label className="btn btn-outline btn-sm" style={{ cursor: 'pointer' }}>
                      <Upload size={14} /> {uploadingImage ? '...' : 'Upload'}
                      <input type="file" accept="image/*" hidden onChange={handleImageUpload} />
                    </label>
                  </div>
                </div>
              </div>

              <div className="field-group">
                <label>Short Description</label>
                <input
                  className="input-control"
                  value={productForm.short_description}
                  onChange={(e) => setProductForm({ ...productForm, short_description: e.target.value })}
                />
              </div>

              <div className="field-group">
                <label>Full Description</label>
                <textarea
                  rows={3}
                  className="input-control"
                  value={productForm.description}
                  onChange={(e) => setProductForm({ ...productForm, description: e.target.value })}
                />
              </div>

              <div className="field-group">
                <label>Key Botanical Ingredients</label>
                <input
                  className="input-control"
                  value={productForm.ingredients}
                  onChange={(e) => setProductForm({ ...productForm, ingredients: e.target.value })}
                />
              </div>

              <div style={{ display: 'flex', gap: 20, marginBottom: 20, fontSize: 13.5 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <input
                    type="checkbox"
                    checked={productForm.is_best_seller}
                    onChange={(e) => setProductForm({ ...productForm, is_best_seller: e.target.checked })}
                  />
                  Best Seller
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <input
                    type="checkbox"
                    checked={productForm.is_featured}
                    onChange={(e) => setProductForm({ ...productForm, is_featured: e.target.checked })}
                  />
                  Featured
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <input
                    type="checkbox"
                    checked={productForm.is_active}
                    onChange={(e) => setProductForm({ ...productForm, is_active: e.target.checked })}
                  />
                  Active on Storefront
                </label>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-outline" onClick={() => setProductModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  {editingProductId ? 'Save Changes' : 'Create Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
