const API_BASE = '/api';

export function getStoredToken() {
  return (
    localStorage.getItem('pureglow_auth_token') ||
    localStorage.getItem('pureglow_admin_token')
  );
}

async function request(path, options = {}) {
  const token = getStoredToken();
  const isFormData = options.body instanceof FormData;

  const headers = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {})
  };

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  // Storefront
  getCategories: () => request('/categories'),
  getProducts: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request(`/products${suffix}`);
  },
  getProduct: (idOrSlug) => request(`/products/${idOrSlug}`),
  validatePromo: (code, subtotal) =>
    request('/promos/validate', {
      method: 'POST',
      body: JSON.stringify({ code, subtotal })
    }),
  sendCheckoutEmailOtp: (email) =>
    request('/orders/email-verification/send', {
      method: 'POST',
      body: JSON.stringify({ email })
    }),
  verifyCheckoutEmailOtp: (payload) =>
    request('/orders/email-verification/verify', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  getPaymentConfig: () => request('/orders/payment-config'),
  createRazorpayOrder: (payload) =>
    request('/orders/razorpay/order', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  checkout: (payload) =>
    request('/orders/checkout', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),

  // Unified Auth (Customer & Admin)
  login: (email, password) =>
    request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    }),
  registerCustomer: (payload) =>
    request('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  checkEmail: (email) =>
    request('/auth/check-email', {
      method: 'POST',
      body: JSON.stringify({ email })
    }),
  authMe: () => request('/auth/me'),
  getMyOrders: () => request('/auth/orders'),

  // Admin
  adminLogin: (email, password) =>
    request('/admin/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    }),
  adminMe: () => request('/admin/me'),
  updateAdminAccount: (payload) =>
    request('/admin/account', {
      method: 'PATCH',
      body: JSON.stringify(payload)
    }),
  getAdminDashboard: () => request('/admin/dashboard'),
  getAdminOrders: (statusOrFilters = 'all') => {
    const filters =
      typeof statusOrFilters === 'string' ? { status: statusOrFilters } : statusOrFilters || {};
    const qs = new URLSearchParams();
    if (filters.status) qs.set('status', filters.status);
    if (filters.search) qs.set('search', filters.search);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request(`/admin/orders${suffix}`);
  },
  getAdminOrderById: (id) => request(`/admin/orders/${id}`),
  sendOrderToWhatsApp: (id, phone = '') =>
    request(`/admin/orders/${id}/whatsapp`, {
      method: 'POST',
      body: JSON.stringify(phone ? { phone } : {})
    }),
  getAdminCustomers: (search = '') => {
    const suffix = search ? `?search=${encodeURIComponent(search)}` : '';
    return request(`/admin/customers${suffix}`);
  },
  getAdminCustomerOrders: (email) =>
    request(`/admin/customers/${encodeURIComponent(email)}/orders`),
  updateOrderStatus: (id, order_status) =>
    request(`/admin/orders/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ order_status })
    }),
  createProduct: (payload) =>
    request('/products', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  updateProduct: (id, payload) =>
    request(`/products/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload)
    }),
  patchInventory: (id, payload) =>
    request(`/products/${id}/inventory`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    }),
  deleteProduct: (id) =>
    request(`/products/${id}`, {
      method: 'DELETE'
    }),
  uploadProductImage: (file) => {
    const fd = new FormData();
    fd.append('image', file);
    return request('/products/upload', {
      method: 'POST',
      body: fd
    });
  },
  createCategory: (payload) =>
    request('/categories', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  getPromos: () => request('/promos'),
  createPromo: (payload) =>
    request('/promos', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  togglePromo: (id, is_active) =>
    request(`/promos/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ is_active })
    }),

  // Customer Care settings
  getCustomerCare: () => request('/settings/customer-care'),
  getAdminCustomerCare: () => request('/admin/customer-care'),
  updateCustomerCare: (payload) =>
    request('/admin/customer-care', {
      method: 'PATCH',
      body: JSON.stringify(payload)
    }),

  // WhatsApp auto-order alert settings
  getWhatsAppSettings: () => request('/admin/whatsapp-settings'),
  updateWhatsAppSettings: (payload) =>
    request('/admin/whatsapp-settings', {
      method: 'PATCH',
      body: JSON.stringify(payload)
    }),
  testWhatsAppAlert: (payload = {}) =>
    request('/admin/whatsapp-settings/test', {
      method: 'POST',
      body: JSON.stringify(payload)
    })
};
