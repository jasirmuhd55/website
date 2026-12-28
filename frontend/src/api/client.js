const API_BASE = '/api';

const SKIP_REFRESH_PATHS = new Set([
  '/auth/login',
  '/auth/otp/send',
  '/auth/otp/verify',
  '/auth/refresh',
  '/auth/logout',
  '/admin/login'
]);

let refreshInFlight = null;

async function refreshAccessCookie() {
  if (!refreshInFlight) {
    refreshInFlight = fetch(`${API_BASE}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' }
    })
      .then((res) => res.ok)
      .catch(() => false)
      .finally(() => {
        refreshInFlight = null;
      });
  }
  return refreshInFlight;
}

const TECHNICAL_ERROR_RE =
  /(prisma|mysql|sequelize|sql|econnrefused|econnreset|etimedout|enotfound|typeerror|referenceerror|syntaxerror|stack|node_modules|cannot read properties|undefined is not|query_engine|internal server|request failed \(\d+\))/i;

class ApiError extends Error {
  constructor(message, status = 0, code = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

function getFriendlyStatusMessage(status) {
  if (status === 400) return 'Please check your details and try again.';
  if (status === 401) return 'Please sign in to continue.';
  if (status === 403) return "You don't have permission to perform this action.";
  if (status === 404) return "We couldn't find what you were looking for.";
  if (status === 409) return 'This item was just updated. Please refresh and try again.';
  if (status === 429) return 'Too many attempts. Please wait a moment and try again.';
  if (status === 502 || status === 503 || status === 504) {
    return 'Service is temporarily unavailable. Please try again shortly.';
  }
  if (status >= 500) {
    return 'Something went wrong on our end. Please try again in a moment.';
  }
  return 'Unable to complete your request. Please try again.';
}

function sanitizeClientMessage(rawMessage, status) {
  const clean = typeof rawMessage === 'string' ? rawMessage.trim() : '';
  if (!clean) return getFriendlyStatusMessage(status);
  // Never surface raw server/DB/stack messages to end users on 5xx or if technical
  if (status >= 500 || TECHNICAL_ERROR_RE.test(clean)) {
    return getFriendlyStatusMessage(status);
  }
  return clean;
}

async function request(path, options = {}, _retried = false) {
  const isFormData = options.body instanceof FormData;

  const headers = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(options.headers || {})
  };

  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...options,
      credentials: 'include',
      headers
    });
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw err;
    }
    throw new ApiError(
      'Unable to connect right now. Please check your connection and try again.',
      0,
      'NETWORK_ERROR'
    );
  }

  if (res.status === 401 && !_retried && !SKIP_REFRESH_PATHS.has(path)) {
    const refreshed = await refreshAccessCookie();
    if (refreshed) {
      return request(path, options, true);
    }
  }

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await res.json().catch(() => ({}))
    : {};
  if (!res.ok) {
    const message = sanitizeClientMessage(data.error || data.message, res.status);
    throw new ApiError(message, res.status, data.code || null);
  }
  return data;
}

export const api = {
  // Storefront
  getCategories: () => request('/categories'),
  getProducts: (params = {}, fetchOptions = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request(`/products${suffix}`, fetchOptions);
  },
  getProduct: (idOrSlug) => request(`/products/${idOrSlug}`),
  validateCart: (items) =>
    request('/orders/cart/validate', {
      method: 'POST',
      body: JSON.stringify({
        items: items.map((i) => ({ productId: i.id, quantity: i.quantity }))
      })
    }),
  getPaymentConfig: () => request('/orders/payment-config'),
  createPaymentOrder: (payload) =>
    request('/payments/create-order', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  verifyPayment: (payload) =>
    request('/payments/verify', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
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

  // Unified Auth (Email OTP for customers, password for admin via HttpOnly cookies)
  login: (email, password) =>
    request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    }),
  sendLoginOtp: (email) =>
    request('/auth/otp/send', {
      method: 'POST',
      body: JSON.stringify({ email })
    }),
  verifyLoginOtp: (payload) =>
    request('/auth/otp/verify', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  logout: () =>
    request('/auth/logout', {
      method: 'POST'
    }),
  authMe: () => request('/auth/me'),
  updateProfile: (payload) =>
    request('/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload)
    }),
  getMyOrders: () => request('/auth/orders'),
  getMyOrderById: (id) => request(`/auth/orders/${id}`),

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

  // Customer Care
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
