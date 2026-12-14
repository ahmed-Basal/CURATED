# CURATED — Architecture Blueprint

> **Architecture Style:** Feature-First Vertical Slice Architecture (`backend/<Feature>/Commands|Queries`) with lightweight CQRS (`ICommand<T>`, `IQuery<T>`, `Result<T>`)  
> **Backend:** .NET 10 / ASP.NET Core Minimal APIs / EF Core 10 (SQL Server & Azure SQL Serverless) / StackExchange.Redis (Upstash TLS & Redis 7) / Hangfire / OutputCache / SignalR / Native .NET 10 SSE  
> **Frontend (Web):** Next.js 15.3 (App Router, Standalone) / React 19.1 / TypeScript / Tailwind CSS 4 / TanStack Query / Zustand / React Hook Form + Zod / Stripe Elements  
> **Frontend (Mobile):** React Native 0.88 (Expo SDK 58 + Expo Router) / TypeScript / Redux Toolkit + RTK Query (`baseQueryWithReauth`) / `expo-secure-store` / `expo-image-picker` / SignalR  
> **Identity:** ASP.NET Core Identity + HMAC-SHA512 JWT + 64-Byte Rotating Refresh Tokens in `HttpOnly` Cookies (`SameSite=Lax`)  
> **Cloud Deployment:** Zero-Cost Azure (`F1 Free` Linux App Services + Azure SQL Serverless Free Offer with `AutoPause` + Upstash Redis Free Tier)

---

## 1. Repository & Project Topology

```text
CURATED/
├── README.md                                # Showcase overview, engineering deep dives & $0/mo Azure guide
├── ARCHITECTURE.md                          # This architectural blueprint
├── CURATED.slnx                             # .NET 10 solution file pointing to backend/api.csproj
├── docker-compose.yml                       # Local 4-service stack (SQL Server 2022, Redis 7, API, Web)
├── docker-compose.prod.yml                  # Production VPS stack (Caddy + Postgres + Redis + API + Web)
├── Caddyfile                                # Automatic HTTPS reverse proxy config for VPS Docker deployments
├── .env.example                             # Environment template
├── backend/                                 # Single-Project .NET 10 Feature-First Vertical Slice API
│   ├── api.csproj                           # .NET 10 Web API project
│   ├── Dockerfile                           # Multi-stage .NET 10 SDK → ASP.NET 10 runtime (:8080)
│   ├── Program.cs                           # Composition root, middleware pipeline, retry policies & seeders
│   ├── Shared/                              # AppDbContext, Cqrs, Result, IEndpoint, ValidationFilter,
│   │                                        # IdempotencyFilter, Observability (OTel + CorrelationId),
│   │                                        # Outbox/ (OutboxMessage, OutboxSignal, OutboxDispatcher, Worker, Admin),
│   │                                        # HealthChecks, SecurityHeadersMiddleware, GlobalExceptionHandler,
│   │                                        # ImageStorage (LocalDisk + S3/R2), CatalogSeeder, Migrations/
│   ├── Account/                             # AppUser, Address, RefreshToken (TokenHash), AuthHelpers (TokenHasher,
│   │                                        # TokenGenerator, AuthCookieHelper), RoleSeeder, ExpiredTokenCleanupJob
│   ├── Basket/                              # CustomerBasket, BasketRedisStore (3-day TTL), Commands/ & Queries/
│   ├── Categories/                          # Category entity, Commands/ & Queries/
│   ├── Chat/                                # ChatMessage, ChatHub (SignalR /hubs/chat, ExecuteUpdateAsync), Queries/
│   ├── Checkout/                            # DeliveryMethod, ProcessedWebhookEvent, Commands/ (CreatePaymentIntent, StripeWebhook)
│   ├── Comments/                            # Comment entity, Commands/ & Queries/
│   ├── Emails/                              # EmailService (MailKit), EmailBackgroundJob, EmailEventBroadcaster
│   │                                        # (bounded Channel<T> + Redis Pub/Sub), Commands/ & Queries/StreamEmailEvents (SSE)
│   ├── Favorites/                           # Favorite entity, Commands/ToggleFavorite & Queries/GetMyFavorites
│   ├── Orders/                              # Order, OrderItem, ShippingAddress, PendingOrderExpirationJob, Commands/ & Queries/
│   └── Products/                            # Product (SQL Server rowversion Version), Photo, Commands/ (incl. CreatePresignedUpload) & Queries/
├── frontend/                                # Next.js 15.3 App Router + Server-Side Proxy (output: "standalone")
│   ├── Dockerfile                           # Multi-stage Node 22 Alpine standalone build
│   ├── next.config.ts                       # output: "standalone", unoptimized images
│   ├── e2e/full-site.spec.ts                # 13 Playwright E2E tests (Guest, Customer, Admin, Mobile & Desktop)
│   └── src/
│       ├── app/                             # Pages + Route Handlers:
│       │   ├── api/v1/[...path]/            # Server-side REST proxy forwarding cookies & X-Forwarded-* headers
│       │   ├── api/v1/emails/stream/        # SSE proxy for live email delivery events
│       │   ├── api/hub-token/               # Reads HttpOnly authToken server-side for cross-origin SignalR
│       │   └── images/[...path]/            # Proxies uploaded product images from API wwwroot
│       ├── account/                         # Auth pages & profile/address management
│       ├── admin/                           # 5-tab Admin Dashboard (Products, Categories, Users, Chat, Emails)
│       ├── basket/                          # Slide-over Redis shopping bag drawer
│       ├── categories/                      # Category hooks & API client
│       ├── chat/                            # useChatHub (SignalR + accessTokenFactory) & CustomerChatWidget
│       ├── checkout/                        # Shipping, delivery methods, coupons & Stripe checkout flow
│       ├── comments/                        # Product reviews & comments
│       ├── emails/                          # useEmailStream (SSE), EmailNotificationBell & EmailSseToast
│       ├── favorites/                       # Saved wishlist page & mutations
│       ├── orders/                          # Order history & order detail tracking
│       ├── products/                        # EditorialHero, StorefrontPage, ProductDetailPage & variants
│       └── shared/                          # apiClient, Zustand store, AppHeader, AppFooter, FloatingBottomNav
├── mobile/                                  # React Native (Expo SDK 58 + Expo Router) + Redux Toolkit Mobile App
│   ├── app/                                 # File-based routes (index, products/[id], favorites, checkout,
│   │                                        # orders/, account, chat, admin, auth/{login,register,activate,forgot-password})
│   └── src/
│       ├── config/env.ts                    # Azure/local API base URL, SignalR URL & image resolver
│       ├── theme/tokens.ts                  # Exact CURATED design tokens (Bodoni Moda, Manrope, palette)
│       ├── services/                        # secureStorage (expo-secure-store) & signalRClient (Redux-synced hub)
│       ├── components/                      # AppHeader, EditorialHero, ProductCard, FloatingBottomNav, BagDrawerModal
│       └── store/
│           ├── api/curatedApi.ts            # RTK Query API with mutex-guarded 401 refresh-token rotation
│           ├── slices/                      # authSlice, basketSlice, uiSlice, chatSlice
│           └── __tests__/store.test.mjs     # Redux Toolkit store & selector unit tests
├── deploy/                                  # VPS bootstrap & deployment scripts (setup-vm.sh)
└── docs/assets/                             # Animated/static branding, local SVG badges & 20 web/mobile screenshots
```

---

## 2. Core Design Principles

### 1. Feature-First Vertical Slice Architecture & Lightweight CQRS

- Every business capability lives inside its own feature folder under `backend/<Feature>/` containing its domain entity, EF Core `IEntityTypeConfiguration`, `Commands/`, and `Queries/`.
- Each command or query is a self-contained static slice encapsulating `Request`, `Command`/`Query`, `Response`, FluentValidation `Validator`, `Handler` (`ICommandHandler<,>` / `IQueryHandler<,>`), and Minimal API `Endpoint` (`IEndpoint` auto-discovered via `app.MapEndpoints()`).
- Handlers return a typed `Result<T>` rather than throwing exceptions for expected business errors (`400`, `401`, `404`, `409`), keeping HTTP mapping uniform and predictable while `GlobalExceptionHandler` + `AddProblemDetails()` catch unexpected faults.

### 2. Order Integrity, Optimistic Concurrency & Payment Verification

- **SQL Server `rowversion` Stock Protection (`Product.cs` & `CreateOrder.cs`):** `Product.Version` (`byte[]?`) is mapped via `.IsRowVersion()`. `CreateOrder.Handler` loads products tracked (without `AsNoTracking()`), validates `product.StockQuantity >= item.Quantity`, decrements stock, and commits inside an atomic `ExecutionStrategy` transaction alongside an `OutboxMessage`. If two checkouts race on the last unit, SQL Server rejects the stale `rowversion` and `DbUpdateConcurrencyException` returns `409 Conflict` instead of overselling stock.
- **Idempotency Keys, Expiration & Webhook Race Protection:** `IdempotencyEndpointFilter` (`RedisIdempotencyStore` `SET NX` / `422` payload mismatch) protects `POST /orders` and `POST /checkout/payment-intent`. `PendingOrderExpirationJob` cancels stale `Pending` orders (>30m), restores inventory, and cancels Stripe intents. `StripeWebhook` deduplicates via `ProcessedWebhookEvents` and returns `503 Retry-After: 5` if a webhook arrives before `CreateOrder` commits.
- **Server-Side Pricing & Coupon Computation:** Neither `CreatePaymentIntent` nor `CreateOrder` trusts client-supplied totals. Both reload authoritative `Product.NewPrice`, `DeliveryMethod.Price`, and per-product `CouponCode`/`CouponDiscountPercent` directly from SQL Server.
- **Stripe PaymentIntents & Webhook Verification (`CreatePaymentIntent.cs` & `StripeWebhook.cs`):**
  - `CreatePaymentIntent` persists `PaymentIntentId` and `ClientSecret` on the customer's Redis basket and updates the existing intent when quantities or delivery methods change (automatically recreating the intent if Stripe returns `resource_missing`).
  - `StripeWebhook` verifies the `Stripe-Signature` header using `EventUtility.ConstructEvent`, transitions `OrderStatus` to `PaymentReceived` or `PaymentFailed`, and enqueues a Hangfire email job.

### 3. Azure SQL Serverless & Zero-Cost Cloud Resilience

- **Transient Fault Retries:** `AddDbContext<AppDbContext>` configures `sql.EnableRetryOnFailure(maxRetryCount: 5, maxRetryDelay: TimeSpan.FromSeconds(15))` so transient connection drops during Azure SQL Serverless wake-up recover automatically.
- **Cold-Resume Migrations & Idempotent Seeding:** Startup sets `db.Database.SetCommandTimeout(TimeSpan.FromSeconds(120))` before `await db.Database.MigrateAsync()`, followed by idempotent `RoleSeeder.SeedAsync` and `CatalogSeeder.SeedAsync`.
- **AutoPause-Friendly Hangfire (`Hangfire__UseInMemory=true`):** On Azure Free Tier, persistent SQL Server Hangfire polling would continually wake Azure SQL and burn monthly free vCore-seconds. Setting `Hangfire__UseInMemory=true` switches Hangfire to `InMemoryStorage` while retaining `Cron.Daily` cleanup jobs and `AdminDashboardAuthorizationFilter` in Production.
- **Live Dependency Probes (`/health`):** `SqlServerHealthCheck` executes `SELECT 1` (`ConnectTimeout = 5s`) and `RedisHealthCheck` measures live Redis ping latency, returning structured JSON for uptime checks.

### 4. Distributed Redis Cart & Upstash TLS (`rediss://`) Support

- `BasketRedisStore` serializes `CustomerBasket` (items, color/size variants, `PaymentIntentId`, `ClientSecret`) in Redis with a **3-day sliding TTL** (`TimeSpan.FromDays(3)`), clearing the key immediately after `CreateOrder` commits.
- `ParseRedisConfiguration()` in `api/Program.cs` parses both local `host:port` strings and managed `redis://` / `rediss://` URIs (enabling SSL automatically on `rediss://`, decoding URL-escaped user/password credentials, setting `AbortOnConnectFail = false` and `5000ms` connect/sync timeouts for Upstash).

### 5. Cross-Origin Real-Time Stack (SignalR + Native .NET 10 SSE)

- **SignalR Concierge Chat (`/hubs/chat`):** Authenticated clients join `chat:{userId}` automatically on connect; admins also join `chat:admins`. Messages persist to `ChatMessages` and fan out simultaneously to both the customer group and all connected admins.
- **Cross-Origin Auth Bridge (`/api/hub-token`):** Because `curated-egypt-web.azurewebsites.net` and `curated-egypt-api.azurewebsites.net` are distinct origins on Azure App Service, `web/src/app/api/hub-token/route.ts` reads the `HttpOnly` `authToken` cookie on the Next.js server (`Cache-Control: no-store`) and returns it to SignalR's `accessTokenFactory` (`web/src/chat/useChatHub.ts`), which `Program.cs` reads from `?access_token=` exclusively on `/hubs/chat`.
- **Live Email Delivery Stream (`/api/v1/emails/stream`):** `EmailEventBroadcaster` maintains per-subscriber bounded channels (`Channel.CreateBounded<EmailStatusEvent>(100)` with `BoundedChannelFullMode.DropOldest`), streamed over HTTP using .NET 10's native `TypedResults.ServerSentEvents(...)` as `queued → sending → sent | failed` events.

### 6. Authentication, Token Rotation & Reverse-Proxy Hardening

- **JWT + 64-Byte Refresh Token Rotation (`AuthHelpers.cs` & `RefreshTokenEndpoint.cs`):** Access tokens are signed with `HmacSha512Signature` (`ClockSkew = TimeSpan.Zero`). Refresh tokens use 64 cryptographically random bytes (`RandomNumberGenerator.GetBytes(64)`) with a 7-day expiry, persisted in `RefreshTokens`. Every refresh revokes the previous token (`RevokedOn = DateTime.UtcNow`) and issues a fresh pair in `HttpOnly`, `SameSite=Lax`, `Secure` (on HTTPS) cookies.
- **Next.js Server-Side Proxy (`web/src/app/api/v1/[...path]/route.ts`):** Proxies all REST traffic to `API_ORIGIN`, stripping hop-by-hop headers while preserving multi-value `Set-Cookie` headers and forwarding `X-Forwarded-For`, `X-Forwarded-Proto`, `X-Forwarded-Host`, and `X-Real-Ip`.
- **Rate Limiting, Security Headers & Output Caching (`Program.cs` & `SecurityHeadersMiddleware.cs`):**
  - `ForwardedHeadersOptions` (`XForwardedFor | XForwardedProto`, `ForwardLimit = 2`) ensures IP-partitioned rate limiters (**80 req / 30s** global, **15 req / 60s** `"auth"` policy) track real client IPs behind Azure's front-end proxy and Next.js proxy.
  - `SecurityHeadersMiddleware` sets `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `X-Permitted-Cross-Domain-Policies: none`, and a Content Security Policy.
  - `OutputCache` caches catalog queries for 30 seconds under tag `"catalog"` with cache eviction on admin mutations.

---

## 3. Hangfire Background Jobs

- **Storage Modes:** Uses `Hangfire.SqlServer` in Docker/VPS deployments and `Hangfire.InMemory` on Azure Free Tier (`Hangfire__UseInMemory=true`) to preserve Azure SQL Serverless `AutoPause`.
- **Dashboard Authorization (`/hangfire`):** Open in `Development` (`AllowAllDashboardAuthorizationFilter`); strictly restricted to authenticated `Admin` users in `Production` (`AdminDashboardAuthorizationFilter`).
- **Active Jobs:**
  1. `EmailBackgroundJob.SendAsync` (fire-and-forget, `[AutomaticRetry(Attempts = 3, DelaysInSeconds = [10, 30, 60])]`): Sends transactional HTML emails (verification, password reset, order confirmation, Stripe payment updates) via MailKit and publishes lifecycle statuses to `EmailEventBroadcaster` for live SSE updates.
  2. `cleanup-expired-refresh-tokens` (`Cron.Daily` → `ExpiredTokenCleanupJob.CleanupAsync`): Set-based `ExecuteDeleteAsync` removing refresh tokens expired or revoked more than 30 days ago.
  3. `cleanup-expired-verification-codes` (`Cron.Daily` → `ExpiredTokenCleanupJob.CleanupExpiredVerificationCodesAsync`): Set-based `ExecuteUpdateAsync` clearing expired 6-digit verification codes past their 20-minute window.

---

## 4. Deployment Topologies

| Topology | Compute | Database & Cache | Best For |
| :--- | :--- | :--- | :--- |
| **Azure Free Tier (`$0/mo`)** | 3 Linux App Services (`curated-egypt-api`, `curated-egypt-web`, `curated-egypt-mobile` on shared `F1 Free` plan, Central India) | Azure SQL Serverless Free Limit (`GP_S_Gen5`, AutoPause 60m, Local backup) + Upstash Redis (`rediss://`) | Zero-cost live portfolio demo (current production demo) |
| **Docker Compose + Caddy** | `api/Dockerfile` + `web/Dockerfile` + `Caddyfile` | SQL Server 2022 container + Redis 7 container | Self-hosted VPS production with persistent Hangfire SQL storage |
| **Local Development** | `dotnet run` (`:5239`) + `npm run dev` (`:3000`) | Local SQL Server (`:1433`) + Redis (`:6379`) | Rapid feature iteration & Playwright E2E debugging |
