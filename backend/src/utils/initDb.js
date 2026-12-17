const bcrypt = require('bcryptjs');
const { prisma } = require('../config/db');
const SiteSettingModel = require('../models/SiteSetting');
require('dotenv').config();

const SEED_CATEGORIES = [
  { name: 'Skincare', slug: 'skincare', description: 'Botanical serums, cleansers & daily hydration', image_url: '/images/cat-skincare.jpg', sort_order: 1 },
  { name: 'Makeup', slug: 'makeup', description: 'Clean mineral pigments & velvety brushes', image_url: '/images/cat-makeup.jpg', sort_order: 2 },
  { name: 'Perfumes', slug: 'perfumes', description: 'Warm floral & woody Eau de Parfum blends', image_url: '/images/cat-perfumes.jpg', sort_order: 3 },
  { name: 'Hair Care', slug: 'hair-care', description: 'Nourishing botanical oils & silk shampoos', image_url: '/images/cat-haircare.jpg', sort_order: 4 },
  { name: 'Body Care', slug: 'body-care', description: 'Whipped shea creams & calming body elixirs', image_url: '/images/cat-bodycare.jpg', sort_order: 5 },
  { name: 'Beauty Tools', slug: 'beauty-tools', description: 'Jade rollers, gua sha & spa essentials', image_url: '/images/cat-tools.jpg', sort_order: 6 }
];

const SEED_PRODUCTS = [
  {
    categorySlug: 'skincare',
    name: 'Radiant Glow Serum',
    slug: 'radiant-glow-serum',
    sku: 'PG-SKN-001',
    short_description: 'Rosehip & niacinamide illuminating elixir for glass-skin radiance.',
    description: 'A weightless botanical serum infused with cold-pressed rosehip oil, 5% niacinamide, and white tea extract to visibly brighten dull skin and lock in dewy hydration.',
    ingredients: 'Rosa Canina Fruit Oil, Niacinamide, Camellia Sinensis Leaf Extract, Hyaluronic Acid, Tocopherol.',
    size_label: '30 ml / 1.0 fl oz',
    price: 29.99,
    compare_at_price: 39.99,
    stock_quantity: 45,
    image_url: '/images/prod-radiant-serum.jpg',
    rating: 4.9,
    review_count: 148,
    is_best_seller: true,
    is_featured: true,
    is_active: true
  },
  {
    categorySlug: 'skincare',
    name: 'Hydra Boost Moisturizer',
    slug: 'hydra-boost-moisturizer',
    sku: 'PG-SKN-002',
    short_description: 'Whipped ceramide & lotus cream for 48-hour barrier repair.',
    description: 'Deeply replenishing yet featherlight daily cream crafted with plant ceramides, squalane, and sacred lotus water to soothe dryness without clogging pores.',
    ingredients: 'Aqua, Squalane, Ceramide NP, Nelumbo Nucifera Flower Water, Butyrospermum Parkii Butter.',
    size_label: '50 ml / 1.7 fl oz',
    price: 24.99,
    compare_at_price: 34.99,
    stock_quantity: 38,
    image_url: '/images/prod-hydra-cream.jpg',
    rating: 4.8,
    review_count: 112,
    is_best_seller: true,
    is_featured: true,
    is_active: true
  },
  {
    categorySlug: 'skincare',
    name: 'Gentle Care Face Wash',
    slug: 'gentle-care-face-wash',
    sku: 'PG-SKN-003',
    short_description: 'Matcha & chamomile pH-balanced gel cleanser.',
    description: 'Creamy botanical gel cleanser that lifts away impurities and mineral SPF while calming sensitive skin with organic green tea and chamomile blossom.',
    ingredients: 'Camellia Sinensis Leaf Water, Chamomilla Recutita Extract, Coco-Glucoside, Glycerin, Aloe Barbadensis.',
    size_label: '120 ml / 4.0 fl oz',
    price: 19.99,
    compare_at_price: 29.99,
    stock_quantity: 60,
    image_url: '/images/prod-face-wash.jpg',
    rating: 4.7,
    review_count: 94,
    is_best_seller: true,
    is_featured: false,
    is_active: true
  },
  {
    categorySlug: 'skincare',
    name: 'Vitamin C Serum',
    slug: 'vitamin-c-serum',
    sku: 'PG-SKN-004',
    short_description: '15% stabilized Kakadu plum & ferulic brightening concentrate.',
    description: 'Potent golden antioxidant drops combining stabilized Vitamin C, ferulic acid, and neroli hydrosol to even skin tone and protect against daily environmental stress.',
    ingredients: 'Ascorbyl Glucoside, Terminalia Ferdinandiana Fruit Extract, Ferulic Acid, Citrus Aurantium Amara Oil.',
    size_label: '30 ml / 1.0 fl oz',
    price: 27.99,
    compare_at_price: 37.99,
    stock_quantity: 32,
    image_url: '/images/prod-vitc-serum.jpg',
    rating: 4.8,
    review_count: 136,
    is_best_seller: true,
    is_featured: true,
    is_active: true
  },
  {
    categorySlug: 'makeup',
    name: 'Velvet Silk Brush Set',
    slug: 'velvet-silk-brush-set',
    sku: 'PG-MKP-005',
    short_description: '6-piece ultra-soft vegan artistry brushes in ceramic holder.',
    description: 'Hand-sculpted cruelty-free taklon bristles paired with sustainable bamboo handles for seamless foundation, blush, and contour blending.',
    ingredients: 'Vegan Taklon Bristles, Sustainable FSC Bamboo, Recycled Aluminum Ferrules.',
    size_label: '6-Piece Set',
    price: 34.0,
    compare_at_price: 48.0,
    stock_quantity: 22,
    image_url: '/images/cat-makeup.jpg',
    rating: 4.9,
    review_count: 67,
    is_best_seller: false,
    is_featured: true,
    is_active: true
  },
  {
    categorySlug: 'makeup',
    name: 'Botanical Lip & Cheek Tint',
    slug: 'botanical-lip-cheek-tint',
    sku: 'PG-MKP-006',
    short_description: 'Buildable rosewater & jojoba dewy flush.',
    description: 'Clean multi-use pigment enriched with organic jojoba esters and hibiscus extract for a natural, sunlit flush on lips and cheeks.',
    ingredients: 'Simmondsia Chinensis Seed Oil, Hibiscus Sabdariffa Extract, Candelilla Cera, Iron Oxides.',
    size_label: '12 ml / 0.4 fl oz',
    price: 18.5,
    compare_at_price: 24.0,
    stock_quantity: 50,
    image_url: '/images/prod-radiant-serum.jpg',
    rating: 4.7,
    review_count: 53,
    is_best_seller: false,
    is_featured: false,
    is_active: true
  },
  {
    categorySlug: 'perfumes',
    name: 'Amber Jasmine Eau de Parfum',
    slug: 'amber-jasmine-parfum',
    sku: 'PG-PRF-007',
    short_description: 'Warm night-blooming jasmine, bergamot & sandalwood.',
    description: 'Small-batch botanical fragrance opening with crisp Italian bergamot over heart notes of white jasmine petals and a lingering Mysore sandalwood finish.',
    ingredients: 'Organic Cane Alcohol, Jasminum Officinale Oil, Citrus Bergamia Oil, Santalum Album.',
    size_label: '50 ml / 1.7 fl oz',
    price: 58.0,
    compare_at_price: 72.0,
    stock_quantity: 18,
    image_url: '/images/cat-perfumes.jpg',
    rating: 4.9,
    review_count: 81,
    is_best_seller: false,
    is_featured: true,
    is_active: true
  },
  {
    categorySlug: 'hair-care',
    name: 'Rosemary & Argan Hair Elixir',
    slug: 'rosemary-argan-hair-elixir',
    sku: 'PG-HAR-008',
    short_description: 'Silky cold-pressed scalp & strand strengthening cleanser.',
    description: 'Restorative botanical shampoo & scalp treatment infused with Moroccan argan oil, rosemary leaf, and silk amino acids for lustrous, resilient hair.',
    ingredients: 'Argania Spinosa Kernel Oil, Rosmarinus Officinalis Leaf Extract, Hydrolyzed Oat Protein.',
    size_label: '250 ml / 8.4 fl oz',
    price: 26.0,
    compare_at_price: 32.0,
    stock_quantity: 29,
    image_url: '/images/cat-haircare.jpg',
    rating: 4.8,
    review_count: 72,
    is_best_seller: false,
    is_featured: false,
    is_active: true
  },
  {
    categorySlug: 'body-care',
    name: 'Rose Petal Whipped Body Butter',
    slug: 'rose-petal-body-butter',
    sku: 'PG-BDY-009',
    short_description: 'Velvety shea & sweet almond intensive body cream.',
    description: 'Luxuriously rich whipped soufflé that melts on contact to nourish dry skin with unrefined shea butter, rose damask oil, and vitamin E.',
    ingredients: 'Butyrospermum Parkii Butter, Prunus Amygdalus Dulcis Oil, Rosa Damascena Flower Oil.',
    size_label: '200 ml / 6.7 fl oz',
    price: 28.0,
    compare_at_price: 36.0,
    stock_quantity: 34,
    image_url: '/images/cat-bodycare.jpg',
    rating: 4.9,
    review_count: 88,
    is_best_seller: false,
    is_featured: true,
    is_active: true
  },
  {
    categorySlug: 'beauty-tools',
    name: 'Natural Jade Sculpting Roller',
    slug: 'jade-sculpting-roller',
    sku: 'PG-TLS-010',
    short_description: 'Dual-ended cooling Xiuyan jade facial massage tool.',
    description: 'Authentic hand-carved cooling stone roller designed to depuff morning eyes, boost serum absorption, and promote natural lymphatic drainage.',
    ingredients: '100% Natural Xiuyan Jade Stone, Gold-Plated Brass Frame.',
    size_label: '1 Tool + Linen Pouch',
    price: 22.0,
    compare_at_price: 30.0,
    stock_quantity: 40,
    image_url: '/images/cat-tools.jpg',
    rating: 4.8,
    review_count: 105,
    is_best_seller: false,
    is_featured: false,
    is_active: true
  }
];

const SEED_PROMOS = [
  { code: 'GLOW15', discount_type: 'percent', discount_value: 15.0, min_order_amount: 0.0, is_active: true },
  { code: 'GLOW40', discount_type: 'percent', discount_value: 40.0, min_order_amount: 100.0, is_active: true },
  { code: 'WELCOME10', discount_type: 'fixed', discount_value: 10.0, min_order_amount: 35.0, is_active: true }
];

/**
 * Ensures Prisma connects to MySQL and seeds initial catalog, promos, and default admin idempotently.
 * Safe to run repeatedly on startup or via `npm run db:init`.
 */
async function ensureDatabaseInitialized() {
  await prisma.$connect();

  const categoryMap = new Map();
  for (const cat of SEED_CATEGORIES) {
    const record = await prisma.category.upsert({
      where: { slug: cat.slug },
      update: { name: cat.name, image_url: cat.image_url },
      create: cat
    });
    categoryMap.set(cat.slug, record.id);
  }

  for (const prod of SEED_PRODUCTS) {
    const { categorySlug, ...productData } = prod;
    const categoryId = categoryMap.get(categorySlug);
    await prisma.product.upsert({
      where: { slug: productData.slug },
      update: {
        name: productData.name,
        price: productData.price,
        image_url: productData.image_url
      },
      create: {
        ...productData,
        category_id: categoryId
      }
    });
  }

  for (const promo of SEED_PROMOS) {
    await prisma.promoCode.upsert({
      where: { code: promo.code },
      update: {
        discount_value: promo.discount_value,
        is_active: promo.is_active
      },
      create: promo
    });
  }

  const adminEmail = (process.env.ADMIN_EMAIL || 'admin@pureglow.com').trim().toLowerCase();
  const adminName = process.env.ADMIN_NAME || 'PureGlow Admin';
  const adminPassword = process.env.ADMIN_PASSWORD || 'Admin@12345';

  // Seed default admin only when the admins table is empty so later UI email changes aren't duplicated
  const adminCount = await prisma.admin.count();

  if (adminCount === 0) {
    const hash = await bcrypt.hash(adminPassword, 10);
    await prisma.admin.create({
      data: {
        name: adminName,
        email: adminEmail,
        password_hash: hash,
        role: 'super_admin'
      }
    });
    console.log(`[DB] Seeded default admin account (${adminEmail})`);
  }

  await SiteSettingModel.seedDefaults();
}

module.exports = { ensureDatabaseInitialized };
