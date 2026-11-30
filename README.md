<p align="center">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/assets/curated-logo-static.png" />
    <source srcset="docs/assets/curated-logo-animated.gif" type="image/gif" />
    <img src="docs/assets/curated-logo-static.png" alt="CURATED Luxury E-Commerce" width="640" height="180" />
  </picture>
</p>

# CURATED

Full-stack e-commerce storefront and admin platform built with an **ASP.NET Core (.NET 10) Vertical Slice API** and a **Next.js 15 App Router** frontend, backed by **PostgreSQL 17**, **Redis 7**, **SignalR**, and **Hangfire**.

## Why CURATED

- **Vertical Slice Backend (`api/`):** Feature-isolated modules (`Account`, `Products`, `Categories`, `Basket`, `Orders`, `Checkout`, `Comments`, `Favorites`, `Chat`, `Emails`) with EF Core + Npgsql and minimal boilerplate.
- **Luxury Storefront & Admin (`web/`):** Next.js 15 + React 19 + Tailwind CSS 4 UI with product variants, Redis-backed bag drawer, wishlist, order tracking, live SignalR concierge chat, SSE email notifications, and a 5-tab Admin Dashboard (`/admin`).
- **Production-Ready Auth & RBAC:** ASP.NET Core Identity, JWT access tokens, 64-byte Refresh Token rotation in `HttpOnly` cookies, and `Admin` / `Customer` role enforcement.
- **Verified End-to-End:** 13 Playwright E2E tests covering Guest, Customer, Admin, and responsive desktop (`1280x800`) + mobile (`375x812`) layouts.

## Quick Start (Docker Compose)

Prerequisites: [Docker Desktop](https://www.docker.com/products/docker-desktop/).

```bash
git clone https://github.com/ahmed-Basal/shopping-asp-main-main.git
cd shopping-asp-main-main/shopping-asp-main-main
docker compose up -d --build
```

| Service | URL / Port | Description |
|---|---|---|
| `web` | `http://localhost:3002` | Next.js 15 Storefront & Admin UI |
| `api` | `http://localhost:8081` | ASP.NET Core 10 API (`/swagger` for OpenAPI) |
| `postgres` | `localhost:5432` | PostgreSQL 17 (`shopping_ecommerce`) |
| `redis` | `localhost:6380` | Redis 7 (Shopping Bag cache) |

## Usage & Seeded Accounts

On startup in Development, `RoleSeeder` seeds two accounts:

| Role | Email | Password | Capabilities |
|---|---|---|---|
| **Admin** | `admin@shopping.com` | `Admin@123456` | Full catalog, categories, users/roles, SignalR chat, email SSE stream (`/admin`) |
| **Customer** | `customer@shopping.com` | `Customer@123456` | Browse, wishlist, reviews, Redis bag, checkout, orders, concierge chat |

## Local Development (Without Docker for App)

Start PostgreSQL (`localhost:5432`) and Redis (`localhost:6379`), then run the API and Web separately:

```bash
# 1. Backend API (http://localhost:5239)
cd shopping-asp-main-main/api
dotnet run --launch-profile http

# 2. Frontend Web (http://localhost:3000)
cd shopping-asp-main-main/web
npm install
npm run dev
```

## Configuration

| Variable | Default / Location | Purpose |
|---|---|---|
| `ConnectionStrings__DefaultConnection` | `Host=postgres;Port=5432;Database=shopping_ecommerce;...` | PostgreSQL connection string |
| `ConnectionStrings__Redis` | `redis:6379` | Redis connection string |
| `Token__Secret` | `api/appsettings.Development.json` | HMAC-SHA512 JWT signing key (replace in production) |
| `API_ORIGIN` | `http://api:8080` (Docker) / `http://localhost:5239` (local) | Next.js server-side API proxy target |
| `NEXT_PUBLIC_API_PUBLIC_URL` | `http://localhost:8081` | Browser-side SignalR Hub URL |
| `StripeSettings__*` | Empty in dev | Optional Stripe keys for PaymentIntent & webhooks |

> **Note:** Before deploying to production behind a reverse proxy, replace `Token__Secret` and `POSTGRES_PASSWORD`, set `ASPNETCORE_ENVIRONMENT=Production`, and configure `ForwardedHeaders` so the API rate limiter (`80 req / 30s`) tracks real client IPs.

## End-to-End Tests (Playwright)

```bash
cd shopping-asp-main-main/web
npx playwright test --reporter=list
```

Covers storefront discovery, product variants, guest gates, registration, Customer RBAC + checkout, Admin 5-tab dashboard, and desktop/mobile overflow checks (`13/13` passing).

## Project Structure

```text
shopping-asp-main-main/
├── docs/assets/                   # Brand SVG logo, motion spec & animation recipe
└── shopping-asp-main-main/
    ├── api/                       # ASP.NET Core 10 Vertical Slice API
    │   ├── Account/               # Identity, JWT, Refresh Tokens, Roles, Address
    │   ├── Basket/                # Redis Shopping Bag
    │   ├── Categories/            # Category CRUD
    │   ├── Chat/                  # SignalR Hub & History
    │   ├── Checkout/              # Delivery Methods, Coupons & Stripe
    │   ├── Comments/              # Product Reviews
    │   ├── Emails/                # MailKit, Hangfire & SSE Stream
    │   ├── Favorites/             # Wishlist
    │   ├── Orders/                # Order Creation & Tracking
    │   ├── Products/              # Catalog, Search, Pagination & Media
    │   └── Shared/                # AppDbContext, Middleware, Helpers
    ├── web/                       # Next.js 15 App Router Frontend + Playwright E2E
    └── docker-compose.yml
```

## Author

Built by **[Ahmed Bassal](https://github.com/ahmed-Basal)**.
