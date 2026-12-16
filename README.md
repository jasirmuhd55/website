# PureGlow Beauty & Skincare

A full-stack botanical cosmetics e-commerce web application built with **React (Vite)**, **Node.js + Express**, and **MySQL 8.0**.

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
  - Full product CRUD with local image upload (`/uploads` via `multer`), category creation/editing, promo code management, and order status updates (automatically restoring stock when an order is marked `cancelled`).

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| **Frontend** | React 18, React Router v6, Vite 5, Lucide React |
| **Backend** | Node.js, Express 4, Multer, JWT (`jsonwebtoken`), `bcryptjs` |
| **Database** | MySQL 8.0 (`mysql2/promise` connection pool) |
| **Styling** | Custom CSS design system (`frontend/src/styles/theme.css`) |

---

## Project Structure

```text
.
├── .gitignore
├── README.md
├── backend/
│   ├── database/
│   │   └── schema.sql            # MySQL 8.0 schema + seed categories, products & promos
│   ├── src/
│   │   ├── config/
│   │   │   └── db.js             # MySQL connection pool
│   │   ├── middleware/
│   │   │   └── auth.js           # JWT customer & admin auth middleware
│   │   ├── routes/
│   │   │   ├── admin.js          # Admin login, dashboard KPIs, order status & newsletter
│   │   │   ├── auth.js           # Customer registration, login, profile & order history
│   │   │   ├── categories.js     # Category listing & admin management
│   │   │   ├── orders.js         # Transactional checkout & order tracking
│   │   │   ├── products.js       # Product catalog, CRUD, inventory & image uploads
│   │   │   └── promos.js         # Promo code validation & admin management
│   │   ├── utils/
│   │   │   ├── helpers.js        # Shipping, discount, slug & transaction ID helpers
│   │   │   ├── initDb.js         # Auto-creates DB, tables, seed data & default admin
│   │   │   └── seedRunner.js     # Standalone DB initialization runner
│   │   └── server.js             # Express API entry point (default port 5000)
│   ├── uploads/                  # Uploaded product images (ignored by Git)
│   ├── .env.example              # Environment variable template
│   └── package.json
└── frontend/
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
    ├── vite.config.js            # Dev proxy for /api and /uploads -> localhost:5000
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
npm run db:init
npm run dev
```

**macOS / Linux:**

```bash
cd backend
cp .env.example .env
# Edit .env with your MySQL credentials and a secure JWT_SECRET
npm install
npm run db:init
npm run dev
```

> **Note:** Both `npm run db:init` and backend server startup automatically execute `backend/database/schema.sql`, create the `pureglow_db` database, seed initial categories/products/promos, and create the default admin account if it does not yet exist.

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
| `JWT_SECRET` | `pureglow_super_secret_jwt_key_change_me` | Secret key for signing JWT tokens (change in production) |
| `ADMIN_NAME` | `PureGlow Admin` | Default seeded admin display name |
| `ADMIN_EMAIL` | `admin@pureglow.com` | Default seeded admin email |
| `ADMIN_PASSWORD` | `Admin@12345` | Default seeded admin password |
| `STRIPE_SECRET_KEY` | *(empty)* | Optional Stripe key (leave blank for built-in sandbox payment gateway) |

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
- `npm run db:init` — Initialize database schema, seed catalog, and default admin

### Frontend (`frontend/`)
- `npm run dev` — Start Vite development server (`localhost:5173`)
- `npm run build` — Build production bundle to `frontend/dist/`
- `npm run preview` — Preview production build locally
