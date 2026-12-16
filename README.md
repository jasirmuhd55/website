# PureGlow Beauty & Skincare — Cosmetics Ordering & Admin Platform

Full-stack botanical cosmetics e-commerce website built with **React (Vite)**, **Node.js + Express**, and **MySQL 8.0**.

## Key Features
- **PureGlow Storefront (`/`):** Editorial hero banner, 6 category collections (`Skincare`, `Makeup`, `Perfumes`, `Hair Care`, `Body Care`, `Beauty Tools`), Special Offer banner, Best Sellers, live search/filter/sort catalog, quick-view product modal, and beauty journal.
- **Shopping Bag & Promo Codes:** Slide-over cart drawer with live stock limits, free shipping threshold ($50+), and server-validated promo codes (`GLOW15`, `GLOW40`, `WELCOME10`).
- **On-Site Address & Online Payment Checkout (`/checkout`):** Collects full customer shipping address and processes online payment (`Credit/Debit Card`, `UPI`, or `Express Wallet`) inside an atomic MySQL transaction (`SELECT ... FOR UPDATE`, stock deduction, order + payment receipt generation).
- **Order Tracking (`/track-order`):** Customers can look up order fulfillment and payment status using their Order Number and Email.
- **Admin Panel (`/admin`):** JWT-authenticated dashboard with KPIs, inline quick editing for product **price**, **compare-at price**, **quantity (stock)**, and **visibility**, full product create/edit/delete + image upload, category creation, promo code management, and customer order status updates (automatically restoring stock if an order is cancelled).

## Project Structure
```
website for irshad/
├── backend/
│   ├── database/schema.sql        # MySQL 8.0 tables + seed catalog & promo codes
│   ├── src/
│   │   ├── config/db.js           # mysql2 connection pool
│   │   ├── middleware/auth.js     # JWT admin protection
│   │   ├── routes/                # categories, products, orders, promos, admin
│   │   ├── utils/                 # DB auto-initializer & pricing/order helpers
│   │   └── server.js              # Express entry point (port 5000)
│   ├── .env.example
│   └── package.json
└── frontend/
    ├── public/images/             # Botanical product & banner photography
    ├── src/
    │   ├── api/client.js          # Fetch API wrapper
    │   ├── context/               # CartContext & AuthContext
    │   ├── components/            # Navbar, CartDrawer, ProductCard, ProductModal, Footer
    │   ├── pages/                 # HomePage, CheckoutPage, OrderTrackingPage, Admin*
    │   └── styles/theme.css       # PureGlow warm ivory & forest-olive design system
    ├── index.html
    ├── vite.config.js             # Proxies /api and /uploads to localhost:5000
    └── package.json
```

## Setup & Run Instructions (Windows)

### 1. Prerequisites
- **Node.js (v18+ LTS)** — install from <https://nodejs.org/> (or `winget install OpenJS.NodeJS.LTS`) if `node` is not yet installed.
- **MySQL Server 8.0** — ensure the MySQL service is running on `127.0.0.1:3306`.

### 2. Configure Backend & Initialize MySQL
Copy `backend/.env.example` to `backend/.env`, then set your MySQL `DB_USER` and `DB_PASSWORD` (and a custom `JWT_SECRET` for production):

```powershell
cd backend
Copy-Item .env.example .env
npm install
npm run db:init
npm run dev
```
> Note: `npm run db:init` (and server startup) automatically runs `backend/database/schema.sql`, creates `pureglow_db`, seeds products/categories/promos, and creates the default admin account (`admin@pureglow.com` / `Admin@12345`).

### 3. Run the React Frontend
Open a second terminal:

```powershell
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173** in your browser.
- **Customer Storefront:** `http://localhost:5173/`
- **Checkout & Online Payment:** `http://localhost:5173/checkout`
- **Track Order:** `http://localhost:5173/track-order`
- **Admin Panel:** `http://localhost:5173/admin` (Login: `admin@pureglow.com` / `Admin@12345`)
