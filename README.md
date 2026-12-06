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
  <img src="https://img.shields.io/badge/Azure-App%20Service%20%2B%20SQL-0078D4?logo=microsoftazure&logoColor=white" alt="Microsoft Azure" />
  <img src="https://img.shields.io/badge/SQL%20Server-Azure%20SQL-CC2927?logo=microsoftsqlserver&logoColor=white" alt="Azure SQL / SQL Server" />
  <img src="https://img.shields.io/badge/Redis-Upstash%207-DC382D?logo=redis&logoColor=white" alt="Redis" />
  <img src="https://img.shields.io/badge/Playwright-13%2F13%20Passing-2EAD33?logo=playwright&logoColor=white" alt="Playwright 13/13 Passing" />
</p>

Skip wiring JWT auth, Redis carts, Stripe payments, SignalR live chat, and admin dashboards from scratch. Run a full-stack **ASP.NET Core 10 Vertical Slice API** + **Next.js 15** store locally or in production on **Microsoft Azure (App Service + Azure SQL Serverless) + Upstash Redis**.

---

## Live Demo (Microsoft Azure Free Tier)

| Service | Live URL | Runtime |
|---|---|---|
| **Storefront (Web)** | https://curated-egypt-web.azurewebsites.net | Next.js 15 Standalone (`NODE\|22-lts`) |
| **API Swagger Docs** | https://curated-egypt-api.azurewebsites.net/swagger | ASP.NET Core 10 (`DOTNETCORE\|10.0`) |
| **Health Check** | https://curated-egypt-api.azurewebsites.net/health | Live Azure SQL + Upstash Redis probes |

Sample response from `GET /health`:

```json
{
  "status": "Healthy",
  "checks": [
    { "name": "sqlserver", "status": "Healthy", "description": "SQL Server is reachable." },
    { "name": "redis", "status": "Healthy", "description": "Redis ping: 129.6ms" }
  ]
}
```

> **Cold-Start Note:** Hosted on Azure Free Tier (`F1` Linux App Service Plan without Always-On + Azure SQL Serverless `AutoPause` after 60 min idle). The very first request after an idle period may take **~20–45 seconds** (or need a single refresh) while the App Services and Azure SQL resume.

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
| Hangfire Background Jobs (`/hangfire`) | Health Check (`/health`) |
| :---: | :---: |
| <img src="docs/assets/screenshots/hangfire-dashboard.png" alt="Hangfire Background Jobs Dashboard" width="480" /> | <img src="docs/assets/screenshots/health-redis.png" alt="Database and Redis Health Check" width="480" /> |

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
    User["Browser (Desktop / Mobile)"] -->|"HTTPS (TLS 1.2+)"| Web["curated-egypt-web (Next.js 15 Standalone, Node 22)"]
    Web -->|"/api/v1/* & /images/* Proxy"| API["curated-egypt-api (ASP.NET Core 10, .NET 10)"]
    User -->|"SignalR /hubs/chat + /api/hub-token"| API
    API -->|"EF Core Retry Policy (TLS)"| SQL["Azure SQL Serverless (curateddb, GP_S_Gen5 Free Limit)"]
    API -->|"rediss:// (TLS)"| Redis["Upstash Redis (Cart & Cache)"]
    API --> Jobs["Hangfire (In-Memory on F1) + MailKit + Stripe"]
```

---

## Azure Cloud Deployment (Detailed)

The live deployment runs **100% on zero-cost tiers** inside a single Azure Resource Group (`curated-azure-rg`, region `centralindia`) paired with Upstash Redis.

### 1. Provisioned Azure Resources

| Resource | Name | Type / Runtime | Tier / SKU | Key Configuration |
|---|---|---|---|---|
| **Resource Group** | `curated-azure-rg` | Azure Resource Group | — | Region: `Central India` (`centralindia`) |
| **App Service Plan** | `curated-free-plan` | Linux App Service Plan | `F1` (Free) | Shared Linux plan hosting both API and Web apps (`alwaysOn: false`) |
| **Backend Web App** | `curated-egypt-api` | Azure App Service (`app,linux`) | `DOTNETCORE\|10.0` | Startup: `dotnet /home/site/wwwroot/api.dll`, Port `8080`, `httpsOnly: true`, `minTlsVersion: 1.2`, `ftpsState: FtpsOnly` |
| **Frontend Web App** | `curated-egypt-web` | Azure App Service (`app,linux`) | `NODE\|22-lts` | Startup: `node /home/site/wwwroot/server.js`, Port `8080`, `httpsOnly: true`, `minTlsVersion: 1.2`, `ftpsState: FtpsOnly` |
| **SQL Logical Server** | `curated-sql-in26` | Azure SQL Server (`v12.0`) | — | FQDN: `curated-sql-in26.database.windows.net`, Firewall rule: `AllowAzureServices` (`0.0.0.0`–`0.0.0.0`) |
| **SQL Database** | `curateddb` | Azure SQL Serverless | `GP_S_Gen5` (`useFreeLimit: true`) | `0.5–1` vCore, `32 GB` max size, `autoPauseDelay: 60` min, `freeLimitExhaustionBehavior: AutoPause` |
| **External Cache** | Upstash Redis | Managed Redis | Free Tier | TLS (`rediss://`) connection for shopping bags and caching |

### 2. Engineering Changes Made for Azure

- **PostgreSQL → Azure SQL (SQL Server) Migration:** Swapped `Npgsql.EntityFrameworkCore.PostgreSQL` and `Hangfire.PostgreSql` for `Microsoft.EntityFrameworkCore.SqlServer` (`10.0.3`) and `Hangfire.SqlServer` (`1.8.25`), generated a clean SQL Server baseline migration (`20261206000219_InitialSqlServer`), and replaced `PostgresHealthCheck` with `SqlServerHealthCheck` (`SELECT 1` with 5s timeout).
- **Serverless AutoPause Resilience:** Enabled EF Core execution strategy retries (`EnableRetryOnFailure(maxRetryCount: 5, maxRetryDelay: 15s)`) in `api/Program.cs` and increased the startup migration command timeout (`120s`) so `db.Database.MigrateAsync()` and live requests survive cold resumes from Azure SQL `AutoPause`.
- **AutoPause-Friendly Hangfire (`Hangfire__UseInMemory=true`):** Persistent Hangfire SQL storage polls the database continuously, which would prevent Azure SQL Serverless from pausing and exhaust monthly free vCore seconds. Setting `Hangfire__UseInMemory=true` switches Hangfire to `InMemoryStorage` on F1 while keeping `Cron.Daily` token cleanup and `AdminDashboardAuthorizationFilter` active in Production.
- **Upstash Redis TLS URI Parser:** Added `ParseRedisConfiguration()` in `api/Program.cs` to natively parse `redis://` and `rediss://` connection URLs (SSL toggle, URL-unescaped username/password, `AbortOnConnectFail = false`, 5s connect/sync timeouts).
- **Cross-Origin SignalR Auth Bridge (`/api/hub-token`):** Because `curated-egypt-web` and `curated-egypt-api` live on separate `*.azurewebsites.net` hosts, browser WebSocket/SignalR connections cannot automatically attach the storefront's `HttpOnly` cookie. Added `web/src/app/api/hub-token/route.ts` to read `authToken` server-side (`Cache-Control: no-store`) and supply it via `accessTokenFactory` in `web/src/chat/useChatHub.ts`, which `Program.cs` validates from `?access_token=` on `/hubs/chat`.
- **Next.js Standalone Bundle & Server-Side API Proxy:** Enabled `output: "standalone"` in `web/next.config.ts` so `curated-egypt-web` deploys as a minimal self-contained `server.js` bundle without shipping full `node_modules`. All REST calls route through `web/src/app/api/v1/[...path]/route.ts` (`API_ORIGIN`) forwarding cookies, `Set-Cookie`, and `X-Forwarded-*` headers.
- **Reverse Proxy & Production Hardening:** Configured `ForwardedHeaders` (`X-Forwarded-For`, `X-Forwarded-Proto`, `ForwardLimit = 2`) in `api/Program.cs` so the IP rate limiter (`80 req / 30s` global, `15 req / 60s` auth) tracks real client IPs behind Azure's front-end proxy. Production CORS is restricted to `Cors__AllowedOrigins__0`, and `Swagger__Enabled=true` exposes interactive API docs for the live demo.

### 3. Azure App Service Environment Configuration

#### Backend (`curated-egypt-api`)

| App Setting | Azure Value / Format | Purpose |
|---|---|---|
| `ASPNETCORE_ENVIRONMENT` | `Production` | Enables production CORS, `AdminDashboardAuthorizationFilter`, and hardened cookies |
| `ASPNETCORE_URLS` | `http://+:8080` | Binds Kestrel inside Linux App Service container |
| `WEBSITES_PORT` | `8080` | Tells Azure App Service which port the app listens on |
| `ConnectionStrings__DefaultConnection` | `Server=tcp:curated-sql-in26.database.windows.net,1433;Initial Catalog=curateddb;...` | Azure SQL Serverless connection string (with `Encrypt=True`) |
| `ConnectionStrings__Redis` | `rediss://default:<token>@<host>.upstash.io:6379` | Upstash Redis TLS URI |
| `Token__Secret` | `<64+ char random secret>` | HMAC-SHA512 JWT signing key |
| `Token__Issuer` | `https://curated-egypt-api.azurewebsites.net` | JWT issuer validation |
| `Cors__AllowedOrigins__0` | `https://curated-egypt-web.azurewebsites.net` | Allowed storefront origin with credentials |
| `EmailSetting__BaseUrl` | `https://curated-egypt-web.azurewebsites.net` | Base URL for verification and password-reset links |
| `Hangfire__UseInMemory` | `true` | Prevents background SQL polling from waking Azure SQL AutoPause |
| `Swagger__Enabled` | `true` | Keeps `/swagger` accessible on the live portfolio demo |

#### Frontend (`curated-egypt-web`)

| App Setting | Azure Value | Purpose |
|---|---|---|
| `NODE_ENV` | `production` | Production Next.js runtime mode |
| `HOSTNAME` | `0.0.0.0` | Listens on all container interfaces |
| `PORT` | `8080` | Next.js standalone server port |
| `WEBSITES_PORT` | `8080` | Azure App Service ingress port mapping |
| `API_ORIGIN` | `https://curated-egypt-api.azurewebsites.net` | Server-side proxy target for `/api/v1/*` and `/images/*` |
| `NEXT_PUBLIC_API_PUBLIC_URL` | `https://curated-egypt-api.azurewebsites.net` | Browser-side SignalR Hub origin (also set at `npm run build` time) |

### 4. Reproducing the Azure Deployment via CLI

```bash
# 1. Create Resource Group & Free Linux App Service Plan
az group create -n curated-azure-rg -l centralindia
az appservice plan create -n curated-free-plan -g curated-azure-rg --is-linux --sku F1

# 2. Provision Azure SQL Server + Free-Limit Serverless Database + Firewall
az sql server create -n curated-sql-in26 -g curated-azure-rg -l centralindia \
  -u <SQL_ADMIN_USER> -p "<SQL_STRONG_PASSWORD>"
az sql server firewall-rule create -g curated-azure-rg -s curated-sql-in26 \
  -n AllowAzureServices --start-ip-address 0.0.0.0 --end-ip-address 0.0.0.0
az sql db create -g curated-azure-rg -s curated-sql-in26 -n curateddb \
  --edition GeneralPurpose --compute-model Serverless --family Gen5 \
  --capacity 1 --min-capacity 0.5 --auto-pause-delay 60 \
  --use-free-limit true --free-limit-exhaustion-behavior AutoPause

# 3. Create Backend & Frontend Linux Web Apps (HTTPS-only)
az webapp create -g curated-azure-rg -p curated-free-plan -n curated-egypt-api --runtime "DOTNETCORE:10.0"
az webapp create -g curated-azure-rg -p curated-free-plan -n curated-egypt-web --runtime "NODE:22-lts"
az webapp update -g curated-azure-rg -n curated-egypt-api --https-only true
az webapp update -g curated-azure-rg -n curated-egypt-web --https-only true

# 4. Configure Startup Commands & App Settings (substitute real secrets)
az webapp config set -g curated-azure-rg -n curated-egypt-api \
  --startup-file "dotnet /home/site/wwwroot/api.dll"
az webapp config set -g curated-azure-rg -n curated-egypt-web \
  --startup-file "node /home/site/wwwroot/server.js"

az webapp config appsettings set -g curated-azure-rg -n curated-egypt-api --settings \
  ASPNETCORE_ENVIRONMENT=Production \
  ASPNETCORE_URLS="http://+:8080" \
  WEBSITES_PORT=8080 \
  Token__Issuer="https://curated-egypt-api.azurewebsites.net" \
  Token__Secret="<YOUR_64_CHAR_SECRET>" \
  Cors__AllowedOrigins__0="https://curated-egypt-web.azurewebsites.net" \
  EmailSetting__BaseUrl="https://curated-egypt-web.azurewebsites.net" \
  Hangfire__UseInMemory=true \
  Swagger__Enabled=true \
  ConnectionStrings__DefaultConnection="<YOUR_AZURE_SQL_CONNECTION_STRING>" \
  ConnectionStrings__Redis="<YOUR_UPSTASH_REDISS_URI>"

az webapp config appsettings set -g curated-azure-rg -n curated-egypt-web --settings \
  NODE_ENV=production HOSTNAME=0.0.0.0 PORT=8080 WEBSITES_PORT=8080 \
  API_ORIGIN="https://curated-egypt-api.azurewebsites.net" \
  NEXT_PUBLIC_API_PUBLIC_URL="https://curated-egypt-api.azurewebsites.net"

# 5. Build & Zip-Deploy Backend (.NET 10)
cd shopping-asp-main-main/api
dotnet publish api.csproj -c Release -o ./publish /p:UseAppHost=false
# Zip contents of ./publish -> api.zip, then:
az webapp deploy -g curated-azure-rg -n curated-egypt-api --src-path api.zip --type zip

# 6. Build & Zip-Deploy Frontend (Next.js 15 Standalone)
cd ../web
NEXT_PUBLIC_API_PUBLIC_URL="https://curated-egypt-api.azurewebsites.net" npm run build
cp -r public .next/standalone/public
cp -r .next/static .next/standalone/.next/static
# Zip contents of .next/standalone -> web.zip, then:
az webapp deploy -g curated-azure-rg -n curated-egypt-web --src-path web.zip --type zip
```

---

## Other Deployment Options

| Method | Target | When to use |
|---|---|---|
| **Azure App Service (Free F1)** | Azure App Service (`F1`) + Azure SQL Serverless (`AutoPause`) + Upstash Redis | Zero-cost live portfolio demo (current live setup) |
| **Docker Compose** | VPS (Hetzner / DigitalOcean / EC2) + Caddy (`Caddyfile`) or Nginx | Self-hosted production with persistent containers |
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
| `Hangfire__UseInMemory` | `false` (`true` on Azure Free Tier) | Runs Hangfire in memory instead of SQL Server storage |
| `Swagger__Enabled` | `false` outside Development | Toggles `/swagger` in non-Development environments |
| `StripeSettings__*` | Empty in dev | Optional Stripe keys for PaymentIntent & webhooks |

> **Production Note:** Replace `Token__Secret` and `MSSQL_SA_PASSWORD` (for Docker) with strong secrets, set `ASPNETCORE_ENVIRONMENT=Production`, and configure `Cors__AllowedOrigins__0` to your storefront origin. `ForwardedHeaders` is pre-configured in `api/Program.cs` so the rate limiter (`80 req / 30s`) tracks real client IPs behind reverse proxies.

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
