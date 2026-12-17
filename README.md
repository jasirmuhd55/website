# PureGlow Beauty & Skincare

A full-stack botanical cosmetics e-commerce web application built with **React (Vite)**, **Node.js + Express**, **Prisma ORM**, and **MySQL 8.0**.

PureGlow combines a warm, editorial beauty storefront with live inventory tracking, promo code validation, atomic transactional checkout, customer order tracking, and a JWT-protected admin dashboard.

---

## Table of Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Getting Started](#getting-started)
- [Environment Variables](#environment-variables)
- [Seeded Demo Data](#seeded-demo-data)
- [Frontend Routes](#frontend-routes)
- [API Endpoints](#api-endpoints)
- [Available Scripts](#available-scripts)

---

## Features

- **Editorial Storefront (`/`)**
  - Hero banner, 6 curated category collections (`Skincare`, `Makeup`, `Perfumes`, `Hair Care`, `Body Care`, `Beauty Tools`), Special Offer banner, Best Sellers showcase, and beauty journal section.
  - Live product search, category filtering, sorting, and quick-view product modal with ingredient details and ratings.
- **Shopping Bag & Promo Codes**
  - Slide-over cart drawer with live stock limits, automatic free shipping on orders **\$50+** (\$5.99 flat shipping below \$50), and server-validated promo codes.
- **Checkout & Online Payment (`/checkout`)**
  - Collects full shipping address and processes online payments (`Card`, `UPI`, or `Wallet`) inside an atomic MySQL transaction (`SELECT ... FOR UPDATE`), deducting inventory and generating an order number (`PG-YYYYMMDD-XXXX`) and payment receipt.
- **Order Tracking (`/track-order`)**
  - Customers can look up order fulfillment status, payment status, and itemized order details by Order Number and Email.
- **Customer & Admin Authentication (`/login`)**
  - Unified authentication supporting customer registration/login and admin login with JWT tokens and `bcryptjs` password hashing.
- **Admin Dashboard (`/admin`)**
  - KPI overview, inline quick editing for product **price**, **compare-at price**, **stock quantity**, and **active visibility**.
  - Full product CRUD with cloud image upload (Cloudinary via `multer` memory storage), category creation/editing, promo code management, and order status updates (automatically restoring stock when an order is marked `cancelled`).

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| **Frontend** | React 18, React Router v6, Vite 5, Lucide React |
| **Backend** | Node.js, Express 4, Prisma ORM (`@prisma/client`), Multer, Cloudinary, JWT (`jsonwebtoken`), `bcryptjs` |
| **Database** | MySQL 8.0 (managed via Prisma ORM) |
| **Styling** | Custom CSS design system (`frontend/src/styles/theme.css`) |

---

## Project Structure (MVC Architecture)

```text
.
├── .gitignore
├── README.md
├── backend/                      # Model + Controller (Express REST API + Prisma ORM)
│   ├── database/
│   │   └── schema.sql            # Reference MySQL 8.0 SQL schema & seed data
│   ├── prisma/
│   │   └── schema.prisma         # Prisma ORM schema for MySQL
│   ├── src/
│   │   ├── config/
│   │   │   ├── cloudinary.js     # Cloudinary SDK config & buffer upload helper
│   │   │   └── db.js             # PrismaClient singleton & DATABASE_URL builder
│   │   ├── controllers/
│   │   │   ├── adminController.js    # Admin auth, dashboard KPIs, order status & newsletter
│   │   │   ├── authController.js     # Unified login, registration, profile & order history
│   │   │   ├── categoryController.js # Category listing & admin management
│   │   │   ├── orderController.js    # Transactional checkout & order tracking
│   │   │   ├── productController.js  # Product catalog, CRUD, inventory & image uploads
│   │   │   └── promoController.js    # Promo code validation & admin management
│   │   ├── middleware/
│   │   │   ├── auth.js           # JWT customer & admin auth middleware
│   │   │   └── upload.js         # Multer memory-storage image upload middleware
│   │   ├── models/
│   │   │   ├── Admin.js          # Admin queries
│   │   │   ├── Category.js       # Category queries
│   │   │   ├── Customer.js       # Customer queries
│   │   │   ├── Newsletter.js     # Newsletter subscriber queries
│   │   │   ├── Order.js          # Order & order_items queries
│   │   │   ├── Payment.js        # Payment transaction queries
│   │   │   ├── Product.js        # Product catalog & inventory queries
│   │   │   └── Promo.js          # Promo code queries
│   │   ├── routes/
│   │   │   ├── index.js          # Central /api router & health check
│   │   │   ├── admin.js          # /api/admin routes
│   │   │   ├── auth.js           # /api/auth routes
│   │   │   ├── categories.js     # /api/categories routes
│   │   │   ├── orders.js         # /api/orders routes
│   │   │   ├── products.js       # /api/products routes
│   │   │   └── promos.js         # /api/promos routes
│   │   ├── utils/
│   │   │   ├── helpers.js        # Shipping, discount, slug & transaction ID helpers
│   │   │   ├── initDb.js         # Auto-creates DB, tables, seed data & default admin
│   │   │   └── seedRunner.js     # Standalone DB initialization runner
│   │   ├── app.js                # Express app configuration & middleware
│   │   └── server.js             # Server entry point (default port 5000)
│   ├── .env.example              # Environment variable template
│   └── package.json
└── frontend/                     # View Layer (React + Vite SPA)
    ├── public/images/            # Botanical product & banner photography
    ├── src/
    │   ├── api/client.js         # Fetch API client
    │   ├── components/           # Navbar, CartDrawer, ProductCard, ProductModal, Footer
    │   ├── context/              # AuthContext & CartContext
    │   ├── pages/                # HomePage, CheckoutPage, OrderTrackingPage, LoginPage, AdminDashboardPage
    │   ├── styles/theme.css      # PureGlow design tokens & layout styles
    │   ├── App.jsx
    │   └── main.jsx
    ├── index.html
    ├── vite.config.js            # Dev proxy for /api -> localhost:5000
    └── package.json
```

---

## Prerequisites

- **Node.js** v18+ LTS ([nodejs.org](https://nodejs.org/))
- **MySQL Server** 8.0 running locally (default `127.0.0.1:3306`)

---

## Getting Started

### 1. Clone the repository

```bash
git clone <your-repository-url>
cd <repository-folder>
```

### 2. Configure and start the Backend

**Windows (PowerShell):**

```powershell
cd backend
Copy-Item .env.example .env
# Edit .env with your MySQL credentials and a secure JWT_SECRET
npm install
npx prisma generate
npx prisma db push
npm run db:init
npm run dev
```

**macOS / Linux:**

```bash
cd backend
cp .env.example .env
# Edit .env with your MySQL credentials and a secure JWT_SECRET
npm install
npx prisma generate
npx prisma db push
npm run db:init
npm run dev
```

> **Note:** `npx prisma db push` syncs `backend/prisma/schema.prisma` to MySQL, and `npm run db:init` (or backend startup) seeds initial categories, products, promos, and the default admin account via Prisma if not yet present.

The backend API runs at **`http://localhost:5000`** (health check: `GET /api/health`).

### 3. Start the Frontend

Open a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open **`http://localhost:5173`** in your browser.

---

## Environment Variables

Configured in `backend/.env` (see `backend/.env.example`):

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `5000` | Express server port |
| `CLIENT_ORIGIN` | `http://localhost:5173` | Allowed CORS origin(s), comma-separated |
| `DB_HOST` | `127.0.0.1` | MySQL host |
| `DB_PORT` | `3306` | MySQL port |
| `DB_USER` | `root` | MySQL username |
| `DB_PASSWORD` | `your_mysql_password` | MySQL password |
| `DB_NAME` | `pureglow_db` | MySQL database name |
| `DATABASE_URL` | `mysql://root:...@127.0.0.1:3306/pureglow_db` | Prisma MySQL connection string |
| `JWT_SECRET` | `pureglow_super_secret_jwt_key_change_me` | Secret key for signing JWT tokens (change in production) |
| `ADMIN_NAME` | `PureGlow Admin` | Default seeded admin display name |
| `ADMIN_EMAIL` | `admin@pureglow.com` | Default seeded admin email |
| `ADMIN_PASSWORD` | `Admin@12345` | Default seeded admin password |
| `STRIPE_SECRET_KEY` | *(empty)* | Optional Stripe key (leave blank for built-in sandbox payment gateway) |
| `CLOUDINARY_CLOUD_NAME` | *(empty)* | Cloudinary cloud name for product image uploads |
| `CLOUDINARY_API_KEY` | *(empty)* | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | *(empty)* | Cloudinary API secret |
| `CLOUDINARY_FOLDER` | `pureglow/products` | Target Cloudinary folder for uploaded product images |

---

## Seeded Demo Data

### Default Admin Account
- **URL:** `http://localhost:5173/admin` (redirects to `/login` when unauthenticated)
- **Email:** `admin@pureglow.com` (or `ADMIN_EMAIL` from `backend/.env`)
- **Password:** `Admin@12345` (or `ADMIN_PASSWORD` from `backend/.env`)

### Sample Promo Codes

| Code | Discount | Minimum Order |
| --- | --- | --- |
| `GLOW15` | 15% off | None (\$0.00) |
| `GLOW40` | 40% off | \$100.00 |
| `WELCOME10` | \$10.00 off | \$35.00 |

---

## Frontend Routes

| Route | Page |
| --- | --- |
| `/` | Storefront home & catalog |
| `/checkout` | Shipping address & online payment checkout |
| `/track-order` | Order lookup by Order Number & Email |
| `/login` | Customer & Admin login / registration (`/admin/login` redirects here) |
| `/admin` | Admin inventory, orders & promo dashboard |

---

## API Endpoints

### Public & Customer Endpoints
- `GET /api/health` — Service health check
- `GET /api/categories` — List product categories
- `GET /api/products` — List/filter/sort products
- `GET /api/products/:idOrSlug` — Get single product details
- `POST /api/promos/validate` — Validate a promo code against cart subtotal
- `POST /api/orders/checkout` — Place order & process payment atomically
- `GET /api/orders/track` — Track an order by order number & email
- `POST /api/admin/newsletter` — Subscribe to newsletter
- `POST /api/auth/register` — Register a customer account
- `POST /api/auth/login` — Customer/admin login
- `POST /api/auth/check-email` — Check email registration status
- `GET /api/auth/me` — Get current authenticated user profile *(Auth)*
- `GET /api/auth/orders` — Get authenticated customer's order history *(Auth)*

### Admin Endpoints *(Admin JWT required)*
- `POST /api/admin/login` — Admin sign-in
- `GET /api/admin/me` — Verify admin session
- `GET /api/admin/dashboard` — Dashboard KPIs & analytics
- `GET /api/admin/orders` — List all customer orders
- `PATCH /api/admin/orders/:id/status` — Update order status (restores stock on cancel)
- `POST /api/products/upload` — Upload product image
- `POST /api/products` — Create product
- `PUT /api/products/:id` — Update product
- `PATCH /api/products/:id/inventory` — Quick-update price, stock & visibility
- `DELETE /api/products/:id` — Delete product
- `POST /api/categories` / `PUT /api/categories/:id` — Create or update category
- `GET /api/promos` / `POST /api/promos` / `PATCH /api/promos/:id` — Manage promo codes

---

## Available Scripts

### Backend (`backend/`)
- `npm start` — Run production server (`node src/server.js`)
- `npm run dev` — Run server with file watching (`node --watch src/server.js`)
- `npm run prisma:generate` — Generate Prisma Client from `prisma/schema.prisma`
- `npm run prisma:push` — Push Prisma schema to MySQL
- `npm run db:init` — Seed initial catalog, promos, and default admin via Prisma

### Frontend (`frontend/`)
- `npm run dev` — Start Vite development server (`localhost:5173`)
- `npm run build` — Build production bundle to `frontend/dist/`
- `npm run preview` — Preview production build locally
