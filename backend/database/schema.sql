-- PureGlow Beauty & Skincare — MySQL 8.0 Database Schema & Seed Data

CREATE DATABASE IF NOT EXISTS pureglow_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE pureglow_db;

-- 1. Admins table
CREATE TABLE IF NOT EXISTS admins (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('super_admin', 'manager') NOT NULL DEFAULT 'super_admin',
  token_version INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 1b. Customers table
CREATE TABLE IF NOT EXISTS customers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL UNIQUE,
  phone VARCHAR(40) DEFAULT NULL,
  password_hash VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 2. Categories table
CREATE TABLE IF NOT EXISTS categories (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  slug VARCHAR(120) NOT NULL UNIQUE,
  description VARCHAR(255) DEFAULT NULL,
  image_url VARCHAR(500) DEFAULT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 3. Products table
CREATE TABLE IF NOT EXISTS products (
  id INT AUTO_INCREMENT PRIMARY KEY,
  category_id INT NOT NULL,
  name VARCHAR(180) NOT NULL,
  slug VARCHAR(200) NOT NULL UNIQUE,
  sku VARCHAR(64) NOT NULL UNIQUE,
  short_description VARCHAR(255) DEFAULT NULL,
  description TEXT,
  ingredients TEXT,
  size_label VARCHAR(60) DEFAULT '30 ml',
  price DECIMAL(10, 2) NOT NULL,
  compare_at_price DECIMAL(10, 2) DEFAULT NULL,
  stock_quantity INT NOT NULL DEFAULT 0,
  image_url VARCHAR(500) NOT NULL,
  rating DECIMAL(2, 1) NOT NULL DEFAULT 4.8,
  review_count INT NOT NULL DEFAULT 24,
  is_best_seller TINYINT(1) NOT NULL DEFAULT 0,
  is_featured TINYINT(1) NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_products_category FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE RESTRICT
);

-- 4. Promo codes table
CREATE TABLE IF NOT EXISTS promo_codes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(40) NOT NULL UNIQUE,
  discount_type ENUM('percent', 'fixed') NOT NULL DEFAULT 'percent',
  discount_value DECIMAL(10, 2) NOT NULL,
  min_order_amount DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  expires_at DATETIME DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 5. Orders table (with full customer & shipping address fields)
CREATE TABLE IF NOT EXISTS orders (
  id INT AUTO_INCREMENT PRIMARY KEY,
  order_number VARCHAR(40) NOT NULL UNIQUE,
  customer_name VARCHAR(160) NOT NULL,
  customer_email VARCHAR(160) NOT NULL,
  customer_phone VARCHAR(40) NOT NULL,
  address_line1 VARCHAR(255) NOT NULL,
  address_line2 VARCHAR(255) DEFAULT NULL,
  city VARCHAR(100) NOT NULL,
  state VARCHAR(100) NOT NULL,
  postal_code VARCHAR(30) NOT NULL,
  country VARCHAR(100) NOT NULL DEFAULT 'United States',
  delivery_notes VARCHAR(500) DEFAULT NULL,
  promo_code VARCHAR(40) DEFAULT NULL,
  subtotal DECIMAL(10, 2) NOT NULL,
  discount_amount DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  shipping_amount DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  total_amount DECIMAL(10, 2) NOT NULL,
  order_status ENUM('pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled') NOT NULL DEFAULT 'confirmed',
  payment_status ENUM('pending', 'paid', 'failed', 'refunded') NOT NULL DEFAULT 'paid',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 6. Order items table
CREATE TABLE IF NOT EXISTS order_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  order_id INT NOT NULL,
  product_id INT NOT NULL,
  product_name VARCHAR(180) NOT NULL,
  product_image VARCHAR(500) DEFAULT NULL,
  unit_price DECIMAL(10, 2) NOT NULL,
  quantity INT NOT NULL,
  line_total DECIMAL(10, 2) NOT NULL,
  CONSTRAINT fk_order_items_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
  CONSTRAINT fk_order_items_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE RESTRICT
);

-- 7. Online payments table
CREATE TABLE IF NOT EXISTS payments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  order_id INT NOT NULL,
  transaction_id VARCHAR(120) NOT NULL UNIQUE,
  payment_method ENUM('card', 'upi', 'wallet') NOT NULL DEFAULT 'card',
  card_brand VARCHAR(40) DEFAULT NULL,
  card_last4 VARCHAR(4) DEFAULT NULL,
  upi_id VARCHAR(120) DEFAULT NULL,
  amount DECIMAL(10, 2) NOT NULL,
  currency VARCHAR(10) NOT NULL DEFAULT 'INR',
  status ENUM('pending', 'succeeded', 'failed', 'refunded') NOT NULL DEFAULT 'succeeded',
  gateway_response JSON DEFAULT NULL,
  paid_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_payments_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
);

-- 8. Newsletter subscribers table
CREATE TABLE IF NOT EXISTS newsletter_subscribers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(160) NOT NULL UNIQUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 9. Per-order email verification codes (OTP)
CREATE TABLE IF NOT EXISTS order_email_verifications (
  id INT AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(160) NOT NULL,
  otp_hash VARCHAR(255) NOT NULL,
  attempts INT NOT NULL DEFAULT 0,
  expires_at DATETIME NOT NULL,
  verified_at DATETIME DEFAULT NULL,
  consumed_at DATETIME DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_order_email_verifications_email_created (email, created_at)
);

-- 10. Site settings table (editable from Admin panel)
CREATE TABLE IF NOT EXISTS site_settings (
  setting_key VARCHAR(80) PRIMARY KEY,
  setting_value TEXT NOT NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Seed Categories
INSERT INTO categories (name, slug, description, image_url, sort_order) VALUES
('Skincare', 'skincare', 'Botanical serums, cleansers & daily hydration', '/images/cat-skincare.jpg', 1),
('Makeup', 'makeup', 'Clean mineral pigments & velvety brushes', '/images/cat-makeup.jpg', 2),
('Perfumes', 'perfumes', 'Warm floral & woody Eau de Parfum blends', '/images/cat-perfumes.jpg', 3),
('Hair Care', 'hair-care', 'Nourishing botanical oils & silk shampoos', '/images/cat-haircare.jpg', 4),
('Body Care', 'body-care', 'Whipped shea creams & calming body elixirs', '/images/cat-bodycare.jpg', 5),
('Beauty Tools', 'beauty-tools', 'Jade rollers, gua sha & spa essentials', '/images/cat-tools.jpg', 6)
ON DUPLICATE KEY UPDATE name = VALUES(name), image_url = VALUES(image_url);

-- Seed Products
INSERT INTO products (
  category_id, name, slug, sku, short_description, description, ingredients,
  size_label, price, compare_at_price, stock_quantity, image_url, rating, review_count,
  is_best_seller, is_featured, is_active
) VALUES
(1, 'Radiant Glow Serum', 'radiant-glow-serum', 'PG-SKN-001',
 'Rosehip & niacinamide illuminating elixir for glass-skin radiance.',
 'A weightless botanical serum infused with cold-pressed rosehip oil, 5% niacinamide, and white tea extract to visibly brighten dull skin and lock in dewy hydration.',
 'Rosa Canina Fruit Oil, Niacinamide, Camellia Sinensis Leaf Extract, Hyaluronic Acid, Tocopherol.',
 '30 ml / 1.0 fl oz', 29.99, 39.99, 45, '/images/prod-radiant-serum.jpg', 4.9, 148, 1, 1, 1),

(1, 'Hydra Boost Moisturizer', 'hydra-boost-moisturizer', 'PG-SKN-002',
 'Whipped ceramide & lotus cream for 48-hour barrier repair.',
 'Deeply replenishing yet featherlight daily cream crafted with plant ceramides, squalane, and sacred lotus water to soothe dryness without clogging pores.',
 'Aqua, Squalane, Ceramide NP, Nelumbo Nucifera Flower Water, Butyrospermum Parkii Butter.',
 '50 ml / 1.7 fl oz', 24.99, 34.99, 38, '/images/prod-hydra-cream.jpg', 4.8, 112, 1, 1, 1),

(1, 'Gentle Care Face Wash', 'gentle-care-face-wash', 'PG-SKN-003',
 'Matcha & chamomile pH-balanced gel cleanser.',
 'Creamy botanical gel cleanser that lifts away impurities and mineral SPF while calming sensitive skin with organic green tea and chamomile blossom.',
 'Camellia Sinensis Leaf Water, Chamomilla Recutita Extract, Coco-Glucoside, Glycerin, Aloe Barbadensis.',
 '120 ml / 4.0 fl oz', 19.99, 29.99, 60, '/images/prod-face-wash.jpg', 4.7, 94, 1, 0, 1),

(1, 'Vitamin C Serum', 'vitamin-c-serum', 'PG-SKN-004',
 '15% stabilized Kakadu plum & ferulic brightening concentrate.',
 'Potent golden antioxidant drops combining stabilized Vitamin C, ferulic acid, and neroli hydrosol to even skin tone and protect against daily environmental stress.',
 'Ascorbyl Glucoside, Terminalia Ferdinandiana Fruit Extract, Ferulic Acid, Citrus Aurantium Amara Oil.',
 '30 ml / 1.0 fl oz', 27.99, 37.99, 32, '/images/prod-vitc-serum.jpg', 4.8, 136, 1, 1, 1),

(2, 'Velvet Silk Brush Set', 'velvet-silk-brush-set', 'PG-MKP-005',
 '6-piece ultra-soft vegan artistry brushes in ceramic holder.',
 'Hand-sculpted cruelty-free taklon bristles paired with sustainable bamboo handles for seamless foundation, blush, and contour blending.',
 'Vegan Taklon Bristles, Sustainable FSC Bamboo, Recycled Aluminum Ferrules.',
 '6-Piece Set', 34.00, 48.00, 22, '/images/cat-makeup.jpg', 4.9, 67, 0, 1, 1),

(2, 'Botanical Lip & Cheek Tint', 'botanical-lip-cheek-tint', 'PG-MKP-006',
 'Buildable rosewater & jojoba dewy flush.',
 'Clean multi-use pigment enriched with organic jojoba esters and hibiscus extract for a natural, sunlit flush on lips and cheeks.',
 'Simmondsia Chinensis Seed Oil, Hibiscus Sabdariffa Extract, Candelilla Cera, Iron Oxides.',
 '12 ml / 0.4 fl oz', 18.50, 24.00, 50, '/images/prod-radiant-serum.jpg', 4.7, 53, 0, 0, 1),

(3, 'Amber Jasmine Eau de Parfum', 'amber-jasmine-parfum', 'PG-PRF-007',
 'Warm night-blooming jasmine, bergamot & sandalwood.',
 'Small-batch botanical fragrance opening with crisp Italian bergamot over heart notes of white jasmine petals and a lingering Mysore sandalwood finish.',
 'Organic Cane Alcohol, Jasminum Officinale Oil, Citrus Bergamia Oil, Santalum Album.',
 '50 ml / 1.7 fl oz', 58.00, 72.00, 18, '/images/cat-perfumes.jpg', 4.9, 81, 0, 1, 1),

(4, 'Rosemary & Argan Hair Elixir', 'rosemary-argan-hair-elixir', 'PG-HAR-008',
 'Silky cold-pressed scalp & strand strengthening cleanser.',
 'Restorative botanical shampoo & scalp treatment infused with Moroccan argan oil, rosemary leaf, and silk amino acids for lustrous, resilient hair.',
 'Argania Spinosa Kernel Oil, Rosmarinus Officinalis Leaf Extract, Hydrolyzed Oat Protein.',
 '250 ml / 8.4 fl oz', 26.00, 32.00, 29, '/images/cat-haircare.jpg', 4.8, 72, 0, 0, 1),

(5, 'Rose Petal Whipped Body Butter', 'rose-petal-body-butter', 'PG-BDY-009',
 'Velvety shea & sweet almond intensive body cream.',
 'Luxuriously rich whipped soufflé that melts on contact to nourish dry skin with unrefined shea butter, rose damask oil, and vitamin E.',
 'Butyrospermum Parkii Butter, Prunus Amygdalus Dulcis Oil, Rosa Damascena Flower Oil.',
 '200 ml / 6.7 fl oz', 28.00, 36.00, 34, '/images/cat-bodycare.jpg', 4.9, 88, 0, 1, 1),

(6, 'Natural Jade Sculpting Roller', 'jade-sculpting-roller', 'PG-TLS-010',
 'Dual-ended cooling Xiuyan jade facial massage tool.',
 'Authentic hand-carved cooling stone roller designed to depuff morning eyes, boost serum absorption, and promote natural lymphatic drainage.',
 '100% Natural Xiuyan Jade Stone, Gold-Plated Brass Frame.',
 '1 Tool + Linen Pouch', 22.00, 30.00, 40, '/images/cat-tools.jpg', 4.8, 105, 0, 0, 1)
ON DUPLICATE KEY UPDATE name = VALUES(name), price = VALUES(price), image_url = VALUES(image_url);

-- Seed Promo Codes
INSERT INTO promo_codes (code, discount_type, discount_value, min_order_amount, is_active) VALUES
('GLOW15', 'percent', 15.00, 0.00, 1),
('GLOW40', 'percent', 40.00, 100.00, 1),
('WELCOME10', 'fixed', 10.00, 35.00, 1)
ON DUPLICATE KEY UPDATE discount_value = VALUES(discount_value), is_active = VALUES(is_active);

-- Seed Default Customer Care Settings (only inserts if missing)
INSERT INTO site_settings (setting_key, setting_value) VALUES
('customer_care_email', 'care@pureglow.com'),
('customer_care_phone', '+91 98765 43210')
ON DUPLICATE KEY UPDATE setting_value = setting_value;
