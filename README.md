# PureGlow Beauty & Skincare

A full-stack botanical cosmetics e-commerce web application built with **React (Vite)**, **Node.js + Express**, **Prisma ORM**, and **MySQL 8.0**.

PureGlow combines a warm, editorial beauty storefront with live inventory tracking, atomic transactional checkout, customer order tracking, and a JWT-protected admin dashboard.

---

## Table of Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Getting Started](#getting-started)
- [Environment Variables](#environment-variables)
- [Admin Setup](#admin-setup)
- [Frontend Routes](#frontend-routes)
- [API Endpoints](#api-endpoints)
- [Available Scripts](#available-scripts)

---

## Features

- **Editorial Storefront (`/`)**
  - Hero banner, 6 curated category collections (`Skincare`, `Makeup`, `Perfumes`, `Hair Care`, `Body Care`, `Beauty Tools`), Special Offer banner, Best Sellers showcase, and beauty journal section.
  - Live product search, category filtering, sorting, and quick-view product modal with ingredient details and ratings.
- **Shopping Bag**
  - Slide-over cart drawer with live stock limits and automatic free shipping on orders **\$50+** (\$5.99 flat shipping below \$50).
- **Checkout & Online Payment (`/checkout`)**
  - Collects full shipping address and processes online payments (`Card`, `UPI`, or `Wallet`) inside an atomic MySQL transaction (`SELECT ... FOR UPDATE`), deducting inventory and generating an order number (`PG-YYYYMMDD-XXXX`) and payment receipt.
- **Customer & Admin Authentication (`/login`)**
  - Unified authentication supporting customer registration/login and admin login with JWT tokens and `bcryptjs` password hashing.
- **Admin Dashboard (`/admin`)**
  - KPI overview, inline quick editing for product **price**, **compare-at price**, **stock quantity**, and **active visibility**.
  - Full product CRUD with cloud image upload (Cloudinary via `multer` memory storage), category creation/editing, and order status updates (automatically restoring stock when an order is marked `cancelled`).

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
│   ├── prisma/
│   │   └── schema.prisma         # Prisma ORM schema for MySQL (single source of truth)
│   ├── src/
│   │   ├── config/
│   │   │   ├── cloudinary.js     # Cloudinary SDK config & buffer upload helper
│   │   │   └── db.js             # PrismaClient singleton & DATABASE_URL builder
│   │   ├── controllers/
│   │   │   ├── adminController.js    # Admin auth, dashboard KPIs, order status & newsletter
│   │   │   ├── authController.js     # Unified login, registration, profile & order history
│   │   │   ├── categoryController.js # Category listing & admin management
│   │   │   ├── orderController.js    # Transactional checkout & order tracking
│   │   │   └── productController.js  # Product catalog, CRUD, inventory & image uploads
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
│   │   │   └── Product.js        # Product catalog & inventory queries
│   │   ├── routes/
│   │   │   ├── index.js          # Central /api router & health check
│   │   │   ├── admin.js          # /api/admin routes
│   │   │   ├── auth.js           # /api/auth routes
│   │   │   ├── categories.js     # /api/categories routes
│   │   │   ├── orders.js         # /api/orders routes
│   │   │   └── products.js       # /api/products routes
│   │   ├── utils/
│   │   │   ├── helpers.js        # Shipping, slug & transaction ID helpers
│   │   │   └── razorpayService.js # Official Razorpay SDK & signature verification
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
    │   ├── pages/                # HomePage, CheckoutPage, LoginPage, AdminDashboardPage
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
npm run dev
```

> **Note:** `npx prisma db push` syncs `backend/prisma/schema.prisma` to MySQL. All categories, products, and site settings are managed dynamically via the Admin Dashboard (no static seed data or raw SQL files). If the `admins` table is empty and `ADMIN_EMAIL` / `ADMIN_PASSWORD` are set in `backend/.env`, the backend creates your initial admin account on startup.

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
| `ADMIN_NAME` | `Admin` | Optional initial admin display name (used only if `admins` table is empty) |
| `ADMIN_EMAIL` | *(empty)* | Optional initial admin email (used only if `admins` table is empty) |
| `ADMIN_PASSWORD` | *(empty)* | Optional initial admin password (used only if `admins` table is empty) |
| `RAZORPAY_KEY_ID` | *(empty)* | Razorpay Key ID (leave blank for built-in sandbox payment fallback) |
| `RAZORPAY_KEY_SECRET` | *(empty)* | Razorpay Key Secret for server-side order creation & signature verification |
| `CLOUDINARY_CLOUD_NAME` | *(empty)* | Cloudinary cloud name for product image uploads |
| `CLOUDINARY_API_KEY` | *(empty)* | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | *(empty)* | Cloudinary API secret |
| `CLOUDINARY_FOLDER` | `pureglow/products` | Target Cloudinary folder for uploaded product images |

---

## Admin Setup
- **URL:** `http://localhost:5173/admin` (redirects to `/login` when unauthenticated)
- Set `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and optional `ADMIN_NAME` in `backend/.env`. When the `admins` table is empty, the server creates that initial super admin automatically on startup.
- Create categories, products, and customer care details directly inside `/admin`.

---

## Frontend Routes

| Route | Page |
| --- | --- |
| `/` | Storefront home & catalog |
| `/checkout` | Shipping address & online payment checkout |
| `/login` | Customer & Admin login / registration (`/admin/login` redirects here) |
| `/admin` | Admin inventory & orders dashboard |

---

## API Endpoints

### Public & Customer Endpoints
- `GET /api/health` — Service health check
- `GET /api/categories` — List product categories
- `GET /api/products` — List/filter/sort products
- `GET /api/products/:idOrSlug` — Get single product details
- `GET /api/orders/payment-config` — Get active payment gateway config (Razorpay / sandbox)
- `POST /api/orders/razorpay/order` — Create a server-validated Razorpay order in INR
- `POST /api/orders/checkout` — Place order & verify/record payment atomically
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

---

## Available Scripts

### Backend (`backend/`)
- `npm start` — Run production server (`node src/server.js`)
- `npm run dev` — Run server with file watching (`node --watch src/server.js`)
- `npm run prisma:generate` — Generate Prisma Client from `prisma/schema.prisma`
- `npm run prisma:push` — Push Prisma schema to MySQL

### Frontend (`frontend/`)
- `npm run dev` — Start Vite development server (`localhost:5173`)
- `npm run build` — Build production bundle to `frontend/dist/`
- `npm run preview` — Preview production build locally
