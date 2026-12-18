import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import {
  AlertTriangle,
  Bell,
  Calendar,
  Check,
  Copy,
  CreditCard,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  Flower2,
  Headphones,
  IndianRupee,
  KeyRound,
  Layers,
  LayoutDashboard,
  LogOut,
  Mail,
  MapPin,
  Menu,
  MessageCircle,
  Package,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Trash2,
  Upload,
  User,
  Users,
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
  const { admin, loading: authLoading, logout, updateSession } = useAuth();

  const [tab, setTab] = useState('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [productSearch, setProductSearch] = useState('');
  const [highlightedOrderId, setHighlightedOrderId] = useState(null);
  const [dashboard, setDashboard] = useState(null);
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [orders, setOrders] = useState([]);
  const [customers, setCustomers] = useState([]);

  const [orderStatusFilter, setOrderStatusFilter] = useState('all');
  const [orderSearch, setOrderSearch] = useState('');
  const [customerSearch, setCustomerSearch] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState(null);

  const [selectedOrder, setSelectedOrder] = useState(null);
  const [loadingOrderDetail, setLoadingOrderDetail] = useState(false);
  const [selectedCustomerDetail, setSelectedCustomerDetail] = useState(null);
  const [loadingCustomerDetail, setLoadingCustomerDetail] = useState(false);
  const [sendingWhatsAppId, setSendingWhatsAppId] = useState(null);
  const [whatsappTargetPhone, setWhatsappTargetPhone] = useState('');
  const knownOrderCountRef = useRef(null);

  const [inlineDrafts, setInlineDrafts] = useState({});
  const [savingRowId, setSavingRowId] = useState(null);
  const [toast, setToast] = useState({ type: '', text: '' });

  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProductId, setEditingProductId] = useState(null);
  const [productForm, setProductForm] = useState(EMPTY_PRODUCT);
  const [uploadingImage, setUploadingImage] = useState(false);

  const [newCategory, setNewCategory] = useState({
    name: '',
    description: '',
    image_url: '/images/cat-skincare.jpg'
  });

  const [accountForm, setAccountForm] = useState({
    currentPassword: '',
    newEmail: '',
    newPassword: '',
    confirmPassword: ''
  });
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [savingAccount, setSavingAccount] = useState(false);

  const [customerCareForm, setCustomerCareForm] = useState({
    email: '',
    phone: ''
  });
  const [savingCustomerCare, setSavingCustomerCare] = useState(false);

  const [whatsappForm, setWhatsappForm] = useState({
    autoEnabled: true,
    adminNumber: '',
    provider: 'auto',
    phoneNumberId: '',
    accessToken: '',
    callmebotApiKey: '',
    webhookUrl: '',
    webhookToken: '',
    hasAccessToken: false,
    hasCallmebotApiKey: false,
    hasWebhookToken: false
  });
  const [savingWhatsapp, setSavingWhatsapp] = useState(false);
  const [testingWhatsapp, setTestingWhatsapp] = useState(false);
  const [newOrderBanner, setNewOrderBanner] = useState(null);

  const notify = (text, type = 'success') => {
    setToast({ text, type });
    setTimeout(() => setToast({ type: '', text: '' }), 4000);
  };

  const loadAllAdminData = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setRefreshing(true);
    try {
      const [dashRes, prodRes, catRes, ordRes, custRes] = await Promise.all([
        api.getAdminDashboard(),
        api.getProducts({ includeInactive: '1' }),
        api.getCategories(),
        api.getAdminOrders({ status: orderStatusFilter, search: orderSearch }),
        api.getAdminCustomers(customerSearch)
      ]);

      const nextTotalOrders = dashRes?.stats?.total_orders ?? 0;
      if (
        silent &&
        knownOrderCountRef.current !== null &&
        nextTotalOrders > knownOrderCountRef.current
      ) {
        const diff = nextTotalOrders - knownOrderCountRef.current;
        const latestOrder = (ordRes.orders || [])[0] || (dashRes.recentOrders || [])[0] || null;
        if (latestOrder) {
          setNewOrderBanner({
            id: latestOrder.id,
            order_number: latestOrder.order_number,
            customer_name: latestOrder.customer_name,
            total_amount: latestOrder.total_amount,
            count: diff
          });
        }
        notify(`${diff} new customer order${diff > 1 ? 's' : ''} received!`);
      }
      knownOrderCountRef.current = nextTotalOrders;

      setDashboard(dashRes);
      setProducts(prodRes.products || []);
      setCategories(catRes.categories || []);
      setOrders(ordRes.orders || []);
      setCustomers(custRes.customers || []);
      setLastSyncedAt(new Date());

      if (!silent) {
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
      }
    } catch (err) {
      if (!silent) notify(err.message, 'error');
    } finally {
      if (!silent) setRefreshing(false);
    }
  }, [orderStatusFilter, orderSearch, customerSearch]);

  useEffect(() => {
    if (admin) {
      setAccountForm((prev) => ({ ...prev, newEmail: admin.email || '' }));
      loadAllAdminData();
    }
  }, [admin, loadAllAdminData]);

  useEffect(() => {
    if (!admin) return;
    api
      .getAdminCustomerCare()
      .then((res) => {
        if (res?.customerCare) {
          setCustomerCareForm({
            email: res.customerCare.email || '',
            phone: res.customerCare.phone || ''
          });
        }
      })
      .catch(() => {});

    api
      .getWhatsAppSettings()
      .then((res) => {
        if (res?.settings) {
          setWhatsappForm((prev) => ({
            ...prev,
            autoEnabled: res.settings.autoEnabled !== false,
            adminNumber: res.settings.adminNumber || '',
            provider: res.settings.provider || 'auto',
            phoneNumberId: res.settings.phoneNumberId || '',
            webhookUrl: res.settings.webhookUrl || '',
            hasAccessToken: Boolean(res.settings.hasAccessToken),
            hasCallmebotApiKey: Boolean(res.settings.hasCallmebotApiKey),
            hasWebhookToken: Boolean(res.settings.hasWebhookToken),
            accessToken: '',
            callmebotApiKey: '',
            webhookToken: ''
          }));
        }
      })
      .catch(() => {});
  }, [admin]);

  // Poll every 15 seconds so newly completed customer orders appear automatically
  useEffect(() => {
    if (!admin) return undefined;
    const timer = setInterval(() => {
      loadAllAdminData({ silent: true });
    }, 15000);
    return () => clearInterval(timer);
  }, [admin, loadAllAdminData]);

  const openOrderDetail = async (orderId) => {
    setLoadingOrderDetail(true);
    try {
      const res = await api.getAdminOrderById(orderId);
      setSelectedOrder(res.order);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setLoadingOrderDetail(false);
    }
  };

  const openCustomerDetail = async (email) => {
    setLoadingCustomerDetail(true);
    try {
      const res = await api.getAdminCustomerOrders(email);
      setSelectedCustomerDetail(res);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setLoadingCustomerDetail(false);
    }
  };

  const handleSendWhatsApp = async (orderId, phoneOverride = '') => {
    if (sendingWhatsAppId === orderId) return;
    setSendingWhatsAppId(orderId);
    try {
      const res = await api.sendOrderToWhatsApp(orderId, phoneOverride.trim());
      if (res.delivered) {
        notify(`Order details sent to WhatsApp (${res.recipient || res.mode}).`);
      } else if (res.whatsappUrl) {
        window.open(res.whatsappUrl, '_blank', 'noopener,noreferrer');
        notify('Opened WhatsApp with formatted order details.');
      }
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSendingWhatsAppId(null);
    }
  };

  const handleCopyWhatsAppSummary = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      notify('Formatted WhatsApp order summary copied.');
    } catch {
      notify('Unable to copy automatically. Please copy from WhatsApp preview.', 'error');
    }
  };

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
      if (selectedOrder && selectedOrder.id === orderId) {
        const res = await api.getAdminOrderById(orderId);
        setSelectedOrder(res.order);
      }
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

  const handleUpdateAccount = async (e) => {
    e.preventDefault();
    const cleanEmail = accountForm.newEmail.trim().toLowerCase();
    const emailChanged = Boolean(cleanEmail && cleanEmail !== (admin.email || '').toLowerCase());
    const passwordChanged = Boolean(accountForm.newPassword);

    if (!accountForm.currentPassword) {
      notify('Please enter your current password to confirm changes.', 'error');
      return;
    }

    if (!emailChanged && !passwordChanged) {
      notify('Enter a new email address or a new password to update.', 'error');
      return;
    }

    if (passwordChanged) {
      if (accountForm.newPassword.length < 8 ||
          !/[A-Z]/.test(accountForm.newPassword) ||
          !/[a-z]/.test(accountForm.newPassword) ||
          !/\d/.test(accountForm.newPassword)) {
        notify(
          'New password must be at least 8 characters and include uppercase, lowercase, and a number.',
          'error'
        );
        return;
      }
      if (accountForm.newPassword !== accountForm.confirmPassword) {
        notify('New password and confirmation do not match.', 'error');
        return;
      }
    }

    setSavingAccount(true);
    try {
      const payload = {
        currentPassword: accountForm.currentPassword,
        ...(emailChanged ? { newEmail: cleanEmail } : {}),
        ...(passwordChanged ? { newPassword: accountForm.newPassword } : {})
      };
      const res = await api.updateAdminAccount(payload);
      updateSession(res.user || res.admin);
      setAccountForm({
        currentPassword: '',
        newEmail: (res.user || res.admin)?.email || cleanEmail,
        newPassword: '',
        confirmPassword: ''
      });
      notify(res.message || 'Admin credentials updated successfully.');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSavingAccount(false);
    }
  };

  const handleUpdateCustomerCare = async (e) => {
    e.preventDefault();
    const cleanEmail = customerCareForm.email.trim();
    const cleanPhone = customerCareForm.phone.trim();
    if (!cleanEmail || !cleanPhone) {
      notify('Please enter both a customer care email and phone number.', 'error');
      return;
    }

    setSavingCustomerCare(true);
    try {
      const res = await api.updateCustomerCare({ email: cleanEmail, phone: cleanPhone });
      if (res?.customerCare) {
        setCustomerCareForm({
          email: res.customerCare.email,
          phone: res.customerCare.phone
        });
        window.dispatchEvent(
          new CustomEvent('pureglow:customer-care-updated', { detail: res.customerCare })
        );
      }
      notify(res?.message || 'Customer care contact updated.');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSavingCustomerCare(false);
    }
  };

  const handleSaveWhatsAppSettings = async (e) => {
    e.preventDefault();
    setSavingWhatsapp(true);
    try {
      const payload = {
        autoEnabled: whatsappForm.autoEnabled,
        adminNumber: whatsappForm.adminNumber,
        provider: whatsappForm.provider,
        phoneNumberId: whatsappForm.phoneNumberId,
        webhookUrl: whatsappForm.webhookUrl,
        ...(whatsappForm.accessToken.trim() ? { accessToken: whatsappForm.accessToken.trim() } : {}),
        ...(whatsappForm.callmebotApiKey.trim()
          ? { callmebotApiKey: whatsappForm.callmebotApiKey.trim() }
          : {}),
        ...(whatsappForm.webhookToken.trim() ? { webhookToken: whatsappForm.webhookToken.trim() } : {})
      };
      const res = await api.updateWhatsAppSettings(payload);
      if (res?.settings) {
        setWhatsappForm((prev) => ({
          ...prev,
          autoEnabled: res.settings.autoEnabled !== false,
          adminNumber: res.settings.adminNumber || '',
          provider: res.settings.provider || 'auto',
          phoneNumberId: res.settings.phoneNumberId || '',
          webhookUrl: res.settings.webhookUrl || '',
          hasAccessToken: Boolean(res.settings.hasAccessToken),
          hasCallmebotApiKey: Boolean(res.settings.hasCallmebotApiKey),
          hasWebhookToken: Boolean(res.settings.hasWebhookToken),
          accessToken: '',
          callmebotApiKey: '',
          webhookToken: ''
        }));
      }
      notify(res?.message || 'WhatsApp order alert settings saved.');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSavingWhatsapp(false);
    }
  };

  const handleTestWhatsAppAlert = async () => {
    setTestingWhatsapp(true);
    try {
      const res = await api.testWhatsAppAlert({ adminNumber: whatsappForm.adminNumber });
      if (res.delivered) {
        notify(`Test alert sent to WhatsApp via ${res.mode} (${res.recipient || 'configured target'})!`);
      } else if (res.whatsappUrl) {
        window.open(res.whatsappUrl, '_blank', 'noopener,noreferrer');
        notify('Opened WhatsApp test link. Add a CallMeBot, Cloud API, or Webhook key for background auto-delivery.');
      }
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setTestingWhatsapp(false);
    }
  };

  const stats = dashboard?.stats || {};

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good Morning';
    if (hour < 17) return 'Good Afternoon';
    return 'Good Evening';
  };

  const adminDisplayName = admin?.name || 'PureGlow Admin';
  const adminInitials = adminDisplayName
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'PG';

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'products', label: 'Products & Stock', icon: Package, count: products.length },
    { id: 'orders', label: 'Customer Orders', icon: ShoppingCart, count: orders.length },
    { id: 'customers', label: 'Customers', icon: Users, count: customers.length },
    { id: 'categories', label: 'Categories', icon: Layers, count: categories.length },
    { id: 'customer-care', label: 'Customer Care', icon: Headphones },
    { id: 'whatsapp', label: 'WhatsApp Alerts', icon: MessageCircle },
    { id: 'account', label: 'Account & Security', icon: ShieldCheck }
  ];

  const activeNavItem = navItems.find((item) => item.id === tab) || navItems[0];

  const filteredProducts = products.filter((p) => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      String(p.name || '').toLowerCase().includes(q) ||
      String(p.sku || '').toLowerCase().includes(q) ||
      String(p.category_name || '').toLowerCase().includes(q)
    );
  });

  const lowStockProducts = [...products]
    .filter((p) => Number(p.stock_quantity) <= 10)
    .sort((a, b) => Number(a.stock_quantity) - Number(b.stock_quantity));

  const recentOrdersPreview = (orders.length > 0 ? orders : dashboard?.recentOrders || []).slice(0, 6);

  const today = new Date();
  const currentMonthLabel = today.toLocaleString('en-US', { month: 'short', year: 'numeric' });
  const weekDays = [-2, -1, 0, 1, 2].map((offset) => {
    const d = new Date(today);
    d.setDate(today.getDate() + offset);
    return {
      key: d.toISOString().slice(0, 10),
      dayName: d.toLocaleString('en-US', { weekday: 'short' }),
      dayNum: d.getDate(),
      isToday: offset === 0
    };
  });

  const topSearchValue =
    tab === 'orders'
      ? orderSearch
      : tab === 'customers'
      ? customerSearch
      : productSearch;

  const topSearchPlaceholder =
    tab === 'orders'
      ? 'Search order #, customer, email...'
      : tab === 'customers'
      ? 'Search customer name, email, phone...'
      : 'Search products, SKU, category...';

  const handleTopSearchChange = (value) => {
    if (tab === 'orders') {
      setOrderSearch(value);
    } else if (tab === 'customers') {
      setCustomerSearch(value);
    } else {
      setProductSearch(value);
    }
  };

  const handleTopSearchSubmit = (e) => {
    e.preventDefault();
    if (tab === 'dashboard' && productSearch.trim()) {
      setTab('products');
    }
  };

  const selectSidebarTab = (nextTab) => {
    setTab(nextTab);
    setSidebarOpen(false);
  };

  const showRightPanel = tab === 'dashboard';

  return (
    <div className={`admin-shell ${showRightPanel ? '' : 'admin-shell-no-right'}`}>
      <div
        className={`admin-sidebar-backdrop ${sidebarOpen ? 'open' : ''}`}
        onClick={() => setSidebarOpen(false)}
      />

      {/* Left Sidebar Navigation */}
      <aside className={`admin-sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div>
          <div className="admin-sidebar-brand">
            <span className="admin-sidebar-logo">
              <Flower2 size={19} strokeWidth={2} />
            </span>
            <div>
              <div className="admin-sidebar-title">PureGlow</div>
              <div className="admin-sidebar-sub">Admin Console</div>
            </div>
          </div>

          <nav className="admin-nav-list" aria-label="Admin sections">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`admin-nav-item ${isActive ? 'active' : ''}`}
                  onClick={() => selectSidebarTab(item.id)}
                >
                  <span className="admin-nav-item-left">
                    <Icon size={17} />
                    <span>{item.label}</span>
                  </span>
                  {typeof item.count === 'number' && (
                    <span className="admin-nav-badge">{item.count}</span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="admin-sidebar-footer">
          <Link to="/" className="admin-sidebar-action">
            <ExternalLink size={16} />
            <span>View Storefront</span>
          </Link>
          <button type="button" className="admin-sidebar-action danger" onClick={logout}>
            <LogOut size={16} />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Center Main Workspace */}
      <main className="admin-main">
        {/* Top Action Bar */}
        <div className="admin-topbar">
          <div className="admin-topbar-left">
            <button
              type="button"
              className="admin-mobile-toggle"
              onClick={() => setSidebarOpen((v) => !v)}
              aria-label="Toggle admin menu"
            >
              <Menu size={19} />
            </button>

            <form onSubmit={handleTopSearchSubmit} className="admin-search-box">
              <input
                type="text"
                placeholder={topSearchPlaceholder}
                value={topSearchValue}
                onChange={(e) => handleTopSearchChange(e.target.value)}
              />
              <Search size={16} className="admin-search-icon" />
            </form>
          </div>

          <div className="admin-topbar-actions">
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => loadAllAdminData()}
              disabled={refreshing}
              title={lastSyncedAt ? `Last synced ${lastSyncedAt.toLocaleTimeString()}` : 'Refresh data'}
            >
              <RefreshCw size={14} /> {refreshing ? 'Syncing...' : 'Refresh'}
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={openCreateModal}>
              <Plus size={15} /> Add New Product
            </button>
            {!showRightPanel && (
              <div className="admin-profile-chip" style={{ marginLeft: 4 }}>
                <div style={{ fontSize: 12.5, lineHeight: 1.2 }}>
                  <div style={{ fontWeight: 700 }}>{adminDisplayName}</div>
                  <div style={{ color: 'var(--pg-muted)', fontSize: 11 }}>{admin.email}</div>
                </div>
                <div className="admin-avatar-circle" style={{ width: 34, height: 34, fontSize: 12 }}>
                  {adminInitials}
                </div>
              </div>
            )}
          </div>
        </div>

        {tab !== 'dashboard' && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
            <div>
              <span style={{ fontSize: 11.5, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--pg-sage)', fontWeight: 700 }}>
                PureGlow Store Management
              </span>
              <h1 className="font-serif" style={{ fontSize: 32, margin: 0, lineHeight: 1.15 }}>
                {activeNavItem.label}
              </h1>
            </div>
            {lastSyncedAt && (
              <span style={{ fontSize: 12, color: 'var(--pg-muted)' }}>
                Auto-sync · {lastSyncedAt.toLocaleTimeString()}
              </span>
            )}
          </div>
        )}

        {toast.text && (
          <div className={`alert-box ${toast.type === 'error' ? 'alert-error' : 'alert-success'}`} style={{ marginBottom: 0 }}>
            {toast.text}
          </div>
        )}

        {newOrderBanner && (
          <div
            style={{
              padding: '12px 16px',
              borderRadius: 14,
              background: '#eef6f0',
              border: '1px solid #b7d7c0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 10
            }}
          >
            <div style={{ fontSize: 13.5, color: '#1b6e3a' }}>
              <strong>New Order Received:</strong> {newOrderBanner.order_number} · {newOrderBanner.customer_name} (₹
              {Number(newOrderBanner.total_amount || 0).toFixed(2)})
            </div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                style={{ background: '#1b6e3a', borderColor: '#1b6e3a' }}
                onClick={() => handleSendWhatsApp(newOrderBanner.id)}
                disabled={sendingWhatsAppId === newOrderBanner.id}
              >
                <MessageCircle size={14} /> Send / Open in WhatsApp
              </button>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => openOrderDetail(newOrderBanner.id)}
              >
                <Eye size={14} /> View Order
              </button>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setNewOrderBanner(null)}
                aria-label="Dismiss new order alert"
              >
                <X size={15} />
              </button>
            </div>
          </div>
        )}

        {/* DASHBOARD OVERVIEW TAB */}
        {tab === 'dashboard' && (
          <>
            {/* Welcome Hero Banner */}
            <section className="admin-hero-banner">
              <div style={{ position: 'relative', zIndex: 1, maxWidth: 460 }}>
                <h1 className="font-serif" style={{ fontSize: 32, margin: '0 0 6px', lineHeight: 1.12 }}>
                  {getGreeting()}, {adminDisplayName}
                </h1>
                <p style={{ margin: '0 0 16px', fontSize: 13.5, color: 'rgba(255, 255, 255, 0.86)', lineHeight: 1.5 }}>
                  You have <strong>{stats.total_orders || 0}</strong> total orders and{' '}
                  <strong>{stats.low_stock_count || 0}</strong> low-stock product alerts to review today.
                </p>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-sm"
                    style={{ background: '#ffffff', color: 'var(--pg-olive-deep)', fontWeight: 700 }}
                    onClick={() => setTab('orders')}
                  >
                    Review Orders
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    style={{ background: 'rgba(255,255,255,0.16)', color: '#fff', border: '1px solid rgba(255,255,255,0.28)' }}
                    onClick={() => setTab('products')}
                  >
                    Manage Stock
                  </button>
                </div>
              </div>
              <div className="admin-hero-art" aria-hidden="true">
                <Sparkles size={44} strokeWidth={1.6} />
              </div>
            </section>

            {/* Quick Store Overview Row */}
            <section>
              <div className="admin-section-head">
                <h2 className="admin-section-title">Store Overview</h2>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setTab('products')}>
                  View All
                </button>
              </div>
              <div className="admin-overview-grid">
                <button type="button" className="admin-overview-card" onClick={() => setTab('orders')}>
                  <span className="admin-overview-icon" style={{ background: '#333824' }}>
                    <IndianRupee size={20} />
                  </span>
                  <div className="admin-overview-value">₹{Number(stats.total_revenue || 0).toFixed(0)}</div>
                  <div className="admin-overview-label">Total Revenue</div>
                </button>

                <button type="button" className="admin-overview-card" onClick={() => setTab('orders')}>
                  <span className="admin-overview-icon" style={{ background: '#c87d54' }}>
                    <ShoppingCart size={20} />
                  </span>
                  <div className="admin-overview-value">{stats.total_orders || 0}</div>
                  <div className="admin-overview-label">Customer Orders</div>
                </button>

                <button type="button" className="admin-overview-card" onClick={() => setTab('products')}>
                  <span className="admin-overview-icon" style={{ background: '#5b7247' }}>
                    <Package size={20} />
                  </span>
                  <div className="admin-overview-value">{stats.active_products || 0}</div>
                  <div className="admin-overview-label">{stats.total_units || 0} Units in Stock</div>
                </button>

                <button type="button" className="admin-overview-card" onClick={() => setTab('customers')}>
                  <span className="admin-overview-icon" style={{ background: '#4f7a96' }}>
                    <Users size={20} />
                  </span>
                  <div className="admin-overview-value">{customers.length}</div>
                  <div className="admin-overview-label">Customers</div>
                </button>

                <button type="button" className="admin-overview-card" onClick={() => setTab('products')}>
                  <span className="admin-overview-icon" style={{ background: stats.low_stock_count ? '#b45309' : '#636852' }}>
                    <AlertTriangle size={20} />
                  </span>
                  <div className="admin-overview-value">{stats.low_stock_count || 0}</div>
                  <div className="admin-overview-label">Low Stock (&le;10)</div>
                </button>
              </div>
            </section>

            {/* Recent Orders Progress Table */}
            <section className="admin-card">
              <div className="admin-section-head">
                <h2 className="admin-section-title">Order Fulfillment Progress</h2>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => setTab('orders')}>
                  View All
                </button>
              </div>

              <div className="data-table-wrap" style={{ border: 'none' }}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Customer</th>
                      <th>Order #</th>
                      <th>Total</th>
                      <th>Status</th>
                      <th style={{ textAlign: 'right' }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentOrdersPreview.length === 0 ? (
                      <tr>
                        <td colSpan={5} style={{ textAlign: 'center', padding: 28, color: 'var(--pg-muted)' }}>
                          No orders placed yet.
                        </td>
                      </tr>
                    ) : (
                      recentOrdersPreview.map((ord, idx) => {
                        const isHighlighted =
                          highlightedOrderId === ord.id || (highlightedOrderId === null && idx === 1);
                        return (
                          <tr
                            key={ord.id}
                            className={`admin-table-row-clickable ${isHighlighted ? 'admin-table-row-highlight' : ''}`}
                            onClick={() => setHighlightedOrderId(ord.id)}
                          >
                            <td>
                              <strong>{ord.customer_name}</strong>
                              <div style={{ fontSize: 11.5, opacity: isHighlighted ? 0.85 : 0.7 }}>
                                {ord.customer_email}
                              </div>
                            </td>
                            <td style={{ fontWeight: 600 }}>{ord.order_number}</td>
                            <td>
                              <strong>₹{Number(ord.total_amount || 0).toFixed(2)}</strong>
                            </td>
                            <td>
                              <span
                                className={`status-badge status-${ord.order_status}`}
                                style={
                                  isHighlighted
                                    ? { background: 'rgba(255,255,255,0.2)', color: '#fff' }
                                    : undefined
                                }
                              >
                                {ord.order_status}
                              </span>
                            </td>
                            <td style={{ textAlign: 'right' }}>
                              <button
                                type="button"
                                className="btn btn-outline btn-sm"
                                style={
                                  isHighlighted
                                    ? { borderColor: 'rgba(255,255,255,0.45)', background: 'transparent' }
                                    : undefined
                                }
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openOrderDetail(ord.id);
                                }}
                              >
                                <Eye size={14} /> View
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}

        {/* PRODUCTS & INVENTORY TAB */}
        {tab === 'products' && (
          <div className="data-table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Category</th>
                  <th>Price (₹)</th>
                  <th>Original (₹)</th>
                  <th>Quantity (Stock)</th>
                  <th>Visible</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredProducts.length === 0 ? (
                  <tr>
                    <td colSpan={7} style={{ textAlign: 'center', padding: 28, color: 'var(--pg-muted)' }}>
                      No products match &ldquo;{productSearch}&rdquo;.
                    </td>
                  </tr>
                ) : (
                  filteredProducts.map((p) => {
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
                })
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* ORDERS TAB */}
        {tab === 'orders' && (
          <div>
            <div className="catalog-toolbar" style={{ marginBottom: 14, gap: 12 }}>
              <div className="filter-pills">
                {[
                  { key: 'all', label: 'All' },
                  { key: 'confirmed', label: 'Confirmed' },
                  { key: 'processing', label: 'Processing' },
                  { key: 'shipped', label: 'Shipped' },
                  { key: 'delivered', label: 'Delivered' },
                  { key: 'cancelled', label: 'Cancelled' }
                ].map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    className={`filter-pill ${orderStatusFilter === f.key ? 'active' : ''}`}
                    onClick={() => setOrderStatusFilter(f.key)}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <div style={{ position: 'relative' }}>
                  <Search
                    size={15}
                    style={{
                      position: 'absolute',
                      left: 11,
                      top: '50%',
                      transform: 'translateY(-50%)',
                      color: 'var(--pg-muted)'
                    }}
                  />
                  <input
                    className="input-control"
                    placeholder="Search order #, name, email, phone..."
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                    style={{ paddingLeft: 34, width: 250 }}
                  />
                </div>

                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => loadAllAdminData()}
                  disabled={refreshing}
                >
                  <RefreshCw size={14} /> {refreshing ? 'Refreshing...' : 'Refresh'}
                </button>
                {lastSyncedAt && (
                  <span style={{ fontSize: 12, color: 'var(--pg-muted)' }}>
                    Auto-sync · {lastSyncedAt.toLocaleTimeString()}
                  </span>
                )}
              </div>
            </div>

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
                    <th>Details</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.length === 0 ? (
                    <tr>
                      <td colSpan={7} style={{ textAlign: 'center', padding: 32, color: 'var(--pg-muted)' }}>
                        No customer orders match your current filter.
                      </td>
                    </tr>
                  ) : (
                    orders.map((ord) => (
                      <tr key={ord.id}>
                        <td>
                          <button
                            type="button"
                            onClick={() => openOrderDetail(ord.id)}
                            style={{
                              background: 'none',
                              border: 'none',
                              padding: 0,
                              cursor: 'pointer',
                              fontWeight: 700,
                              color: 'var(--pg-olive-deep)',
                              textDecoration: 'underline'
                            }}
                          >
                            {ord.order_number}
                          </button>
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
                              {it.product_name} × <strong>{it.quantity}</strong>{' '}
                              <span style={{ color: 'var(--pg-muted)' }}>
                                (₹{Number(it.line_total).toFixed(2)})
                              </span>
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
                          <strong>₹{Number(ord.total_amount).toFixed(2)}</strong>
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
                        <td>
                          <div style={{ display: 'flex', gap: 6 }}>
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => openOrderDetail(ord.id)}
                              disabled={loadingOrderDetail}
                              title="View full order details"
                            >
                              <Eye size={14} /> View
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => handleSendWhatsApp(ord.id)}
                              disabled={sendingWhatsAppId === ord.id}
                              title="Send order details to WhatsApp"
                              style={{ color: '#1b6e3a', borderColor: '#b7d7c0' }}
                            >
                              <MessageCircle size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* CUSTOMERS TAB */}
        {tab === 'customers' && (
          <div>
            <div className="catalog-toolbar" style={{ marginBottom: 14, gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Users size={18} color="var(--pg-sage)" />
                <span style={{ fontSize: 14, color: 'var(--pg-muted)' }}>
                  Registered customers and guest buyers grouped by verified checkout email.
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ position: 'relative' }}>
                  <Search
                    size={15}
                    style={{
                      position: 'absolute',
                      left: 11,
                      top: '50%',
                      transform: 'translateY(-50%)',
                      color: 'var(--pg-muted)'
                    }}
                  />
                  <input
                    className="input-control"
                    placeholder="Search customer name, email, phone..."
                    value={customerSearch}
                    onChange={(e) => setCustomerSearch(e.target.value)}
                    style={{ paddingLeft: 34, width: 260 }}
                  />
                </div>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => loadAllAdminData()}
                  disabled={refreshing}
                >
                  <RefreshCw size={14} /> Refresh
                </button>
              </div>
            </div>

            <div className="data-table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Customer</th>
                    <th>Account</th>
                    <th>Phone</th>
                    <th>Latest Shipping Address</th>
                    <th>Orders</th>
                    <th>Total Spent</th>
                    <th>Last Order</th>
                    <th>History</th>
                  </tr>
                </thead>
                <tbody>
                  {customers.length === 0 ? (
                    <tr>
                      <td colSpan={8} style={{ textAlign: 'center', padding: 32, color: 'var(--pg-muted)' }}>
                        No customers found.
                      </td>
                    </tr>
                  ) : (
                    customers.map((cust) => (
                      <tr key={cust.email}>
                        <td>
                          <strong>{cust.name}</strong>
                          <div style={{ fontSize: 12, color: 'var(--pg-muted)' }}>{cust.email}</div>
                        </td>
                        <td>
                          <span
                            className={`status-badge ${
                              cust.is_registered ? 'status-confirmed' : 'status-pending'
                            }`}
                          >
                            {cust.is_registered ? 'Registered' : 'Guest'}
                          </span>
                        </td>
                        <td>{cust.phone || '—'}</td>
                        <td style={{ maxWidth: 250, fontSize: 12.5 }}>{cust.latest_address || '—'}</td>
                        <td>
                          <strong>{cust.order_count}</strong>
                        </td>
                        <td>
                          <strong>₹{Number(cust.total_spent || 0).toFixed(2)}</strong>
                        </td>
                        <td style={{ fontSize: 12, color: 'var(--pg-muted)' }}>
                          {cust.last_order_at ? new Date(cust.last_order_at).toLocaleDateString() : '—'}
                        </td>
                        <td>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => openCustomerDetail(cust.email)}
                            disabled={loadingCustomerDetail}
                          >
                            <Eye size={14} /> Details
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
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

        {/* CUSTOMER CARE CONTACT TAB */}
        {tab === 'customer-care' && (
          <div className="split-layout">
            <form onSubmit={handleUpdateCustomerCare} className="panel-card">
              <h3 className="font-serif" style={{ fontSize: 24, margin: '0 0 6px', display: 'flex', alignItems: 'center', gap: 8 }}>
                <Headphones size={20} /> Customer Care Contact Details
              </h3>
              <p style={{ margin: '0 0 18px', fontSize: 13.5, color: 'var(--pg-muted)' }}>
                Update the support email address and phone number displayed inside the storefront footer&apos;s Customer Care section. Changes take effect immediately.
              </p>

              <div className="field-group">
                <label>Customer Care Email *</label>
                <div style={{ position: 'relative' }}>
                  <Mail
                    size={15}
                    style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--pg-muted)' }}
                  />
                  <input
                    type="email"
                    className="input-control"
                    required
                    placeholder="care@pureglow.com"
                    value={customerCareForm.email}
                    onChange={(e) => setCustomerCareForm({ ...customerCareForm, email: e.target.value })}
                    style={{ paddingLeft: 36 }}
                  />
                </div>
              </div>

              <div className="field-group">
                <label>Customer Care Phone Number *</label>
                <div style={{ position: 'relative' }}>
                  <Phone
                    size={15}
                    style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--pg-muted)' }}
                  />
                  <input
                    type="tel"
                    className="input-control"
                    required
                    placeholder="+91 98765 43210"
                    value={customerCareForm.phone}
                    onChange={(e) => setCustomerCareForm({ ...customerCareForm, phone: e.target.value })}
                    style={{ paddingLeft: 36 }}
                  />
                </div>
              </div>

              <button type="submit" className="btn btn-primary btn-sm" disabled={savingCustomerCare}>
                <Check size={15} /> {savingCustomerCare ? 'Saving...' : 'Save Customer Care Details'}
              </button>
            </form>

            <div className="panel-card" style={{ alignSelf: 'start' }}>
              <h3 className="font-serif" style={{ fontSize: 22, margin: '0 0 12px', display: 'flex', alignItems: 'center', gap: 8 }}>
                <Headphones size={18} style={{ color: 'var(--pg-sage)' }} /> Storefront Preview
              </h3>
              <p style={{ margin: '0 0 14px', fontSize: 13.5, color: 'var(--pg-muted)' }}>
                This contact info appears directly under <strong>Customer Care</strong> in the website footer:
              </p>
              <div style={{ background: 'var(--pg-cream)', border: '1px solid var(--pg-border)', borderRadius: 12, padding: 16 }}>
                <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 10 }}>Customer Care</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 13.5, color: 'var(--pg-muted)' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    <Mail size={14} /> {customerCareForm.email || 'care@pureglow.com'}
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    <Phone size={14} /> {customerCareForm.phone || '+91 98765 43210'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* WHATSAPP AUTO-ALERTS TAB */}
        {tab === 'whatsapp' && (
          <div className="split-layout">
            <form onSubmit={handleSaveWhatsAppSettings} className="panel-card">
              <h3 className="font-serif" style={{ fontSize: 24, margin: '0 0 6px', display: 'flex', alignItems: 'center', gap: 8 }}>
                <MessageCircle size={20} color="#1b6e3a" /> Automatic WhatsApp Order Alerts
              </h3>
              <p style={{ margin: '0 0 18px', fontSize: 13.5, color: 'var(--pg-muted)' }}>
                Automatically send full order details (customer info, delivery address, items, payment &amp; total) to your WhatsApp whenever a customer completes checkout.
              </p>

              <label style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16, fontSize: 14, fontWeight: 600 }}>
                <input
                  type="checkbox"
                  checked={whatsappForm.autoEnabled}
                  onChange={(e) => setWhatsappForm({ ...whatsappForm, autoEnabled: e.target.checked })}
                />
                Automatically send every new order to Admin WhatsApp
              </label>

              <div className="field-group">
                <label>Admin WhatsApp Number (with country code, no +) *</label>
                <input
                  type="text"
                  className="input-control"
                  placeholder="919876543210"
                  value={whatsappForm.adminNumber}
                  onChange={(e) => setWhatsappForm({ ...whatsappForm, adminNumber: e.target.value })}
                />
              </div>

              <div className="field-group">
                <label>Delivery Method</label>
                <select
                  className="select-control"
                  value={whatsappForm.provider}
                  onChange={(e) => setWhatsappForm({ ...whatsappForm, provider: e.target.value })}
                >
                  <option value="auto">Auto (Cloud API → Webhook → CallMeBot → Link)</option>
                  <option value="callmebot">CallMeBot (Free Personal WhatsApp)</option>
                  <option value="cloud_api">Meta WhatsApp Cloud API</option>
                  <option value="webhook">Custom Webhook (Twilio / n8n / WATI)</option>
                  <option value="link">Manual WhatsApp Link Only</option>
                </select>
              </div>

              {(whatsappForm.provider === 'auto' || whatsappForm.provider === 'callmebot') && (
                <div className="field-group">
                  <label>
                    CallMeBot API Key {whatsappForm.hasCallmebotApiKey && <span style={{ color: 'var(--pg-success)' }}>(Saved)</span>}
                  </label>
                  <input
                    type="password"
                    className="input-control"
                    placeholder={whatsappForm.hasCallmebotApiKey ? 'Saved — enter new key to replace' : 'Paste CallMeBot apikey'}
                    value={whatsappForm.callmebotApiKey}
                    onChange={(e) => setWhatsappForm({ ...whatsappForm, callmebotApiKey: e.target.value })}
                  />
                </div>
              )}

              {(whatsappForm.provider === 'auto' || whatsappForm.provider === 'cloud_api') && (
                <div className="form-grid-2">
                  <div className="field-group">
                    <label>Meta Phone Number ID</label>
                    <input
                      type="text"
                      className="input-control"
                      placeholder="e.g. 123456789012345"
                      value={whatsappForm.phoneNumberId}
                      onChange={(e) => setWhatsappForm({ ...whatsappForm, phoneNumberId: e.target.value })}
                    />
                  </div>
                  <div className="field-group">
                    <label>
                      Meta Access Token {whatsappForm.hasAccessToken && <span style={{ color: 'var(--pg-success)' }}>(Saved)</span>}
                    </label>
                    <input
                      type="password"
                      className="input-control"
                      placeholder={whatsappForm.hasAccessToken ? 'Saved — enter new token to replace' : 'Bearer access token'}
                      value={whatsappForm.accessToken}
                      onChange={(e) => setWhatsappForm({ ...whatsappForm, accessToken: e.target.value })}
                    />
                  </div>
                </div>
              )}

              {(whatsappForm.provider === 'auto' || whatsappForm.provider === 'webhook') && (
                <div className="form-grid-2">
                  <div className="field-group">
                    <label>Webhook URL</label>
                    <input
                      type="url"
                      className="input-control"
                      placeholder="https://your-webhook-url"
                      value={whatsappForm.webhookUrl}
                      onChange={(e) => setWhatsappForm({ ...whatsappForm, webhookUrl: e.target.value })}
                    />
                  </div>
                  <div className="field-group">
                    <label>
                      Webhook Bearer Token {whatsappForm.hasWebhookToken && <span style={{ color: 'var(--pg-success)' }}>(Saved)</span>}
                    </label>
                    <input
                      type="password"
                      className="input-control"
                      placeholder={whatsappForm.hasWebhookToken ? 'Saved — enter new token to replace' : 'Optional bearer token'}
                      value={whatsappForm.webhookToken}
                      onChange={(e) => setWhatsappForm({ ...whatsappForm, webhookToken: e.target.value })}
                    />
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 8 }}>
                <button type="submit" className="btn btn-primary btn-sm" disabled={savingWhatsapp}>
                  <Check size={15} /> {savingWhatsapp ? 'Saving...' : 'Save WhatsApp Settings'}
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={handleTestWhatsAppAlert}
                  disabled={testingWhatsapp}
                >
                  <MessageCircle size={15} /> {testingWhatsapp ? 'Testing...' : 'Send Test Alert'}
                </button>
              </div>
            </form>

            <div className="panel-card" style={{ alignSelf: 'start' }}>
              <h3 className="font-serif" style={{ fontSize: 22, margin: '0 0 12px', display: 'flex', alignItems: 'center', gap: 8 }}>
                <MessageCircle size={18} color="#1b6e3a" /> Quick Setup Guide
              </h3>
              <div style={{ fontSize: 13.5, lineHeight: 1.65, color: 'var(--pg-muted)', display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div>
                  <strong>Option 1 — CallMeBot (Fastest for Personal WhatsApp):</strong>
                  <ol style={{ margin: '6px 0 0', paddingLeft: 18 }}>
                    <li>Save <code>+34 644 71 81 99</code> in your phone contacts.</li>
                    <li>Send <code>I allow callmebot to send me messages</code> to that number on WhatsApp.</li>
                    <li>Paste the API key it replies with into <strong>CallMeBot API Key</strong>, enter your WhatsApp number (e.g. <code>919876543210</code>), and click <strong>Save WhatsApp Settings</strong>.</li>
                  </ol>
                </div>
                <div>
                  <strong>Option 2 — Meta WhatsApp Cloud API:</strong>
                  <p style={{ margin: '4px 0 0' }}>
                    Enter your WhatsApp Business <strong>Phone Number ID</strong> and <strong>Access Token</strong> (or set them in <code>backend/.env</code>).
                  </p>
                </div>
                <div>
                  <strong>Option 3 — Webhook (Twilio / n8n / WATI):</strong>
                  <p style={{ margin: '4px 0 0' }}>
                    Every new order automatically posts JSON containing <code>to</code>, <code>message</code>, <code>orderNumber</code>, and full <code>order</code> details to your Webhook URL.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ACCOUNT & SECURITY TAB */}
        {tab === 'account' && (
          <div className="split-layout">
            <form onSubmit={handleUpdateAccount} className="panel-card">
              <h3 className="font-serif" style={{ fontSize: 24, margin: '0 0 6px', display: 'flex', alignItems: 'center', gap: 8 }}>
                <KeyRound size={20} /> Update Admin Email &amp; Password
              </h3>
              <p style={{ margin: '0 0 18px', fontSize: 13.5, color: 'var(--pg-muted)' }}>
                For your security, your current password is required. Saving changes will refresh this session and sign out any other active admin sessions.
              </p>

              <div className="field-group">
                <label>Current Password *</label>
                <div style={{ position: 'relative' }}>
                  <input
                    type={showCurrentPassword ? 'text' : 'password'}
                    className="input-control"
                    required
                    autoComplete="current-password"
                    placeholder="Enter current password"
                    value={accountForm.currentPassword}
                    onChange={(e) => setAccountForm({ ...accountForm, currentPassword: e.target.value })}
                    style={{ paddingRight: 40 }}
                  />
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => setShowCurrentPassword((v) => !v)}
                    aria-label={showCurrentPassword ? 'Hide current password' : 'Show current password'}
                    style={{ position: 'absolute', right: 6, top: '50%', transform: 'translateY(-50%)' }}
                  >
                    {showCurrentPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <div className="field-group">
                <label>Admin Email Address</label>
                <input
                  type="email"
                  className="input-control"
                  required
                  autoComplete="email"
                  value={accountForm.newEmail}
                  onChange={(e) => setAccountForm({ ...accountForm, newEmail: e.target.value })}
                />
              </div>

              <div className="form-grid-2">
                <div className="field-group">
                  <label>New Password (Optional)</label>
                  <div style={{ position: 'relative' }}>
                    <input
                      type={showNewPassword ? 'text' : 'password'}
                      className="input-control"
                      autoComplete="new-password"
                      placeholder="Leave blank to keep current"
                      value={accountForm.newPassword}
                      onChange={(e) => setAccountForm({ ...accountForm, newPassword: e.target.value })}
                      style={{ paddingRight: 40 }}
                    />
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => setShowNewPassword((v) => !v)}
                      aria-label={showNewPassword ? 'Hide new password' : 'Show new password'}
                      style={{ position: 'absolute', right: 6, top: '50%', transform: 'translateY(-50%)' }}
                    >
                      {showNewPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                <div className="field-group">
                  <label>Confirm New Password</label>
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    className="input-control"
                    autoComplete="new-password"
                    placeholder="Re-enter new password"
                    value={accountForm.confirmPassword}
                    onChange={(e) => setAccountForm({ ...accountForm, confirmPassword: e.target.value })}
                  />
                </div>
              </div>

              <p style={{ margin: '0 0 18px', fontSize: 12.5, color: 'var(--pg-muted)' }}>
                Password policy: at least 8 characters with uppercase, lowercase, and a number.
              </p>

              <button type="submit" className="btn btn-primary btn-sm" disabled={savingAccount}>
                <Check size={15} /> {savingAccount ? 'Updating...' : 'Save Admin Credentials'}
              </button>
            </form>

            <div className="panel-card" style={{ alignSelf: 'start' }}>
              <h3 className="font-serif" style={{ fontSize: 22, margin: '0 0 12px', display: 'flex', alignItems: 'center', gap: 8 }}>
                <ShieldCheck size={20} style={{ color: 'var(--pg-sage)' }} /> Security Notes
              </h3>
              <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13.5, lineHeight: 1.7, color: 'var(--pg-muted)' }}>
                <li><strong>Current admin email:</strong> {admin.email}</li>
                <li><strong>Session revocation:</strong> Every update increments your token version so older browser sessions are logged out automatically.</li>
                <li><strong>Email uniqueness:</strong> Admin emails cannot overlap with existing customer accounts.</li>
                <li><strong>Seed config:</strong> Changes made here are stored in MySQL and will not be overwritten by <code>backend/.env</code> on server restart.</li>
              </ul>
            </div>
          </div>
        )}
      </main>

      {/* Right Summary & Activity Panel (shown on Dashboard Overview) */}
      {showRightPanel && (
        <aside className="admin-right-panel">
          <div className="admin-profile-bar">
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setTab('account')}
                title="Account & Security Settings"
                aria-label="Account Settings"
              >
                <Settings size={17} />
              </button>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setTab('orders')}
                title="View Customer Orders"
                aria-label="Order Alerts"
              >
                <Bell size={17} />
                {newOrderBanner && <span className="badge-count">!</span>}
              </button>
            </div>

            <div className="admin-profile-chip">
              <div style={{ fontSize: 12.5, lineHeight: 1.25 }}>
                <div style={{ fontWeight: 700 }}>{adminDisplayName}</div>
                <div style={{ color: 'var(--pg-muted)', fontSize: 11 }}>{admin.email}</div>
              </div>
              <div className="admin-avatar-circle">{adminInitials}</div>
            </div>
          </div>

          {/* Schedule / Store Activity Calendar Strip */}
          <div>
            <div className="admin-section-head">
              <h3 className="admin-section-title" style={{ fontSize: 14.5 }}>Store Calendar</h3>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  fontSize: 11.5,
                  padding: '4px 9px',
                  borderRadius: 8,
                  background: '#f7f3ed',
                  color: 'var(--pg-olive-deep)',
                  fontWeight: 600
                }}
              >
                <Calendar size={13} /> {currentMonthLabel}
              </span>
            </div>
            <div className="admin-week-strip">
              {weekDays.map((d) => (
                <div key={d.key} className={`admin-day-pill ${d.isToday ? 'today' : ''}`}>
                  <span>{d.dayName}</span>
                  <strong>{d.dayNum}</strong>
                </div>
              ))}
            </div>
          </div>

          {/* Recent Customer Orders */}
          <div>
            <div className="admin-section-head">
              <h3 className="admin-section-title" style={{ fontSize: 14.5 }}>Recent Orders</h3>
              <button type="button" className="text-link-btn" style={{ fontSize: 12 }} onClick={() => setTab('orders')}>
                View All
              </button>
            </div>
            <div className="admin-mini-list">
              {recentOrdersPreview.length === 0 ? (
                <div style={{ fontSize: 12.5, color: 'var(--pg-muted)' }}>No orders yet.</div>
              ) : (
                recentOrdersPreview.slice(0, 5).map((ord) => {
                  const initials = String(ord.customer_name || 'PG')
                    .split(/\s+/)
                    .slice(0, 2)
                    .map((n) => n[0]?.toUpperCase() || '')
                    .join('');
                  return (
                    <div key={ord.id} className="admin-mini-row">
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                        <span className="admin-mini-avatar">{initials || 'PG'}</span>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: 13, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {ord.customer_name}
                          </div>
                          <div style={{ fontSize: 11, color: 'var(--pg-muted)' }}>
                            {ord.order_number} · ₹{Number(ord.total_amount || 0).toFixed(0)}
                          </div>
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                        <button
                          type="button"
                          className="icon-btn"
                          style={{ width: 30, height: 30 }}
                          onClick={() => openOrderDetail(ord.id)}
                          title="View order"
                        >
                          <Eye size={14} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn"
                          style={{
                            width: 30,
                            height: 30,
                            color: '#1b6e3a',
                            opacity: sendingWhatsAppId === ord.id ? 0.5 : 1,
                            cursor: sendingWhatsAppId === ord.id ? 'wait' : 'pointer'
                          }}
                          disabled={sendingWhatsAppId === ord.id}
                          onClick={() => handleSendWhatsApp(ord.id)}
                          title="Send on WhatsApp"
                        >
                          <MessageCircle size={14} />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Low Stock / Restock Queue */}
          <div>
            <div className="admin-section-head">
              <h3 className="admin-section-title" style={{ fontSize: 14.5 }}>Low Stock Alerts</h3>
              <button type="button" className="text-link-btn" style={{ fontSize: 12 }} onClick={() => setTab('products')}>
                View All
              </button>
            </div>
            {lowStockProducts.length === 0 ? (
              <div style={{ fontSize: 12.5, color: 'var(--pg-success)', background: '#e9f5ed', padding: '10px 12px', borderRadius: 10 }}>
                All products are well stocked!
              </div>
            ) : (
              <div className="admin-restock-grid">
                {lowStockProducts.slice(0, 3).map((p) => (
                  <div key={p.id} className="admin-restock-card">
                    <img
                      src={p.image_url}
                      alt={p.name}
                      style={{ width: 38, height: 38, borderRadius: '50%', objectFit: 'cover' }}
                    />
                    <div
                      style={{
                        fontSize: 11.5,
                        fontWeight: 700,
                        lineHeight: 1.2,
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden'
                      }}
                    >
                      {p.name}
                    </div>
                    <div style={{ fontSize: 10.5, color: '#b45309', fontWeight: 700 }}>
                      {p.stock_quantity} left
                    </div>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      style={{ padding: '4px 8px', fontSize: 10.5, width: '100%', justifyContent: 'center' }}
                      onClick={() => openEditModal(p)}
                    >
                      Restock
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>
      )}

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
                  <label>Selling Price (₹) *</label>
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
                  <label>Original Compare-At Price (₹)</label>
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

      {/* Order Details Modal */}
      {selectedOrder && (
        <div className="overlay-center" onClick={() => setSelectedOrder(null)}>
          <div
            className="modal-card"
            style={{ maxWidth: 820, padding: 28, maxHeight: '92vh', overflowY: 'auto' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                gap: 12,
                marginBottom: 18
              }}
            >
              <div>
                <div style={{ fontSize: 12, textTransform: 'uppercase', color: 'var(--pg-sage)', fontWeight: 700 }}>
                  Order Details
                </div>
                <h2 className="font-serif" style={{ margin: '2px 0 4px', fontSize: 30 }}>
                  {selectedOrder.order_number}
                </h2>
                <div style={{ fontSize: 12.5, color: 'var(--pg-muted)' }}>
                  Placed: {new Date(selectedOrder.created_at).toLocaleString()} · Updated:{' '}
                  {new Date(selectedOrder.updated_at).toLocaleString()}
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <select
                  className="select-control"
                  value={selectedOrder.order_status}
                  onChange={(e) => handleOrderStatusChange(selectedOrder.id, e.target.value)}
                  style={{ padding: '6px 10px', fontSize: 13 }}
                >
                  <option value="pending">Pending</option>
                  <option value="confirmed">Confirmed</option>
                  <option value="processing">Processing</option>
                  <option value="shipped">Shipped</option>
                  <option value="delivered">Delivered</option>
                  <option value="cancelled">Cancelled (Restores Stock)</option>
                </select>
                <button className="icon-btn" onClick={() => setSelectedOrder(null)}>
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="form-grid-2" style={{ marginBottom: 20 }}>
              {/* Customer & Delivery Info */}
              <div style={{ background: 'var(--pg-cream)', borderRadius: 12, padding: 16 }}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: 8
                  }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: 13.5 }}>
                    <User size={15} /> Customer &amp; Shipping
                  </span>
                  <span
                    className={`status-badge ${
                      selectedOrder.customer_profile?.is_registered ? 'status-confirmed' : 'status-pending'
                    }`}
                  >
                    {selectedOrder.customer_profile?.is_registered ? 'Registered' : 'Guest'}
                  </span>
                </div>
                <div style={{ fontSize: 13.5, lineHeight: 1.6 }}>
                  <strong>{selectedOrder.customer_name}</strong>
                  <br />
                  {selectedOrder.customer_email}
                  <br />
                  {selectedOrder.customer_phone}
                  <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px solid var(--pg-border)' }}>
                    <MapPin size={13} style={{ display: 'inline', marginRight: 4 }} />
                    {selectedOrder.address_line1}
                    {selectedOrder.address_line2 ? `, ${selectedOrder.address_line2}` : ''},{' '}
                    {selectedOrder.city}, {selectedOrder.state} {selectedOrder.postal_code},{' '}
                    {selectedOrder.country}
                  </div>
                  {selectedOrder.delivery_notes && (
                    <div style={{ marginTop: 6, fontSize: 12.5, color: 'var(--pg-muted)' }}>
                      <strong>Delivery Notes:</strong> {selectedOrder.delivery_notes}
                    </div>
                  )}
                  {selectedOrder.customer_profile && (
                    <div
                      style={{
                        marginTop: 10,
                        paddingTop: 8,
                        borderTop: '1px solid var(--pg-border)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        fontSize: 12.5
                      }}
                    >
                      <span>
                        {selectedOrder.customer_profile.total_orders} order(s) · ₹
                        {Number(selectedOrder.customer_profile.lifetime_spend || 0).toFixed(2)} spent
                      </span>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => {
                          const email = selectedOrder.customer_email;
                          setSelectedOrder(null);
                          openCustomerDetail(email);
                        }}
                      >
                        Customer History
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Payment & Totals */}
              <div style={{ background: 'var(--pg-cream)', borderRadius: 12, padding: 16 }}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: 8
                  }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: 13.5 }}>
                    <CreditCard size={15} /> Payment &amp; Totals
                  </span>
                  <span className={`status-badge status-${selectedOrder.payment_status}`}>
                    {selectedOrder.payment_status}
                  </span>
                </div>
                <div style={{ fontSize: 13.5, lineHeight: 1.65 }}>
                  <div>
                    Method: <strong>{selectedOrder.payment_method?.toUpperCase() || 'CARD'}</strong>
                    {selectedOrder.card_last4
                      ? ` (${selectedOrder.card_brand} •••• ${selectedOrder.card_last4})`
                      : selectedOrder.upi_id
                      ? ` (${selectedOrder.upi_id})`
                      : ''}
                  </div>
                  <div>Txn ID: {selectedOrder.transaction_id || '—'}</div>
                  {selectedOrder.paid_at && (
                    <div style={{ fontSize: 12, color: 'var(--pg-muted)' }}>
                      Paid at: {new Date(selectedOrder.paid_at).toLocaleString()}
                    </div>
                  )}

                  <div
                    style={{
                      marginTop: 10,
                      paddingTop: 8,
                      borderTop: '1px solid var(--pg-border)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 4
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: 'var(--pg-muted)' }}>Subtotal</span>
                      <span>₹{Number(selectedOrder.subtotal).toFixed(2)}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: 'var(--pg-muted)' }}>Shipping</span>
                      <span>
                        {Number(selectedOrder.shipping_amount) === 0
                          ? 'Free'
                          : `₹${Number(selectedOrder.shipping_amount).toFixed(2)}`}
                      </span>
                    </div>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontWeight: 700,
                        fontSize: 15,
                        paddingTop: 4,
                        borderTop: '1px solid var(--pg-border)'
                      }}
                    >
                      <span>Total Paid</span>
                      <span>₹{Number(selectedOrder.total_amount).toFixed(2)}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Order Items Breakdown */}
            <h3 className="font-serif" style={{ fontSize: 22, margin: '0 0 10px' }}>
              Ordered Items ({selectedOrder.items?.length || 0})
            </h3>
            <div className="data-table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>SKU / Size</th>
                    <th>Unit Price</th>
                    <th>Qty</th>
                    <th>Line Total</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedOrder.items?.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          {item.product_image && (
                            <img
                              src={item.product_image}
                              alt={item.product_name}
                              style={{ width: 40, height: 40, borderRadius: 8, objectFit: 'cover' }}
                            />
                          )}
                          <strong>{item.product_name}</strong>
                        </div>
                      </td>
                      <td style={{ fontSize: 12.5, color: 'var(--pg-muted)' }}>
                        {item.sku || '—'}
                        {item.size_label ? ` · ${item.size_label}` : ''}
                      </td>
                      <td>₹{Number(item.unit_price).toFixed(2)}</td>
                      <td>
                        <strong>{item.quantity}</strong>
                      </td>
                      <td>
                        <strong>₹{Number(item.line_total).toFixed(2)}</strong>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* WhatsApp Order Notification & Sharing */}
            <div
              style={{
                marginTop: 18,
                padding: 16,
                borderRadius: 12,
                background: '#eef6f0',
                border: '1px solid #b7d7c0',
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: 14, color: '#1b6e3a' }}>
                  <MessageCircle size={16} /> WhatsApp Order Details
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--pg-muted)', marginTop: 2 }}>
                  Send this order summary to your admin WhatsApp (uses your configured Admin WhatsApp Alerts number by default, or enter another number below).
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <input
                  className="input-control"
                  placeholder="Optional # e.g. 919876543210"
                  value={whatsappTargetPhone}
                  onChange={(e) => setWhatsappTargetPhone(e.target.value)}
                  style={{ width: 205, padding: '7px 10px', fontSize: 13 }}
                />
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => handleSendWhatsApp(selectedOrder.id, whatsappTargetPhone)}
                  disabled={sendingWhatsAppId === selectedOrder.id}
                  style={{ background: '#1b6e3a', borderColor: '#1b6e3a' }}
                >
                  <MessageCircle size={14} />
                  {sendingWhatsAppId === selectedOrder.id ? 'Sending...' : 'Send to WhatsApp'}
                </button>
                {selectedOrder.whatsapp_message && (
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => handleCopyWhatsAppSummary(selectedOrder.whatsapp_message)}
                  >
                    <Copy size={14} /> Copy Text
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Customer Details & Order History Modal */}
      {selectedCustomerDetail && (
        <div className="overlay-center" onClick={() => setSelectedCustomerDetail(null)}>
          <div
            className="modal-card"
            style={{ maxWidth: 800, padding: 28, maxHeight: '92vh', overflowY: 'auto' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 }}>
              <div>
                <div style={{ fontSize: 12, textTransform: 'uppercase', color: 'var(--pg-sage)', fontWeight: 700 }}>
                  Customer Details
                </div>
                <h2 className="font-serif" style={{ margin: '2px 0 4px', fontSize: 28 }}>
                  {selectedCustomerDetail.customer.name}
                </h2>
                <div style={{ fontSize: 13.5, color: 'var(--pg-muted)' }}>
                  {selectedCustomerDetail.customer.email}
                  {selectedCustomerDetail.customer.phone ? ` · ${selectedCustomerDetail.customer.phone}` : ''}
                </div>
              </div>
              <button className="icon-btn" onClick={() => setSelectedCustomerDetail(null)}>
                <X size={18} />
              </button>
            </div>

            <div className="kpi-grid" style={{ marginBottom: 18 }}>
              <div className="kpi-card">
                <div style={{ fontSize: 12, color: 'var(--pg-sage)' }}>Account Type</div>
                <div style={{ fontSize: 20, fontWeight: 700, marginTop: 4 }}>
                  {selectedCustomerDetail.customer.is_registered ? 'Registered Customer' : 'Guest Buyer'}
                </div>
              </div>
              <div className="kpi-card">
                <div style={{ fontSize: 12, color: 'var(--pg-sage)' }}>Total Orders</div>
                <div style={{ fontSize: 24, fontWeight: 700, marginTop: 4 }}>
                  {selectedCustomerDetail.customer.order_count}
                </div>
              </div>
              <div className="kpi-card">
                <div style={{ fontSize: 12, color: 'var(--pg-sage)' }}>Total Spent</div>
                <div style={{ fontSize: 24, fontWeight: 700, marginTop: 4 }}>
                  ₹{Number(selectedCustomerDetail.customer.total_spent || 0).toFixed(2)}
                </div>
              </div>
            </div>

            {selectedCustomerDetail.customer.latest_address && (
              <div style={{ background: 'var(--pg-cream)', borderRadius: 10, padding: 12, marginBottom: 18, fontSize: 13.5 }}>
                <strong>Latest Delivery Address:</strong> {selectedCustomerDetail.customer.latest_address}
              </div>
            )}

            <h3 className="font-serif" style={{ fontSize: 22, margin: '0 0 10px' }}>
              Order History ({selectedCustomerDetail.orders?.length || 0})
            </h3>
            <div className="data-table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Order #</th>
                    <th>Date</th>
                    <th>Items</th>
                    <th>Total</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedCustomerDetail.orders?.length === 0 ? (
                    <tr>
                      <td colSpan={6} style={{ textAlign: 'center', padding: 24, color: 'var(--pg-muted)' }}>
                        This customer has not placed any orders yet.
                      </td>
                    </tr>
                  ) : (
                    selectedCustomerDetail.orders?.map((ord) => (
                      <tr key={ord.id}>
                        <td>
                          <strong>{ord.order_number}</strong>
                        </td>
                        <td style={{ fontSize: 12.5 }}>{new Date(ord.created_at).toLocaleString()}</td>
                        <td style={{ fontSize: 12.5 }}>
                          {ord.items?.map((it) => `${it.product_name} × ${it.quantity}`).join(', ')}
                        </td>
                        <td>
                          <strong>₹{Number(ord.total_amount).toFixed(2)}</strong>
                        </td>
                        <td>
                          <span className={`status-badge status-${ord.order_status}`}>{ord.order_status}</span>
                        </td>
                        <td>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => {
                              setSelectedCustomerDetail(null);
                              openOrderDetail(ord.id);
                            }}
                          >
                            <Eye size={14} /> View Order
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

          </div>
        </div>
      )}
    </div>
  );
}
