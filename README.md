# 🛍️ CURATED — Full-Stack Luxury E-Commerce Platform

![.NET](https://img.shields.io/badge/.NET-10.0-512BD4?logo=dotnet&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js-15-000000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?logo=typescript&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-17-4169E1?logo=postgresql&logoColor=white)
![Redis](https://img.shields.io/badge/Redis-7-DC382D?logo=redis&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)
![Playwright](https://img.shields.io/badge/Playwright-E2E%20Verified-2EAD33?logo=playwright&logoColor=white)

A full-stack, luxury fashion e-commerce platform (**CURATED**) built with an **ASP.NET Core (.NET 10) Vertical Slice Architecture API** and a **Next.js 15 App Router** frontend — containerized with **Docker Compose**, backed by **PostgreSQL** & **Redis**, featuring **SignalR** live concierge chat, **Hangfire** background jobs, **Server-Sent Events (SSE)** email notifications, **Stripe** payment intents, **RBAC** (`Admin` / `Customer`), and a **Playwright** end-to-end test suite.

---

## 🌟 Key Features

### Storefront & Customer Experience (`web/`)
- **Gallery-Minimal Storefront:** Editorial hero, category filtering, live search, sorting (`name`, `priceasc`, `pricedesc`), and pagination.
- **Product Detail & Variants:** Multi-photo gallery, color swatches & size selection, stock status, coupon code copy, wishlist toggle, and customer reviews.
- **Redis Shopping Bag Drawer:** Persistent cart with real-time quantity updates, item removal, and subtotal calculation.
- **Checkout & Order Tracking:** Shipping address management, delivery method selection, coupon validation, optional Stripe PaymentIntent initialization, and order history (`/orders`, `/orders/[id]`).
- **Real-Time Client Concierge & Notifications:**
  - **SignalR Live Chat Widget** (`ATELIER CONCIERGE`) for direct customer-to-admin messaging.
  - **Live Email Notification Bell** powered by **SSE** (`/api/v1/emails/stream`).
- **Responsive Design:** Verified desktop (`1280x800`) and mobile (`375x812`) layouts with mobile navigation.

### Admin Dashboard (`/admin`)
- **Products & Categories Management:** Create, edit, and delete products (with multi-image upload, variants, and coupons) and categories.
- **Users & Role Management:** Search registered users and manage `Admin` / `Customer` roles.
- **Admin Live Chat:** View client conversations and reply in real time via SignalR.
- **Email SSE Stream:** Queue emails via Hangfire and monitor live delivery events.

### Backend Architecture (`api/`)
- **Vertical Slice Architecture:** Modular feature folders (`Account`, `Basket`, `Categories`, `Chat`, `Checkout`, `Comments`, `Emails`, `Favorites`, `Orders`, `Products`, `Shared`).
- **Authentication & Security:**
  - **ASP.NET Core Identity** with email confirmation, password reset, and seeded `Admin` & `Customer` roles (`RoleSeeder`).
  - **JWT + Refresh Token Rotation:** 64-byte refresh tokens with reuse detection and secure `HttpOnly` cookies.
  - **Rate Limiting & Security Headers:** Fixed-window global and `auth` rate limiters, CSP/security headers, and global exception handling.
- **Database & Caching:** **PostgreSQL 17** (EF Core + Npgsql) and **Redis 7** (`StackExchange.Redis`).

---

## 🏗️ Project Structure

```text
shopping-asp-main-main/
├── api/                          # ASP.NET Core (.NET 10) Vertical Slice API
│   ├── Account/                  # Auth, Identity, JWT, Refresh Tokens, Roles, Address
│   ├── Basket/                   # Redis-backed Shopping Bag
│   ├── Categories/               # Category CRUD
│   ├── Chat/                     # SignalR Hub & Conversation Endpoints
│   ├── Checkout/                 # Delivery Methods, Coupons & Stripe PaymentIntent
│   ├── Comments/                 # Product Reviews
│   ├── Emails/                   # MailKit + Hangfire + SSE Stream
│   ├── Favorites/                # Wishlist Endpoints
│   ├── Orders/                   # Order Creation & Tracking
│   ├── Products/                 # Catalog, Search, Pagination & Image Storage
│   ├── Shared/                   # DbContext, Middleware, Helpers
│   ├── Program.cs
│   └── Dockerfile
│
├── web/                          # Next.js 15 + React 19 + Tailwind CSS 4 Frontend
│   ├── src/
│   │   ├── app/                  # App Router Pages & API Proxy (/api/v1/[...path])
│   │   ├── admin/                # Admin Dashboard (/admin)
│   │   ├── account/              # Auth & Profile Pages
│   │   ├── basket/               # Bag Drawer & API
│   │   ├── chat/                 # SignalR Client & Concierge Widget
│   │   ├── checkout/             # Checkout Flow
│   │   ├── comments/             # Product Reviews
│   │   ├── emails/               # SSE Notification Bell
│   │   ├── favorites/            # Wishlist Page
│   │   ├── orders/               # Orders List & Detail
│   │   ├── products/             # Storefront & Product Detail
│   │   └── shared/               # API Client, Zustand Store, Header/Footer
│   ├── e2e/
│   │   └── full-site.spec.ts     # Playwright End-to-End Test Suite (13 tests)
│   ├── playwright.config.ts
│   └── Dockerfile
│
└── docker-compose.yml            # Full stack: postgres, redis, api, web
```

---

## 🚀 Getting Started (Docker Compose — Recommended)

### Prerequisites
- [Docker Desktop](https://www.docker.com/products/docker-desktop/)

### Run the Full Stack
```bash
cd shopping-asp-main-main
docker compose up -d --build
```

Services will be available at:
- **Web Storefront:** `http://localhost:3002`
- **API & Swagger:** `http://localhost:8081/swagger`
- **PostgreSQL:** `localhost:5432` (`shopping_ecommerce`)
- **Redis:** `localhost:6380`

### Default Seeded Accounts (`RoleSeeder`)
| Role | Email | Password |
|---|---|---|
| **Admin** | `admin@shopping.com` | `Admin@123456` |
| **Customer** | `customer@shopping.com` | `Customer@123456` |

---

## 🧪 End-to-End Testing (Playwright)

The E2E suite in `web/e2e/full-site.spec.ts` covers **Guest**, **Customer** (RBAC + full shopping flow), and **Admin** (all 5 dashboard tabs), plus desktop (`1280x800`) and mobile (`375x812`) responsive checks:

```bash
cd web
npx playwright test --reporter=list
```

---

## 👨‍💻 Author

Developed by **[Ahmed Bassal](https://github.com/ahmed-Basal)**
