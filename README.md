<p align="center">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/assets/curated-logo-static.png" />
    <source srcset="docs/assets/curated-logo-animated.gif" type="image/gif" />
    <img src="docs/assets/curated-logo-static.png" alt="CURATED Luxury E-Commerce" width="640" height="180" />
  </picture>
</p>

<h1 align="center">CURATED</h1>

<p align="center">
  <strong>Self-hosted luxury e-commerce storefront and admin platform, ready in one command.</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/.NET-10.0-512BD4?logo=dotnet&logoColor=white" alt=".NET 10" />
  <img src="https://img.shields.io/badge/Next.js-15-000000?logo=nextdotjs&logoColor=white" alt="Next.js 15" />
  <img src="https://img.shields.io/badge/SQL%20Server-Azure%20SQL-CC2927?logo=microsoftsqlserver&logoColor=white" alt="Azure SQL / SQL Server" />
  <img src="https://img.shields.io/badge/Redis-Upstash%207-DC382D?logo=redis&logoColor=white" alt="Redis" />
  <img src="https://img.shields.io/badge/Playwright-13%2F13%20Passing-2EAD33?logo=playwright&logoColor=white" alt="Playwright 13/13 Passing" />
</p>

Skip wiring JWT auth, Redis carts, Stripe payments, SignalR live chat, and admin dashboards from scratch. Run a full-stack **ASP.NET Core 10 Vertical Slice API** + **Next.js 15** store locally or in production on **Azure App Service + Azure SQL + Upstash Redis**.

---

## Live Demo (Azure Free Tier)

- **Storefront:** https://curated-egypt-web.azurewebsites.net
- **API Swagger Docs:** https://curated-egypt-api.azurewebsites.net/swagger
- **Health Check (SQL Server & Redis):** https://curated-egypt-api.azurewebsites.net/health

> **Note:** Hosted on Azure Free Tier (`F1` App Service + Azure SQL Serverless `AutoPause`), so the first request after idle may take ~20–40 seconds to wake up.

---

## Quick Start

**Prerequisites:** [Docker Desktop](https://www.docker.com/products/docker-desktop/)

```bash
git clone https://github.com/ahmed-Basal/CURATED.git
cd CURATED/shopping-asp-main-main
docker compose up -d --build
# → Storefront: http://localhost:3002 | API Docs: http://localhost:8081/swagger
```

### Seeded Accounts (`RoleSeeder`)

| Role | Email | Password | Access |
|---|---|---|---|
| **Admin** | `admin@shopping.com` | `Admin@123456` | Full `/admin` dashboard, catalog, users, live chat, email stream |
| **Customer** | `customer@shopping.com` | `Customer@123456` | Storefront, wishlist, reviews, Redis bag, checkout, orders, concierge chat |

---

## Visual Tour

### Storefront & Shopping Flow
| Desktop Storefront (`/`) | Product Detail & Variants (`/products/[id]`) |
| :---: | :---: |
| <img src="docs/assets/screenshots/storefront.png" alt="CURATED Desktop Storefront" width="480" /> | <img src="docs/assets/screenshots/product-detail.png" alt="Product Detail with Color and Size Variants" width="480" /> |

| Redis Bag Drawer | Saved Wishlist (`/favorites`) |
| :---: | :---: |
| <img src="docs/assets/screenshots/bag-drawer.png" alt="Slide-Over Redis Shopping Bag Drawer" width="480" /> | <img src="docs/assets/screenshots/favorites.png" alt="Saved Wishlist Page" width="480" /> |

### Checkout, Orders & Account
| Checkout & Delivery (`/checkout`) | Orders History (`/orders`) |
| :---: | :---: |
| <img src="docs/assets/screenshots/checkout.png" alt="Checkout with Shipping, Delivery, Coupons, and Stripe" width="480" /> | <img src="docs/assets/screenshots/orders.png" alt="Order History and Tracking" width="480" /> |

| Account & Saved Address (`/account`) | Mobile Responsive (`375x812`) |
| :---: | :---: |
| <img src="docs/assets/screenshots/account.png" alt="Account Profile and Saved Address" width="480" /> | <img src="docs/assets/screenshots/mobile-storefront.png" alt="Mobile Responsive Storefront" width="210" /> |

### Admin Dashboard & Live Concierge
| Admin Dashboard (`/admin`) | SignalR Live Concierge Chat |
| :---: | :---: |
| <img src="docs/assets/screenshots/admin-dashboard.png" alt="5-Tab Admin Dashboard" width="480" /> | <img src="docs/assets/screenshots/concierge-chat.png" alt="Real-Time SignalR Concierge Chat Widget" width="480" /> |

### Background Jobs & Infrastructure
| Hangfire Background Jobs (`/hangfire`) | Health Check — PostgreSQL & Redis (`/health`) |
| :---: | :---: |
| <img src="docs/assets/screenshots/hangfire-dashboard.png" alt="Hangfire Background Jobs Dashboard" width="480" /> | <img src="docs/assets/screenshots/health-redis.png" alt="PostgreSQL and Redis Health Check" width="480" /> |

---

## Key Features

- **Zero-setup auth & RBAC** — ASP.NET Core Identity, JWT + 64-byte Refresh Token rotation in `HttpOnly` cookies, and `Admin` / `Customer` role enforcement.
- **Redis-backed shopping bag** — Persistent cart with instant quantity updates, item removal, and automatic TTL expiration.
- **Real-time concierge & alerts** — SignalR live chat between customers and admins, plus Hangfire-queued email notifications streamed via SSE.
- **5-tab Admin Dashboard** — Manage products (multi-image upload, variants, coupons), categories, user roles, live client chat, and email events at `/admin`.
- **Checkout ready for production** — Shipping address management, delivery methods, coupon validation, order tracking (`/orders`), and optional Stripe PaymentIntents.
- **Verified end-to-end** — 13 Playwright E2E tests covering Guest, Customer, Admin, and responsive desktop (`1280x800`) + mobile (`375x812`) viewports.

---

## Architecture

```mermaid
graph LR
    User["Browser (Desktop / Mobile)"] --> Web["Next.js 15 Web (:3002)"]
    Web -->|"/api/v1/* Proxy"| API["ASP.NET Core 10 API (:8081)"]
    User -->|"SignalR / SSE"| API
    API --> SQL["Azure SQL / SQL Server (:1433)"]
    API --> Redis["Upstash Redis / Redis 7 (:6379)"]
    API --> Jobs["Hangfire + MailKit + Stripe"]
```

---

## Deployment Options

| Method | Target | When to use |
|---|---|---|
| **Azure App Service (Free F1)** | Azure App Service (`F1`) + Azure SQL (`AutoPause`) + Upstash Redis | Zero-cost live portfolio demo |
| **Docker Compose** | VPS (Hetzner / DigitalOcean / EC2) + Caddy or Nginx | Self-hosted production |
| **Managed Containers** | Railway / Render / Fly.io (`api/Dockerfile` + `web/Dockerfile`) | Zero server maintenance |
| **Local Dev** | `dotnet run` (`:5239`) + `npm run dev` (`:3000`) | Contributing and debugging |

### Local Development (Without Docker for App)

Start SQL Server (`localhost:1433`) and Redis (`localhost:6379`), then run:

```bash
# Terminal 1 — Backend API (http://localhost:5239)
cd shopping-asp-main-main/api
dotnet run --launch-profile http

# Terminal 2 — Frontend Web (http://localhost:3000)
cd shopping-asp-main-main/web
npm install
npm run dev
```

---

## Configuration

| Variable | Default / Location | Purpose |
|---|---|---|
| `ConnectionStrings__DefaultConnection` | `Server=localhost,1433;Database=shopping_ecommerce;...` | SQL Server / Azure SQL connection string |
| `ConnectionStrings__Redis` | `redis:6379` or `rediss://...` | Redis / Upstash TLS connection string |
| `Token__Secret` | `api/appsettings.Development.json` | HMAC-SHA512 JWT signing key (**replace in production**) |
| `API_ORIGIN` | `http://api:8080` (Docker) / `http://localhost:5239` (local) | Next.js server-side API proxy target |
| `NEXT_PUBLIC_API_PUBLIC_URL` | `http://localhost:8081` | Browser-side SignalR Hub URL |
| `StripeSettings__*` | Empty in dev | Optional Stripe keys for PaymentIntent & webhooks |

> **Production Note:** Replace `Token__Secret` and `POSTGRES_PASSWORD`, set `ASPNETCORE_ENVIRONMENT=Production`, and enable `ForwardedHeaders` in `api/Program.cs` so the rate limiter (`80 req / 30s`) tracks real client IPs behind a reverse proxy.

---

## End-to-End Tests (Playwright)

```bash
cd shopping-asp-main-main/web
npx playwright test --reporter=list
```

Runs 13 automated browser tests across **Guest**, **Customer**, and **Admin** roles, verifying storefront discovery, auth/RBAC, checkout, admin tabs, and zero horizontal overflow on desktop & mobile.

---

## Author

Built by **[Ahmed Bassal](https://github.com/ahmed-Basal)**.
