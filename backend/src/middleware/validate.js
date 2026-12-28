const { z } = require('zod');
const net = require('net');

const CONTROL_CHARS_RE = /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g;

function cleanText(val) {
  return String(val ?? '')
    .replace(CONTROL_CHARS_RE, '')
    .trim();
}

function cleanString(minLen, maxLen, label) {
  return z.preprocess(
    (v) => (typeof v === 'string' || typeof v === 'number' ? cleanText(v) : v),
    z
      .string({ required_error: `${label} is required.` })
      .min(minLen, minLen === 1 ? `${label} is required.` : `${label} must be at least ${minLen} characters.`)
      .max(maxLen, `${label} must be at most ${maxLen} characters.`)
  );
}

function optionalCleanString(maxLen, label) {
  return z.preprocess(
    (v) => {
      if (v === undefined || v === null) return undefined;
      const cleaned = cleanText(v);
      return cleaned === '' ? null : cleaned;
    },
    z.string().max(maxLen, `${label} must be at most ${maxLen} characters.`).nullable().optional()
  );
}

const emailSchema = z.preprocess(
  (v) => (typeof v === 'string' ? cleanText(v).toLowerCase() : v),
  z
    .string({ required_error: 'Email address is required.' })
    .email('Please enter a valid email address.')
    .max(160, 'Email address is too long.')
);

const phoneSchema = z.preprocess(
  (v) => (typeof v === 'string' ? cleanText(v) : v),
  z
    .string({ required_error: 'Phone number is required.' })
    .min(7, 'Please enter a valid phone number.')
    .max(25, 'Phone number is too long.')
    .refine((val) => {
      const digits = val.replace(/\D/g, '');
      return digits.length >= 7 && digits.length <= 15 && /^[+\d\s().-]+$/.test(val);
    }, 'Please enter a valid phone number (7–15 digits).')
);

const optionalPhoneSchema = z.preprocess(
  (v) => {
    if (v === undefined || v === null) return null;
    const cleaned = cleanText(v);
    return cleaned === '' ? null : cleaned;
  },
  z
    .string()
    .max(25, 'Phone number is too long.')
    .refine((val) => {
      const digits = val.replace(/\D/g, '');
      return digits.length >= 7 && digits.length <= 15 && /^[+\d\s().-]+$/.test(val);
    }, 'Please enter a valid phone number (7–15 digits).')
    .nullable()
    .optional()
);

const strongPasswordSchema = z
  .string({ required_error: 'Password is required.' })
  .min(8, 'Password must be at least 8 characters long.')
  .max(128, 'Password must be 128 characters or fewer.')
  .refine(
    (val) => /[A-Z]/.test(val) && /[a-z]/.test(val) && /\d/.test(val),
    'Password must include at least one uppercase letter, one lowercase letter, and one number.'
  );

function isSafeImageUrl(val) {
  const s = cleanText(val);
  if (!s) return false;
  if (s.startsWith('/')) {
    return !s.startsWith('//');
  }
  try {
    const parsed = new URL(s);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function isPrivateOrLocalHostname(hostname) {
  const host = String(hostname || '').toLowerCase();
  if (!host || host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
    return true;
  }
  const ipType = net.isIP(host);
  if (ipType === 4) {
    const parts = host.split('.').map(Number);
    if (parts[0] === 10 || parts[0] === 127 || parts[0] === 0) return true;
    if (parts[0] === 169 && parts[1] === 254) return true;
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
    if (parts[0] === 192 && parts[1] === 168) return true;
  }
  if (ipType === 6) {
    if (host === '::1' || host.startsWith('fc') || host.startsWith('fd') || host.startsWith('fe80')) {
      return true;
    }
  }
  return false;
}

function isSafeWebhookUrl(val) {
  const s = cleanText(val);
  if (!s) return true;
  try {
    const parsed = new URL(s);
    if (parsed.protocol !== 'https:' && (process.env.NODE_ENV === 'production' || parsed.protocol !== 'http:')) {
      return false;
    }
    return !isPrivateOrLocalHostname(parsed.hostname);
  } catch {
    return false;
  }
}

const cartItemSchema = z.object({
  productId: z.coerce.number().int().positive('Invalid product ID.'),
  variantId: z.coerce.number().int().positive().optional(),
  quantity: z.coerce
    .number()
    .int('Item quantity must be a whole number.')
    .min(1, 'Quantity must be at least 1.')
    .max(99, 'Maximum quantity per item is 99.')
});

const shippingSchema = z.object({
  customer_name: cleanString(2, 160, 'Full name'),
  customer_email: emailSchema,
  customer_phone: phoneSchema,
  address_line1: cleanString(3, 255, 'Street address'),
  address_line2: optionalCleanString(255, 'Apartment / Landmark'),
  city: cleanString(2, 100, 'City'),
  state: cleanString(2, 100, 'State / Province'),
  postal_code: z.preprocess(
    (v) => (typeof v === 'string' || typeof v === 'number' ? cleanText(v) : v),
    z
      .string({ required_error: 'Postal / ZIP code is required.' })
      .min(3, 'Please enter a valid postal / ZIP code.')
      .max(20, 'Postal / ZIP code is too long.')
      .regex(/^[A-Za-z0-9\s-]+$/, 'Please enter a valid postal / ZIP code.')
  ),
  country: optionalCleanString(100, 'Country'),
  delivery_notes: optionalCleanString(500, 'Delivery notes')
});

const schemas = {
  login: z.object({
    email: emailSchema,
    password: z.string({ required_error: 'Password is required.' }).min(1, 'Password is required.').max(128)
  }),

  otpSend: z.object({
    email: emailSchema
  }),

  otpVerify: z.object({
    verificationId: z.coerce.number().int().positive('Verification session is required.'),
    email: emailSchema,
    code: z.preprocess(
      (v) => cleanText(v),
      z.string().regex(/^\d{6}$/, 'Please enter the 6-digit login code.')
    )
  }),

  customerProfileUpdate: z.object({
    name: cleanString(2, 120, 'Full name'),
    phone: optionalPhoneSchema,
    address_line1: optionalCleanString(255, 'Street address'),
    address_line2: optionalCleanString(255, 'Apartment / Landmark'),
    city: optionalCleanString(100, 'City'),
    state: optionalCleanString(100, 'State / Province'),
    postal_code: z.preprocess(
      (v) => {
        if (v === undefined || v === null) return null;
        const cleaned = cleanText(v);
        return cleaned === '' ? null : cleaned;
      },
      z
        .string()
        .min(3, 'Please enter a valid postal / ZIP code.')
        .max(20, 'Postal / ZIP code is too long.')
        .regex(/^[A-Za-z0-9\s-]+$/, 'Please enter a valid postal / ZIP code.')
        .nullable()
        .optional()
    ),
    country: optionalCleanString(100, 'Country')
  }),

  cartValidate: z.object({
    items: z.array(cartItemSchema).max(50, 'Too many items in cart.')
  }),

  razorpayOrder: z.object({
    items: z.array(cartItemSchema).min(1, 'Your shopping bag is empty.').max(50),
    shipping: shippingSchema
  }),

  razorpayVerify: z.object({
    razorpay_order_id: cleanString(1, 120, 'Razorpay order ID'),
    razorpay_payment_id: cleanString(1, 120, 'Razorpay payment ID'),
    razorpay_signature: cleanString(1, 256, 'Razorpay signature')
  }),

  checkout: z.object({
    items: z.array(cartItemSchema).min(1, 'Your shopping bag is empty.').max(50),
    shipping: shippingSchema,
    payment: z.object({
      method: z.enum(['razorpay', 'card', 'upi', 'wallet'], {
        errorMap: () => ({ message: 'Please choose a valid online payment method.' })
      }),
      razorpay_order_id: optionalCleanString(120, 'Razorpay order ID'),
      razorpay_payment_id: optionalCleanString(120, 'Razorpay payment ID'),
      razorpay_signature: optionalCleanString(256, 'Razorpay signature'),
      cardHolder: optionalCleanString(120, 'Cardholder name'),
      cardNumber: optionalCleanString(32, 'Card number'),
      expiry: optionalCleanString(10, 'Expiry'),
      cvv: optionalCleanString(6, 'CVV'),
      upiId: optionalCleanString(120, 'UPI ID')
    })
  }),

  adminAccountUpdate: z.object({
    currentPassword: z.string({ required_error: 'Current password is required.' }).min(1).max(128),
    newEmail: emailSchema.optional(),
    newPassword: strongPasswordSchema.optional()
  }),

  orderStatus: z.object({
    order_status: z.enum(['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'], {
      errorMap: () => ({ message: 'Invalid order status.' })
    })
  }),

  customerCare: z.object({
    email: emailSchema,
    phone: phoneSchema
  }),

  whatsappSettings: z.object({
    autoEnabled: z.boolean().optional(),
    adminNumber: z.preprocess((v) => (v === undefined ? '' : cleanText(v)), z.string().max(25)).optional(),
    provider: z.enum(['auto', 'cloud_api', 'callmebot', 'webhook', 'link']).optional(),
    phoneNumberId: z.preprocess((v) => (v === undefined ? '' : cleanText(v)), z.string().max(120)).optional(),
    webhookUrl: z.preprocess(
      (v) => (v === undefined ? '' : cleanText(v)),
      z
        .string()
        .max(500)
        .refine(isSafeWebhookUrl, 'Webhook URL must be a valid public HTTP(S) URL.')
    ).optional(),
    accessToken: z.string().max(1000).optional(),
    callmebotApiKey: z.string().max(500).optional(),
    webhookToken: z.string().max(1000).optional(),
    clearAccessToken: z.boolean().optional(),
    clearCallmebotApiKey: z.boolean().optional(),
    clearWebhookToken: z.boolean().optional()
  }),

  productCreate: z.object({
    category_id: z.coerce.number().int().positive('Category is required.'),
    name: cleanString(2, 180, 'Product name'),
    sku: optionalCleanString(64, 'SKU'),
    short_description: optionalCleanString(255, 'Short description'),
    description: optionalCleanString(5000, 'Description'),
    ingredients: optionalCleanString(2000, 'Ingredients'),
    size_label: optionalCleanString(60, 'Size / Variant label'),
    price: z.coerce.number().min(0, 'Price must be a valid non-negative number.').max(1000000),
    compare_at_price: z.preprocess(
      (v) => (v === '' || v === null || v === undefined ? null : Number(v)),
      z.number().min(0).max(1000000).nullable().optional()
    ),
    stock_quantity: z.coerce.number().int().min(0).max(1000000).default(0),
    image_url: z.preprocess(
      (v) => (v === undefined || v === null || cleanText(v) === '' ? '/images/prod-radiant-serum.jpg' : cleanText(v)),
      z.string().max(500).refine(isSafeImageUrl, 'Invalid image URL.')
    ),
    rating: z.coerce.number().min(0).max(5).optional(),
    review_count: z.coerce.number().int().min(0).max(1000000).optional(),
    is_best_seller: z.union([z.boolean(), z.number()]).optional(),
    is_featured: z.union([z.boolean(), z.number()]).optional(),
    is_active: z.union([z.boolean(), z.number()]).optional()
  }),

  productUpdate: z.object({
    category_id: z.coerce.number().int().positive().optional(),
    name: cleanString(2, 180, 'Product name').optional(),
    sku: optionalCleanString(64, 'SKU'),
    short_description: optionalCleanString(255, 'Short description'),
    description: optionalCleanString(5000, 'Description'),
    ingredients: optionalCleanString(2000, 'Ingredients'),
    size_label: optionalCleanString(60, 'Size / Variant label'),
    price: z.coerce.number().min(0, 'Price must be a valid non-negative number.').max(1000000).optional(),
    compare_at_price: z.preprocess(
      (v) => (v === '' || v === null ? null : v === undefined ? undefined : Number(v)),
      z.number().min(0).max(1000000).nullable().optional()
    ),
    stock_quantity: z.coerce.number().int().min(0).max(1000000).optional(),
    image_url: z.preprocess(
      (v) => (v === undefined ? undefined : cleanText(v)),
      z.string().max(500).refine(isSafeImageUrl, 'Invalid image URL.').optional()
    ),
    rating: z.coerce.number().min(0).max(5).optional(),
    is_best_seller: z.union([z.boolean(), z.number()]).optional(),
    is_featured: z.union([z.boolean(), z.number()]).optional(),
    is_active: z.union([z.boolean(), z.number()]).optional()
  }),

  inventoryPatch: z.object({
    price: z.coerce.number().min(0, 'Invalid price.').max(1000000).optional(),
    compare_at_price: z.preprocess(
      (v) => (v === '' || v === null ? null : v === undefined ? undefined : Number(v)),
      z.number().min(0).max(1000000).nullable().optional()
    ),
    stock_quantity: z.coerce.number().int().min(0).max(1000000).optional(),
    is_active: z.union([z.boolean(), z.number()]).optional()
  }),

  categoryCreate: z.object({
    name: cleanString(2, 100, 'Category name'),
    description: optionalCleanString(255, 'Description'),
    image_url: z.preprocess(
      (v) => (v === undefined || v === null || cleanText(v) === '' ? '/images/cat-skincare.jpg' : cleanText(v)),
      z.string().max(500).refine(isSafeImageUrl, 'Invalid image URL.')
    ),
    sort_order: z.coerce.number().int().min(0).max(10000).optional()
  }),

  categoryUpdate: z.object({
    name: cleanString(2, 100, 'Category name').optional(),
    description: optionalCleanString(255, 'Description'),
    image_url: z.preprocess(
      (v) => (v === undefined ? undefined : cleanText(v)),
      z.string().max(500).refine(isSafeImageUrl, 'Invalid image URL.').optional()
    ),
    sort_order: z.coerce.number().int().min(0).max(10000).optional()
  })
};

function validateBody(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body || {});
    if (!result.success) {
      const firstIssue = result.error.issues?.[0];
      return res.status(400).json({
        error: firstIssue?.message || 'Invalid request payload.'
      });
    }
    req.body = result.data;
    return next();
  };
}

module.exports = {
  cleanText,
  schemas,
  validateBody
};
