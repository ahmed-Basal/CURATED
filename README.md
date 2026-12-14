<p align="center">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/assets/curated-logo-static.png" />
    <source srcset="docs/assets/curated-logo-animated.gif" type="image/gif" />
    <img
      src="docs/assets/curated-logo-static.png"
      alt="CURATED Luxury E-Commerce"
      width="640"
      height="180"
    />
  </picture>
</p>

<h1 align="center">CURATED</h1>

<p align="center">
  <strong>An editorial-grade, self-hostable luxury e-commerce storefront, real-time concierge, and admin platform — live on Azure at $0/month.</strong>
</p>

<p align="center">
  <a href="https://curated-egypt-web.azurewebsites.net"><img src="docs/assets/badges/live-web-azure.svg" alt="Live Web Demo on Azure ($0/mo)" /></a>
  <a href="https://curated-egypt-mobile.azurewebsites.net"><img src="docs/assets/badges/live-mobile-azure.svg" alt="Live Mobile Expo Demo on Azure" /></a>
  <a href="https://github.com/ahmed-Basal/CURATED/releases/latest/download/CURATED-Mobile-Android.apk"><img src="docs/assets/badges/download-android-apk.svg" alt="Download Standalone Android APK (v1.0.0)" /></a>
  <a href="mobile/modules/curated-native-bridge"><img src="docs/assets/badges/native-kotlin-swift.svg" alt="Native Modules Kotlin and Swift" /></a>
  <a href=".github/workflows/build-android-apk.yml"><img src="docs/assets/badges/ci-multiplatform.svg" alt="CI/CD Android APK and iOS Swift" /></a>
  <a href="https://dotnet.microsoft.com/"><img src="docs/assets/badges/dotnet-10.svg" alt=".NET 10.0" /></a>
  <a href="https://nextjs.org/"><img src="docs/assets/badges/nextjs-15.svg" alt="Next.js 15.3" /></a>
  <a href="https://react.dev/"><img src="docs/assets/badges/react-19.svg" alt="React 19.1" /></a>
  <a href="https://reactnative.dev/"><img src="docs/assets/badges/react-native-expo.svg" alt="React Native Expo 58" /></a>
  <a href="https://redux-toolkit.js.org/"><img src="docs/assets/badges/redux-toolkit.svg" alt="Redux Toolkit and RTK Query" /></a>
  <a href="https://azure.microsoft.com/en-us/products/azure-sql/database"><img src="docs/assets/badges/azure-sql.svg" alt="Azure SQL Serverless" /></a>
  <a href="https://upstash.com/"><img src="docs/assets/badges/upstash-redis.svg" alt="Upstash Redis TLS" /></a>
  <img src="docs/assets/badges/playwright-e2e.svg" alt="Playwright E2E 13/13 Passing" />
</p>

<p align="center">
  <a href="#live-demo-azure-free-tier">Live Demo</a> •
  <a href="https://github.com/ahmed-Basal/CURATED/releases/latest/download/CURATED-Mobile-Android.apk"><strong>Download Android APK</strong></a> •
  <a href="#engineering-challenges--how-they-were-solved">Engineering Challenges</a> •
  <a href="#azure-cloud-deployment-0mo-free-architecture">Azure Deploy ($0/mo)</a> •
  <a href="#product-capabilities-at-a-glance">Capabilities</a> •
  <a href="#visual-tour">Visual Tour</a> •
  <a href="#architecture">Architecture</a> •
  <a href="#quick-start-local-docker--self-hosted">Local Quick Start</a>
</p>

---

## Live Demo (Azure Free Tier)

> [!TIP]
> **Install the Native Android App (Standalone APK):** Download [**`CURATED-Mobile-Android.apk`** (v1.0.0 — 50 MB, `arm64-v8a` + `armeabi-v7a`)](https://github.com/ahmed-Basal/CURATED/releases/latest/download/CURATED-Mobile-Android.apk) directly from [GitHub Releases](https://github.com/ahmed-Basal/CURATED/releases/tag/v1.0.0-mobile) — built automatically via GitHub Actions ([`build-android-apk.yml`](.github/workflows/build-android-apk.yml)) and connected live to the Azure `.NET 10` API.

CURATED is deployed live on **Microsoft Azure** using a **$0/month** cost-capped free-tier topology (`F1 Free` Linux App Services + `Azure SQL Serverless Free Offer` + `Upstash Redis TLS`):

| Service | Live URL | Runtime & Tier |
| :--- | :--- | :--- |
| **Storefront (Next.js 15 Standalone + Proxy)** | https://curated-egypt-web.azurewebsites.net | Azure App Service Linux (`NODE\|22-lts`, **F1 Free**, Central India) |
| **Mobile App Live Preview (React Native + Redux)** | https://curated-egypt-mobile.azurewebsites.net | Azure App Service Linux (`NODE\|22-lts`, **F1 Free**, Central India) |
| **Native Android App (Standalone APK)** | [**Download `CURATED-Mobile-Android.apk`**](https://github.com/ahmed-Basal/CURATED/releases/latest/download/CURATED-Mobile-Android.apk) | Signed Hermes Release APK (`arm64-v8a` + `armeabi-v7a`) via [GitHub Releases](https://github.com/ahmed-Basal/CURATED/releases/tag/v1.0.0-mobile) + SHA-256 |
| **API Swagger & Stoplight Docs (.NET 10)** | https://curated-egypt-api.azurewebsites.net/swagger | Azure App Service Linux (`DOTNETCORE\|10.0`, **F1 Free**, Central India) |
| **Live Health Check (SQL + Redis)** | https://curated-egypt-api.azurewebsites.net/health | Live `SqlServerHealthCheck` + `RedisHealthCheck` JSON probes |
| **Database & Cache** | `curated-sql-in26` / `curateddb` + Upstash Redis | Azure SQL Serverless **Free Offer** (`GP_S_Gen5`, AutoPause 60m, `Local` backup) + Upstash `rediss://` |
| **Transactional Email (Live)** | Gmail SMTP (`smtp.gmail.com:587`) + Hangfire + SSE | Real 6-digit registration codes, order receipts, password resets & Admin emails (`queued → sending → sent`) |

### Live Demo Accounts (Web & Mobile)

Both the Web Storefront (`/auth/login`) and React Native Mobile App include one-tap **Quick-Fill** demo buttons for instant testing across every RBAC role:

| Role | Email | Password | What You Can Test |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin@shopping.com` | `Admin@123456` | Full 5-tab `/admin` command center (Products + photo upload, Categories, Users RBAC, Live Client Chat, Hangfire Emails), `/hangfire` |
| **Customer** | `customer@shopping.com` | `Customer@123456` | Storefront, wishlist (`/favorites`), reviews, Redis shopping bag, coupon checkout, order history (`/orders`), SignalR concierge chat — blocked from `/admin` |
| **Guest** | *(no login required)* | — | Browse editorial storefront, search/filter/sort catalog, inspect product variants & reviews — gated from checkout, wishlist, and `/admin` |

Sample live response from `GET /health` & `/api/v1/emails/stream` (SSE):

```json
{
  "status": "Healthy",
  "checks": [
    { "name": "sqlserver", "status": "Healthy", "description": "SQL Server is reachable." },
    { "name": "redis", "status": "Healthy", "description": "Redis ping: 129.6ms" }
  ]
}
```

```text
event: email-status
data: {"status":"queued","message":"Email queued in Hangfire."}
event: email-status
data: {"status":"sending","message":"Processing email job..."}
event: email-status
data: {"status":"sent","message":"Sent via SMTP."}
```

> **Cold-Start Note:** Because this demo runs strictly at **$0/month** (`alwaysOn: false` on `F1 Free` + `AutoPause` after 60 minutes of SQL inactivity), the very first request after an idle period may take **20–45 seconds** (or one refresh) while the App Services and Azure SQL resume. Subsequent requests respond immediately.

<p align="center">
  <img src="docs/assets/screenshots/storefront.png" alt="CURATED luxury fashion storefront with editorial hero and product catalog" width="900" />
</p>

---

## What is CURATED?

**CURATED** unifies a **luxury fashion storefront, Redis-backed shopping bag, optimistic-concurrency order engine, Stripe checkout, real-time SignalR concierge chat, live SSE email tracking, and 5-tab administrative command center** into one cohesive full-stack platform—engineered to run either as a **self-hosted Docker Compose stack** (SQL Server 2022 + Redis 7 + Caddy) or as a **zero-cost cloud deployment on Microsoft Azure** (Azure App Service + Azure SQL Serverless + Upstash Redis).

Instead of wiring JWT + rotating refresh cookies, distributed Redis carts, `rowversion` inventory protection, server-side coupon math, SignalR client-to-admin messaging, Hangfire background jobs, and Playwright E2E coverage from scratch, CURATED delivers the full vertical-slice architecture production-hardened out of the box.

---

## Engineering Challenges & How They Were Solved

Building a production-grade luxury e-commerce platform across both self-hosted Docker and a zero-cost Azure cloud topology surfaced six concrete backend, real-time, and cloud-infrastructure challenges:

| Engineering Challenge | Root Cause / Risk | Solution Implemented |
| :--- | :--- | :--- |
| **1. Stock Race Conditions & Ghost Inventory** | Concurrent checkouts can oversell stock (`rowversion`), while abandoned `Pending` orders or network retries can double-charge or lock inventory forever. | SQL Server `rowversion` (`409 Conflict`) + `Idempotency-Key` (`SET NX` Redis lock + `422` payload mismatch guard) + `PendingOrderExpirationJob` auto-restocking & cancelling stale Stripe intents. |
| **2. Stripe Webhook Races & Dual-Write Failures** | Webhooks can arrive before `CreateOrder` commits, and sequential `SQL → Redis → Hangfire` writes can leave partial state on crash. | `ProcessedWebhookEvents` table + `503 Retry-After: 5` when order isn't committed yet + **Transactional Outbox Pattern** (`OutboxMessages` + `OutboxProcessorWorker` + Dead-Letter Admin retry). |
| **3. Azure SQL Serverless `AutoPause` & Free-Tier Limits** | Azure SQL Free Offer pauses after 60m idle (causing transient wake-up drops), while aggressive SQL polling burns free vCore-seconds. | EF Core `EnableRetryOnFailure(5, 15s)` + `120s` startup migration timeout + `Hangfire__UseInMemory=true` on F1 + configurable `OutboxSignal` wake-up channel & `Orders__EnableExpirationJob`. |
| **4. Token Security, Rate-Limit Hardening & Set-Based SQL** | Plaintext refresh tokens expose sessions on DB leak, `ToListAsync()` loops waste memory, and proxy chains can collapse client IPs. | **SHA-256 hashed refresh tokens** (`TokenHash`) + rotation reuse detection + `ExecuteUpdateAsync` for `ChatHub.MarkAsRead` & token revocation + `ForwardedHeaders` (`ForwardLimit = 2`) + IP rate limiters. |
| **5. Distributed Observability & Real-Infrastructure Verification** | In-memory SQLite tests cannot verify SQL Server `rowversion` or Redis locks, and production issues need end-to-end trace correlation. | **Testcontainers** (`SQL Server 2022` + `Redis 7`) 10-way concurrency race suite + **OpenTelemetry** (Traces, Metrics, Logs, `X-Correlation-Id`) + **.NET Aspire Dashboard** + **k6** load tests. |
| **6. Horizontal Scale-Out Readiness (Stateless API)** | In-memory `OutputCache`, SignalR, SSE, and local `wwwroot` disk break when scaling behind a load balancer. | **Redis Backplanes** for OutputCache, SignalR (`curated:signalr`), and SSE Pub/Sub (`curated:email-events`) + **`IImageStorage`** (`LocalDisk` + **S3 / Cloudflare R2 / MinIO** with pre-signed `PUT` URLs). |

<details>
<summary><strong>▸ Deep Dive 1: Stock Race Conditions & SQL Server <code>rowversion</code> Optimistic Concurrency</strong></summary>

When placing an order in [CreateOrder.cs](backend/Orders/Commands/CreateOrder.cs):

- **Rowversion Concurrency Token ([Product.cs](backend/Products/Product.cs)):** `Product.Version` (`byte[]?`) is configured via `builder.Property(x => x.Version).IsRowVersion()`, mapping directly to SQL Server's auto-incrementing binary `rowversion` column.
- **Tracked Load & Atomic Decrement:** `CreateOrder.Handler` loads all basket products as tracked EF Core entities, verifies `product.StockQuantity >= item.Quantity`, decrements `StockQuantity`, recomputes line totals and per-product `CouponCode` / `CouponDiscountPercent` discounts server-side, and commits both the `Order` insert and `Product` updates in one `SaveChangesAsync(ct)`.
- **Conflict Guard:** If a concurrent checkout modified a product's `rowversion` first, SQL Server rejects the update and `CreateOrder.Handler` catches `DbUpdateConcurrencyException`, returning `409 Conflict` (*"Stock changed while placing your order. Please try again."*) without clearing the Redis basket or sending a false confirmation email.
- **Idempotency & Anti-Ghost-Inventory ([IdempotencyFilter.cs](backend/Shared/IdempotencyFilter.cs), [PendingOrderExpirationJob.cs](backend/Orders/PendingOrderExpirationJob.cs)):** `POST /orders` and `POST /checkout/payment-intent` support `Idempotency-Key` via atomic Redis `SET NX` locks (replaying identical responses with `X-Idempotent-Replayed: true`, rejecting payload mismatches with `422`), plus a filtered unique index on `Order.PaymentIntentId` and a recurring Hangfire job (`expire-pending-orders`) that cancels unpaid orders after 30 minutes, restores stock, and cancels the Stripe PaymentIntent.
- **Real Infrastructure Proof ([ConcurrencyAndReliabilityIntegrationTests.cs](backend.Tests/ConcurrencyAndReliabilityIntegrationTests.cs)):** Verified against real **SQL Server 2022 + Redis 7 Testcontainers** with a 10-way concurrent `Task.WhenAll` barrier on 2 remaining units (`2` succeed with `201`, `8` rejected with `409`/`400`, `StockQuantity == 0`).

</details>

<details>
<summary><strong>▸ Deep Dive 2: PostgreSQL → Azure SQL Migration & Serverless <code>AutoPause</code> Resilience</strong></summary>

Migrating CURATED from PostgreSQL to **Azure SQL Serverless Free Offer** ([Program.cs](backend/Program.cs), [HealthChecks.cs](backend/Shared/HealthChecks.cs)) solved three cloud constraints:

1. **Provider Swap & Clean Baseline:** Replaced `Npgsql.EntityFrameworkCore.PostgreSQL` and `Hangfire.PostgreSql` with `Microsoft.EntityFrameworkCore.SqlServer` (`10.0.3`) and `Hangfire.SqlServer` (`1.8.25`), generated a clean SQL Server baseline migration (`20261206000219_InitialSqlServer`), and switched the health probe to `SqlServerHealthCheck` (`SELECT 1` with `ConnectTimeout = 5s`).
2. **Serverless Wake-Up Resilience:** Configured EF Core `EnableRetryOnFailure(maxRetryCount: 5, maxRetryDelay: TimeSpan.FromSeconds(15))` and a `120s` startup command timeout on `db.Database.MigrateAsync()` so transient disconnects while Azure SQL resumes from `AutoPause` succeed automatically before `RoleSeeder` and `CatalogSeeder` execute.
3. **Preserving Free vCore Seconds (`Hangfire__UseInMemory=true`):** Persistent Hangfire SQL Server storage polls the database every few seconds, preventing Azure SQL from ever auto-pausing. Setting `Hangfire__UseInMemory=true` on Azure Free Tier switches Hangfire to `InMemoryStorage` while keeping `Cron.Daily` token cleanup and `AdminDashboardAuthorizationFilter` enforced in Production.

</details>

<details>
<summary><strong>▸ Deep Dive 3: Cross-Origin SignalR Concierge Auth Between Azure App Services</strong></summary>

Live customer-to-admin concierge chat runs on SignalR (`/hubs/chat` in [ChatHub.cs](backend/Chat/ChatHub.cs)):

- **The Cross-Origin Cookie Problem:** On Azure App Service, `curated-egypt-web.azurewebsites.net` and `curated-egypt-api.azurewebsites.net` are distinct hosts, so the browser cannot forward the storefront's `HttpOnly` `authToken` cookie directly to the API's WebSocket handshake.
- **Server-Side Token Bridge ([hub-token/route.ts](frontend/src/app/api/hub-token/route.ts) & [useChatHub.ts](frontend/src/chat/useChatHub.ts)):** Next.js reads `authToken` server-side with `Cache-Control: no-store` and supplies it through SignalR's `accessTokenFactory`. On the backend, `JwtBearerEvents.OnMessageReceived` ([Program.cs](backend/Program.cs)) accepts `?access_token=` **only** for `/hubs/chat`.
- **Role-Scoped Room Routing:** On connect, every authenticated user joins `chat:{userId}`, and `Admin` users additionally join `chat:admins`. Messages persist to `ChatMessages` and fan out simultaneously to both the customer thread and all online admins, with server-enforced read tracking (`MarkAsRead`).

</details>

<details>
<summary><strong>▸ Deep Dive 4: JWT + 64-Byte Refresh Token Rotation & Dual-Proxy Hardening</strong></summary>

- **Cryptographic Rotation & Hashing ([AuthHelpers.cs](backend/Account/AuthHelpers.cs) & [RefreshTokenEndpoint.cs](backend/Account/Commands/RefreshTokenEndpoint.cs)):** Access tokens use `HmacSha512Signature` with `ClockSkew = TimeSpan.Zero`. Refresh tokens use `RandomNumberGenerator.GetBytes(64)` with a 7-day lifetime, stored in SQL Server (`RefreshTokens.TokenHash`) exclusively as **SHA-256 hex digests** (`TokenHasher.ComputeSha256Hex`) — never plaintext. Every call to `/api/v1/auth/refresh-token` rotates the token and revokes the entire session family via set-based `ExecuteUpdateAsync` if a revoked token is replayed.
- **Next.js Server-Side Proxy ([api/v1/[...path]/route.ts](frontend/src/app/api/v1/%5B...path%5D/route.ts)):** Forwards all REST calls to `API_ORIGIN`, strips hop-by-hop headers, preserves multi-value `Set-Cookie` headers (`getSetCookie()`), and forwards `X-Forwarded-For`, `X-Forwarded-Proto`, `X-Forwarded-Host`, and `X-Real-Ip`.
- **Proxy-Aware Rate Limiting & Security Headers ([Program.cs](backend/Program.cs) & [SecurityHeadersMiddleware.cs](backend/Shared/SecurityHeadersMiddleware.cs)):** `ForwardedHeadersOptions` (`ForwardLimit = 2`) lets the fixed-window IP rate limiters (**80 req / 30s** global, **15 req / 60s** `"auth"` policy) track real client IPs behind Azure's front-end proxy and Next.js proxy, paired with `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, and CSP headers.

</details>

<details>
<summary><strong>▸ Deep Dive 5: Upstash TLS Redis (<code>rediss://</code>) Cart & Native .NET 10 Email SSE Stream</strong></summary>

- **Managed TLS Redis Support ([Program.cs](backend/Program.cs) & [CustomerBasket.cs](backend/Basket/CustomerBasket.cs)):** `ParseRedisConfiguration()` parses both Docker `redis:6379` strings and Upstash `rediss://default:<token>@<host>:6379` URIs (enabling SSL automatically, URL-unescaping credentials, and setting `AbortOnConnectFail = false` with `5000ms` connect/sync timeouts). `BasketRedisStore` stores serialized baskets with a **3-day TTL** and deletes the key once an order commits.
- **Non-Blocking Email Pipeline & Live SSE ([EmailBackgroundJob.cs](backend/Emails/EmailBackgroundJob.cs), [EmailEventStream.cs](backend/Emails/EmailEventStream.cs), [StreamEmailEvents.cs](backend/Emails/Queries/StreamEmailEvents.cs)):** Order confirmations, verification codes, and payment alerts enqueue in Hangfire (`[AutomaticRetry(Attempts = 3, DelaysInSeconds = [10, 30, 60])]`). `EmailEventBroadcaster` fans out `queued → sending → sent | failed` status events across per-client bounded channels (`Channel.CreateBounded(100)`, `DropOldest`) streamed via .NET 10's native `TypedResults.ServerSentEvents(...)` to the live Admin Email Monitor and user toast notifications.

</details>

<details>
<summary><strong>▸ Deep Dive 6: Stripe PaymentIntents, Webhook Verification & Server-Side Pricing</strong></summary>

- **Tamper-Proof Intent Lifecycle ([CreatePaymentIntent.cs](backend/Checkout/Commands/CreatePaymentIntent.cs)):** Reads the user's basket from Redis, reloads authoritative `Product.NewPrice` and `DeliveryMethod.Price` from SQL Server (`AsNoTracking`), computes the exact cent amount server-side, and either creates or updates the Stripe `PaymentIntent` stored on the Redis basket—automatically recreating a fresh intent if Stripe responds with `resource_missing`.
- **Verified Async Fulfillment & Transactional Outbox ([StripeWebhook.cs](backend/Checkout/Commands/StripeWebhook.cs), [OutboxDispatcher.cs](backend/Shared/Outbox/OutboxDispatcher.cs)):** Validates `Stripe-Signature` via `EventUtility.ConstructEvent`, checks `ProcessedWebhookEvents` for deduplication, and returns `503 Service Unavailable` (`Retry-After: 5`) if a webhook arrives before `CreateOrder` commits so Stripe retries automatically. Order confirmations, payment status emails, and basket cleanup are persisted atomically in `OutboxMessages` within the same DB transaction and dispatched by `OutboxProcessorWorker` with exponential backoff and Dead-Letter Admin recovery (`/api/v1/admin/outbox/dead-letters`).

</details>

<details>
<summary><strong>▸ Deep Dive 7: OpenTelemetry Observability, Redis Backplanes & S3/R2 Object Storage</strong></summary>

- **OpenTelemetry & Correlation IDs ([Observability.cs](backend/Shared/Observability.cs)):** `CorrelationIdMiddleware` propagates `X-Correlation-Id` across HTTP responses, `ILogger` scopes, and `Activity.Current`. OpenTelemetry exports ASP.NET Core, HttpClient, EF Core, Redis traces, and custom business metrics (`curated.orders.created`, `curated.orders.concurrency_conflicts`, `curated.outbox.dispatched`) to the **.NET Aspire Dashboard** (`:18888`) via OTLP.
- **Stateless Scale-Out ([Program.cs](backend/Program.cs), [EmailEventStream.cs](backend/Emails/EmailEventStream.cs), [ImageStorage.cs](backend/Shared/ImageStorage.cs)):** `OutputCache`, SignalR (`curated:signalr`), and SSE email notifications (`curated:email-events` Pub/Sub) share state via Redis Backplanes. Product media uses `IImageStorage` with `LocalDisk` (dev) and **S3-compatible Object Storage** (`AWSSDK.S3` for **Cloudflare R2 / MinIO / AWS S3**) plus `POST /api/v1/media/presign` for direct pre-signed uploads.

</details>

---

## Azure Cloud Deployment ($0/mo Free Architecture)

CURATED is deployed on **Azure for Students** (or any Azure free-tier subscription) at **$0.00/month** with hard auto-pause guardrails so it never drains credits unexpectedly.

### Cloud Topology

```mermaid
flowchart LR
    U[Browser / Mobile] -->|"HTTPS (TLS 1.2+)"| WEB["Azure App Service (Linux F1 Free)<br/>curated-egypt-web · Central India<br/>Next.js 15 Standalone + API Proxy"]
    U -->|"HTTPS (TLS 1.2+)"| MOB["Azure App Service (Linux F1 Free)<br/>curated-egypt-mobile · Central India<br/>React Native Expo + Redux Toolkit"]
    WEB -->|"/api/v1/* & /images/* Proxy"| API["Azure App Service (Linux F1 Free)<br/>curated-egypt-api · Central India<br/>.NET 10 VSA + Hangfire + SignalR"]
    MOB -->|"Bearer JWT + RTK Query Reauth"| API
    U -->|"SignalR WebSockets /hubs/chat"| API
    API -->|"EF Core Retry + rowversion"| SQL[("Azure SQL Serverless Free Offer<br/>curated-sql-in26 / curateddb<br/>GP_S_Gen5 · AutoPause 60m · Local Backup")]
    API -->|"rediss:// (TLS)"| RDS[("Upstash Redis Free Tier<br/>Shopping Bags & Cache")]
    API -->|"STARTTLS :587 + Live SSE"| SMTP["MailKit Gmail SMTP<br/>Real Transactional Emails"]
```

### Azure Resources & Zero-Cost Guardrails (`curated-azure-rg`)

| Resource | Region | SKU / Tier | Cost Protection & Security Settings | Monthly Cost |
| :--- | :--- | :--- | :--- | :--- |
| `curated-free-plan` | Central India | **F1 Free** (Linux) | Shared free Linux plan hosting API, Web, and Mobile apps (`alwaysOn: false`) | **$0.00** |
| `curated-egypt-api` | Central India | `DOTNETCORE\|10.0` (on `F1`) | `httpsOnly: true`, `minTlsVersion: 1.2`, `webSocketsEnabled: true`, `ftpsState: FtpsOnly`, Startup: `dotnet /home/site/wwwroot/api.dll`, Port `8080` | **$0.00** |
| `curated-egypt-web` | Central India | `NODE\|22-lts` (on `F1`) | `httpsOnly: true`, `minTlsVersion: 1.2`, `ftpsState: FtpsOnly`, Startup: `node /home/site/wwwroot/server.js`, Port `8080` | **$0.00** |
| `curated-egypt-mobile` | Central India | `NODE\|22-lts` (on `F1`) | `httpsOnly: true`, `minTlsVersion: 1.2`, `ftpsState: FtpsOnly`, Expo Web SPA (`serve-web.mjs`) with desktop phone frame, Port `8080` | **$0.00** |
| `curated-sql-in26` / `curateddb` | Central India | **SQL Free Offer** (`GP_S_Gen5`) | `useFreeLimit: true` (`0.5–1` vCore, `32 GB` max), `freeLimitExhaustionBehavior: AutoPause`, `autoPauseDelay: 60`, Firewall: `AllowAzureServices` (`0.0.0.0`) | **$0.00** |
| Upstash Redis | External | **Free Tier** | TLS `rediss://` connection for persistent 3-day shopping bags | **$0.00** |

> **Why all Azure resources live in `Central India`:** Co-locating both Linux App Services (`curated-egypt-web` and `curated-egypt-api`) on one shared `F1 Free` plan alongside `curated-sql-in26` minimizes API ↔ SQL query latency while keeping total Azure spend strictly **$0.00/month**.

### Required Azure App Settings

<details>
<summary><strong>▸ Backend App Settings (<code>curated-egypt-api</code>)</strong></summary>

| Setting | Azure Value / Format | Purpose |
| :--- | :--- | :--- |
| `ASPNETCORE_ENVIRONMENT` | `Production` | Enforces strict CORS, `AdminDashboardAuthorizationFilter`, and secure cookies |
| `ASPNETCORE_URLS` / `WEBSITES_PORT` | `http://+:8080` / `8080` | Matches Azure Linux App Service container ingress port |
| `ConnectionStrings__DefaultConnection` | `Server=tcp:curated-sql-in26.database.windows.net,1433;Initial Catalog=curateddb;...` | Azure SQL Serverless TLS connection string |
| `ConnectionStrings__Redis` | `rediss://default:<token>@<host>.upstash.io:6379` | Upstash Redis TLS URI parsed by `ParseRedisConfiguration()` |
| `Token__Secret` | `<64+ char random secret>` | HMAC-SHA512 JWT signing key |
| `Token__Issuer` | `https://curated-egypt-api.azurewebsites.net` | JWT issuer validation |
| `Cors__AllowedOrigins__0` | `https://curated-egypt-web.azurewebsites.net` | Next.js web storefront CORS origin with credentials |
| `Cors__AllowedOrigins__1` | `https://curated-egypt-mobile.azurewebsites.net` | React Native Expo web mobile app CORS origin |
| `EmailSetting__BaseUrl` | `https://curated-egypt-web.azurewebsites.net` | Base URL for email verification & password-reset links |
| `EmailSetting__Host` / `EmailSetting__Port` | `smtp.gmail.com` / `587` | Live STARTTLS SMTP server for MailKit + Hangfire jobs |
| `EmailSetting__From` / `EmailSetting__Password` | `<sender@gmail.com>` / `<16-char Gmail App Password>` | Authenticated Gmail SMTP credentials (stored only in Azure App Settings) |
| `Hangfire__UseInMemory` | `true` | Prevents background SQL polling from waking Azure SQL AutoPause |
| `Swagger__Enabled` | `true` | Exposes `/swagger` and `/docs` on the live portfolio demo |

</details>

<details>
<summary><strong>▸ Frontend App Settings (<code>curated-egypt-web</code>)</strong></summary>

| Setting | Azure Value | Purpose |
| :--- | :--- | :--- |
| `NODE_ENV` | `production` | Production Next.js standalone runtime |
| `HOSTNAME` / `PORT` / `WEBSITES_PORT` | `0.0.0.0` / `8080` / `8080` | Binds Next.js standalone server to Azure Linux ingress port |
| `API_ORIGIN` | `https://curated-egypt-api.azurewebsites.net` | Upstream target for `/api/v1/*`, `/api/v1/emails/stream`, and `/images/*` proxies |
| `NEXT_PUBLIC_API_PUBLIC_URL` | `https://curated-egypt-api.azurewebsites.net` | Browser-side SignalR Hub URL (also inlined during `npm run build`) |

</details>

### Step-by-Step Azure Provisioning & OneDeploy Guide

```bash
# 1. Provision Resource Group, Azure SQL Server & Free-Offer Database (auto-pauses at $0 cap)
az group create -n curated-azure-rg -l centralindia
az sql server create -g curated-azure-rg -n curated-sql-in26 -l centralindia \
  -u curatedadmin -p '<StrongPassword!>'
az sql server firewall-rule create -g curated-azure-rg -s curated-sql-in26 \
  -n AllowAzureServices --start-ip-address 0.0.0.0 --end-ip-address 0.0.0.0
az sql db create -g curated-azure-rg -s curated-sql-in26 -n curateddb \
  --edition GeneralPurpose --compute-model Serverless --family Gen5 \
  --capacity 1 --min-capacity 0.5 --auto-pause-delay 60 \
  --use-free-limit true --free-limit-exhaustion-behavior AutoPause

# 2. Provision Shared F1 Free Linux App Service Plan & Both Web Apps (HTTPS-only)
az appservice plan create -g curated-azure-rg -n curated-free-plan -l centralindia --is-linux --sku F1

az webapp create -g curated-azure-rg -p curated-free-plan -n curated-egypt-api --runtime "DOTNETCORE:10.0"
az webapp update -g curated-azure-rg -n curated-egypt-api --https-only true
az webapp config set -g curated-azure-rg -n curated-egypt-api --startup-file "dotnet /home/site/wwwroot/api.dll"

az webapp create -g curated-azure-rg -p curated-free-plan -n curated-egypt-web --runtime "NODE:22-lts"
az webapp update -g curated-azure-rg -n curated-egypt-web --https-only true
az webapp config set -g curated-azure-rg -n curated-egypt-web --startup-file "node /home/site/wwwroot/server.js"

# 3. Configure App Settings (substitute real secrets)
az webapp config appsettings set -g curated-azure-rg -n curated-egypt-api --settings \
  ASPNETCORE_ENVIRONMENT=Production ASPNETCORE_URLS="http://+:8080" WEBSITES_PORT=8080 \
  Token__Issuer="https://curated-egypt-api.azurewebsites.net" \
  Token__Secret="<YOUR_64_CHAR_SECRET>" \
  Cors__AllowedOrigins__0="https://curated-egypt-web.azurewebsites.net" \
  EmailSetting__BaseUrl="https://curated-egypt-web.azurewebsites.net" \
  Hangfire__UseInMemory=true Swagger__Enabled=true \
  ConnectionStrings__DefaultConnection="<YOUR_AZURE_SQL_CONNECTION_STRING>" \
  ConnectionStrings__Redis="<YOUR_UPSTASH_REDISS_URI>"

az webapp config appsettings set -g curated-azure-rg -n curated-egypt-web --settings \
  NODE_ENV=production HOSTNAME=0.0.0.0 PORT=8080 WEBSITES_PORT=8080 \
  API_ORIGIN="https://curated-egypt-api.azurewebsites.net" \
  NEXT_PUBLIC_API_PUBLIC_URL="https://curated-egypt-api.azurewebsites.net"
```

#### Build & Deploy Backend (`.NET 10` → `OneDeploy`)

```bash
dotnet publish backend/api.csproj -c Release -o ./artifacts/api /p:UseAppHost=false
(cd ./artifacts/api && zip -rq ../curated-api.zip .)
az webapp deploy -g curated-azure-rg -n curated-egypt-api \
  --src-path ./artifacts/curated-api.zip --type zip --clean true --restart true
```

#### Build & Deploy Frontend (`Next.js 15 Standalone` → `OneDeploy`)

```bash
cd frontend
npm ci

# NEXT_PUBLIC_* variables are inlined at build time by Next.js
NEXT_PUBLIC_API_PUBLIC_URL="https://curated-egypt-api.azurewebsites.net" npm run build

# Assemble standalone package (server.js + .next/static + public)
mkdir -p ../../artifacts/web
cp -r .next/standalone/. ../../artifacts/web/
cp -r .next/static ../../artifacts/web/.next/static
cp -r public ../../artifacts/web/public
(cd ../../artifacts/web && zip -rq ../curated-web.zip .)

az webapp deploy -g curated-azure-rg -n curated-egypt-web \
  --src-path ../../artifacts/curated-web.zip --type zip --clean true --restart true
```

> **Windows Tip:** When packaging ZIP archives from PowerShell on Windows, avoid `Compress-Archive` (which writes `\` entry separators that fail on Linux App Service). Use `tar.exe -a -c -f` or `.NET System.IO.Compression.ZipArchive` with `.Replace('\', '/')` entry paths.

> **Alternative Self-Hosted Production Blueprint:** A Docker + automatic-HTTPS reverse proxy config is included at [`Caddyfile`](Caddyfile) and [`docker-compose.yml`](docker-compose.yml) for VPS deployments (Hetzner / DigitalOcean / EC2) with full SQL Server Hangfire persistence.

---

## The Problem & Why CURATED Exists

Most open-source e-commerce demos stop at a CRUD product grid with `localStorage` carts and insecure client-calculated checkout totals:

| Real-World E-Commerce Pain Point | How CURATED Solves It |
| :--- | :--- |
| **Inventory overselling under load** — Two shoppers buying the last piece simultaneously corrupt stock counts. | **SQL Server `rowversion` optimistic concurrency** on `Product.Version` detects concurrent stock changes at commit time and prevents negative stock. |
| **Client-side price & coupon tampering** — Trusting basket subtotals or discount math sent from the browser exposes revenue leaks. | **100% server-side pricing & coupon computation** in both `CreatePaymentIntent` and `CreateOrder`, reading live prices, delivery fees, and product coupons straight from SQL Server. |
| **Fragile sessions & exposed JWTs** — Storing tokens in `localStorage` leaves sessions vulnerable to XSS. | **HMAC-SHA512 JWT + 64-byte rotating refresh tokens** stored in `HttpOnly`, `SameSite=Lax` cookies behind a Next.js server-side API proxy. |
| **Disconnected shopping support** — Customers leave checkout when they have sizing, shipping, or styling questions. | **Built-in SignalR Live Concierge Chat** connecting shoppers directly to the Admin Dashboard in real time with persisted history and read receipts. |
| **Expensive cloud bills for full-stack demos** — Running SQL Server, Redis, .NET, and Next.js in the cloud typically costs $50+/mo. | **Engineered for $0/month on Azure Free Tier + Upstash Redis**, with AutoPause retries, In-Memory Hangfire toggle, and cross-origin SignalR auth bridge. |

---

## Who It's For (User Journeys)

### 1. Guests & Luxury Shoppers
- **Editorial browsing:** Explore curated luxury collections with category filtering, search, sorting, color/size variant selection, and verified product reviews.
- **Persistent shopping bag:** Build a slide-over Redis shopping bag with instant quantity updates and 3-day automatic TTL persistence.

### 2. Authenticated Customers
- **Protected checkout:** Save a shipping address under `/account`, choose a delivery method, apply product coupon codes, pay via Stripe PaymentIntents, and track order history under `/orders`.
- **Wishlist & live concierge:** Save favorites under `/favorites`, receive live email status toasts via SSE, and message store concierges directly through the real-time SignalR widget.

### 3. Store Administrators
- **5-Tab Admin Command Center (`/admin`):** Manage products (multi-image uploads, stock, color/size variants, product coupons), categories, user roles (`Admin` / `Customer`), live client concierge chats, and real-time Hangfire email delivery streams.
- **Background Operations:** Inspect Hangfire jobs at `/hangfire` (Admin-only in Production) and monitor live SQL Server & Redis health at `/health`.

### Order, Payment & Concierge Lifecycle

```mermaid
flowchart LR
    A[Shopper Adds Variant to Redis Bag] --> B[POST /checkout/payment-intent]
    B --> C[Server Computes Subtotal + Delivery & Creates/Updates Stripe Intent]
    C --> D[POST /orders — Tracked Product Load]
    D -->|rowversion Valid & Stock Available| E[Order Created + Stock Decremented + Redis Bag Cleared]
    D -->|Concurrent Stock Conflict| F[DbUpdateConcurrencyException -> 400 Retry Prompt]
    E --> G[Hangfire Enqueues Confirmation Email + SSE Broadcast]
    G --> H[Stripe Webhook Verifies Signature]
    H -->|payment_intent.succeeded| I[OrderStatus: PaymentReceived + Email]
    H -->|payment_intent.payment_failed| J[OrderStatus: PaymentFailed + Email]
```

---

## Product Capabilities at a Glance

| Capability | What Users Experience | What Powers It Under the Hood |
| :--- | :--- | :--- |
| **Editorial Storefront** | Fast catalog browsing, filtering, variants (color/size), and responsive mobile UX | Next.js 15 App Router, `OutputCache("catalog")` (30s), TanStack Query, Tailwind CSS 4 |
| **Redis Shopping Bag** | Instant slide-over cart drawer with live quantity edits & 3-day persistence | `BasketRedisStore` over `StackExchange.Redis` (`rediss://` TLS on Upstash) |
| **Safe Checkout & Orders** | Shipping address, delivery tiers, coupon discounts, Stripe card payments, order tracking | SQL Server `rowversion`, `CreatePaymentIntent`, `StripeWebhook` signature verification |
| **Live Concierge Chat** | Real-time customer ↔ admin messaging with persisted history & read receipts | SignalR Hub (`/hubs/chat`), `chat:{userId}` / `chat:admins` groups, `/api/hub-token` bridge |
| **Live Email Tracking** | Instant toast & admin feed showing `queued → sending → sent/failed` delivery | Hangfire `EmailBackgroundJob` (MailKit, 3 retries) + .NET 10 `TypedResults.ServerSentEvents` |
| **5-Tab Admin Center** | Catalog CRUD, multi-image upload, categories, RBAC roles, live chat & email monitor | Vertical Slice endpoints with `AdminOnly` policy & Next.js server-side proxy |

---

## Visual Tour

### Storefront & Shopping Experience

<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/assets/screenshots/storefront.png" alt="CURATED Desktop Storefront" width="430" />
      <br /><sub><b>Desktop Storefront (<code>/</code>)</b> — Editorial hero, curated collections &amp; catalog grid</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/assets/screenshots/product-detail.png" alt="Product Detail with Color and Size Variants" width="430" />
      <br /><sub><b>Product Detail (<code>/products/[id]</code>)</b> — Multi-image gallery, color/size variants, stock &amp; reviews</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="docs/assets/screenshots/bag-drawer.png" alt="Slide-Over Redis Shopping Bag Drawer" width="430" />
      <br /><sub><b>Redis Shopping Bag Drawer</b> — Persistent 3-day TTL cart with instant quantity controls</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/assets/screenshots/favorites.png" alt="Saved Wishlist Page" width="430" />
      <br /><sub><b>Saved Wishlist (<code>/favorites</code>)</b> — Personal bookmarked luxury items synced to SQL Server</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="docs/assets/screenshots/checkout.png" alt="Checkout with Shipping, Delivery, Coupons, and Stripe" width="430" />
      <br /><sub><b>Checkout Flow (<code>/checkout</code>)</b> — Shipping address, delivery methods, coupon codes &amp; Stripe Elements</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/assets/screenshots/orders.png" alt="Order History and Tracking" width="430" />
      <br /><sub><b>Orders History (<code>/orders</code>)</b> — Order timeline, line-item variants, totals &amp; payment status</sub>
    </td>
  </tr>
</table>

### React Native Mobile App (Expo + Redux Toolkit — Live on Azure)

> Full standalone mobile documentation in [mobile/README.md](mobile/README.md). On desktop browsers, https://curated-egypt-mobile.azurewebsites.net automatically renders inside a centered **430px phone frame**; on phones and Expo Go it runs full-screen.

<p align="center">
  <img src="docs/assets/screenshots/mobile/mobile-desktop-frame.png" alt="CURATED React Native mobile app in centered desktop phone preview frame" width="860" />
  <br /><sub><b>Live Recruiter Preview (Desktop Phone Frame)</b> — Editorial hero, Bodoni Moda typography &amp; dark pill navigation</sub>
</p>

<table>
  <tr>
    <td align="center" width="25%">
      <img src="docs/assets/screenshots/mobile/mobile-product-detail.png" alt="React Native Product Detail screen with color and size selectors" width="185" />
      <br /><sub><b>Product Detail</b> — Gallery, variants &amp; reviews</sub>
    </td>
    <td align="center" width="25%">
      <img src="docs/assets/screenshots/mobile/mobile-bag-drawer.png" alt="React Native slide-up Redis Shopping Bag drawer" width="185" />
      <br /><sub><b>Redis Bag Drawer</b> — RTK Query synced cart</sub>
    </td>
    <td align="center" width="25%">
      <img src="docs/assets/screenshots/mobile/mobile-checkout.png" alt="React Native Checkout screen at 390px" width="185" />
      <br /><sub><b>Checkout Flow</b> — Shipping, coupons &amp; summary</sub>
    </td>
    <td align="center" width="25%">
      <img src="docs/assets/screenshots/mobile/mobile-signalr-chat.png" alt="React Native SignalR live concierge chat connected" width="185" />
      <br /><sub><b>SignalR Live Hub</b> — Connected WebSocket chat</sub>
    </td>
  </tr>
</table>

<table>
  <tr>
    <td align="center" width="33%">
      <img src="docs/assets/screenshots/mobile/mobile-admin-products.png" alt="React Native 5-tab Admin Center Products tab" width="230" />
      <br /><sub><b>Admin Center (5 Tabs)</b> — Products CRUD, <code>expo-image-picker</code> &amp; coupons</sub>
    </td>
    <td align="center" width="33%">
      <img src="docs/assets/screenshots/mobile/mobile-admin-users.png" alt="React Native Admin Users RBAC management screen" width="230" />
      <br /><sub><b>Users RBAC Matrix</b> — Live role toggling (<code>Admin</code> / <code>Customer</code>)</sub>
    </td>
    <td align="center" width="33%">
      <img src="docs/assets/screenshots/mobile/mobile-rbac-guard.png" alt="React Native Customer blocked from Admin Center RBAC guard" width="230" />
      <br /><sub><b>RBAC Enforcement</b> — Customer &amp; Guest cleanly blocked from <code>/admin</code></sub>
    </td>
  </tr>
</table>

### Account, Admin & Infrastructure

<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/assets/screenshots/account.png" alt="Account Profile and Saved Address" width="430" />
      <br /><sub><b>Customer Account (<code>/account</code>)</b> — Profile management, saved shipping address &amp; password security</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/assets/screenshots/mobile-storefront.png" alt="Mobile Responsive Storefront" width="220" />
      <br /><sub><b>Mobile Layout (<code>375×812</code>)</b> — Floating bottom nav &amp; zero horizontal overflow</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="docs/assets/screenshots/admin-dashboard.png" alt="5-Tab Admin Dashboard" width="430" />
      <br /><sub><b>5-Tab Admin Dashboard (<code>/admin</code>)</b> — Products, categories, RBAC users, live chat &amp; email stream</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/assets/screenshots/concierge-chat.png" alt="Real-Time SignalR Concierge Chat Widget" width="430" />
      <br /><sub><b>SignalR Live Concierge</b> — Real-time customer ↔ admin chat authenticated via <code>/api/hub-token</code></sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="docs/assets/screenshots/hangfire-dashboard.png" alt="Hangfire Background Jobs Dashboard" width="430" />
      <br /><sub><b>Hangfire Dashboard (<code>/hangfire</code>)</b> — Email retries &amp; daily token/code cleanup (Admin-only in Prod)</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/assets/screenshots/health-redis.png" alt="Database and Redis Health Check" width="430" />
      <br /><sub><b>Health Probe (<code>/health</code>)</b> — Live database reachability &amp; Redis ping telemetry</sub>
    </td>
  </tr>
</table>

---

## Role-Based Access Control (RBAC)

Roles (`Admin`, `Customer`) are embedded in HMAC-SHA512 JWT claims (`ClaimTypes.Role`), stored in `HttpOnly` cookies, and enforced across Minimal API endpoints (`.RequireAuthorization("AdminOnly")`), SignalR hub groups, and Hangfire's `AdminDashboardAuthorizationFilter`:

| Role | Capabilities | Restricted From |
| :--- | :--- | :--- |
| **Guest** | Browse editorial storefront, filter/search products, view reviews, manage guest Redis bag, register/login | Placing orders, Stripe checkout, wishlist (`/favorites`), live concierge chat, `/orders`, `/account`, `/admin` |
| **Customer** | Full Guest access + wishlist, product reviews, shipping address, coupon checkout, Stripe payments, order history, SignalR concierge chat | Product/category mutations, user role management, viewing other customers' chats, `/admin`, `/hangfire` (Prod) |
| **Admin** | Full platform governance: 5-tab `/admin` dashboard, product/photo/coupon CRUD, categories, user role promotion, all customer concierge threads, live email SSE stream &amp; `/hangfire` | — |

---

## Architecture

> For the complete directory tree, Vertical Slice CQRS contracts, concurrency internals, and Hangfire storage modes, see [ARCHITECTURE.md](ARCHITECTURE.md).

```mermaid
flowchart LR
    B[Browser / React 19] -->|HttpOnly Cookies| WEB[Next.js 15 App Router + API Proxy]
    WEB -->|/api/v1/* & /images/*| API[.NET 10 Vertical Slice API]
    B -->|/hubs/chat + /api/hub-token| API
    API -->|EF Core 10 + rowversion| DB[(SQL Server 2022 / Azure SQL)]
    API -->|Basket + Cache| RD[(Redis 7 / Upstash TLS)]
    API -->|Background & Webhooks| EXT[Hangfire + MailKit + Stripe]
```

- **Backend (`backend/`)** uses **Feature-First Vertical Slice Architecture** across 10 self-contained feature folders (`Account`, `Basket`, `Categories`, `Chat`, `Checkout`, `Comments`, `Emails`, `Favorites`, `Orders`, `Products`) plus `Shared/` infrastructure, auto-registering Minimal API routes via `IEndpoint`.
- **Web Frontend (`frontend/src/`)** mirrors the backend slices with dedicated feature folders (`account`, `admin`, `basket`, `categories`, `chat`, `checkout`, `comments`, `emails`, `favorites`, `orders`, `products`, `shared`) and Next.js server-side proxy routes under `app/api/`.
- **Mobile App (`mobile/`)** is a full-parity **React Native + Expo SDK 58 (Expo Router)** client matching the exact CURATED gallery-minimal editorial UI (`Bodoni Moda` + `Manrope`, dark pill `FloatingBottomNav`, slide-up Redis bag drawer) powered by **Redux Toolkit + RTK Query** (`baseQueryWithReauth` with mutex-guarded 401 refresh-token rotation), `expo-secure-store`, `expo-image-picker`, and real-time **SignalR** chat.

```text
CURATED/
├── backend/            # .NET 10 Web API (Vertical Slices, EF Core, SignalR, Hangfire, Redis)
├── frontend/           # Next.js 15.3 + React 19 Web Storefront, Admin & Playwright E2E
├── mobile/             # React Native + Expo SDK 58 + Redux Toolkit & RTK Query Mobile App
├── deploy/             # VPS / Docker deployment scripts
├── docs/               # Branding assets, local SVG badges & 20 web/mobile screenshots
├── CURATED.slnx        # .NET 10 Solution pointing to backend/api.csproj
├── docker-compose.yml  # Full local 4-service stack (SQL Server 2022, Redis 7, API, Web)
├── ARCHITECTURE.md     # Deep-dive system topology & design decisions
└── README.md           # Project showcase & live demo guide
```

---

## Background Jobs & Real-Time Delivery

### Hangfire Jobs (SQL Server Storage in Docker / In-Memory on Azure F1)

| Job ID / Method | Schedule / Trigger | Purpose |
| :--- | :--- | :--- |
| `EmailBackgroundJob.SendAsync` | Fire-and-forget (`3` retries: `10s`, `30s`, `60s`) | Sends verification, password-reset, order, and Stripe payment emails via MailKit and publishes live SSE status events |
| `OutboxProcessorWorker` | `OutboxSignal` wake-up + configurable fallback poll | Dispatches `OutboxMessages` (`OrderCreated`, `OrderPaymentStatus`, `OrderExpired`) with exponential backoff & Dead-Letter recovery |
| `expire-pending-orders` | Every 5 minutes (`*/5 * * * *`) | Cancels stale `Pending` orders (> 30m), restores `Product.StockQuantity`, and cancels the Stripe `PaymentIntent` |
| `cleanup-expired-refresh-tokens` | `Cron.Daily` | Set-based `ExecuteDeleteAsync` purging refresh tokens expired or revoked > 30 days ago |
| `cleanup-expired-verification-codes` | `Cron.Daily` | Set-based `ExecuteUpdateAsync` clearing 6-digit email verification codes past their 20-minute window |

---

## Quick Start (Local Docker & Self-Hosted)

> **Prerequisite:** [Docker Desktop](https://www.docker.com/products/docker-desktop/) running locally.

### 1. Full 4-Service Docker Stack (SQL Server 2022 + Redis 7 + API + Web)

```bash
git clone https://github.com/ahmed-Basal/CURATED.git
cd CURATED
docker compose up -d --build
# -> Storefront: http://localhost:3002 | API Docs: http://localhost:8081/swagger
```

### 2. Local Development (Without Docker for App)

Start SQL Server (`localhost:1433`) and Redis (`localhost:6379`), then run:

```bash
# Terminal 1 — Backend API (http://localhost:5239)
cd backend
dotnet run --launch-profile http

# Terminal 2 — Frontend Web (http://localhost:3000)
cd frontend
npm install
npm run dev
```

### 3. React Native Mobile App (Expo Go + Redux Toolkit)

Runs directly against the live Azure API (`https://curated-egypt-api.azurewebsites.net`) out of the box — scan the QR code with **Expo Go** on iOS or Android:

```bash
cd mobile
cp .env.example .env      # Defaults to live Azure API
npm install
npx expo start            # Scan QR in Expo Go, or press 'w' for Web
```

### Local Services & Seeded Accounts (`RoleSeeder`)

| Service | Docker URL | Local Dev URL | Notes |
| :--- | :--- | :--- | :--- |
| **Storefront (Next.js 15)** | `http://localhost:3002` | `http://localhost:3000` | Server-side `/api/v1/*` proxy |
| **API & Swagger UI** | `http://localhost:8081/swagger` | `http://localhost:5239/swagger` | Stoplight Elements at `/docs` |
| **Hangfire Dashboard** | `http://localhost:8081/hangfire` | `http://localhost:5239/hangfire` | Open in Dev; Admin-only in Prod |
| **Aspire OTel Dashboard** | `http://localhost:18888` | — | Live distributed traces, metrics & logs |
| **Health Check** | `http://localhost:8081/health` | `http://localhost:5239/health` | SQL Server + Redis ping |

| Role | Email | Password | Access |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin@shopping.com` | `Admin@123456` | Full `/admin` dashboard, catalog, users, live chat, email stream, `/hangfire` |
| **Customer** | `customer@shopping.com` | `Customer@123456` | Storefront, wishlist, reviews, Redis bag, checkout, orders, concierge chat |

---

## Testing & Verification

```bash
# Full-stack Playwright E2E suite (13 tests across Guest, Customer, Admin, Desktop & Mobile)
cd frontend
npx playwright test --reporter=list

# Frontend TypeScript & production build verification
cd frontend
npx tsc --noEmit && npm run lint && npm run build

# Mobile React Native TypeScript check, Redux + Native Bridge unit tests (9/9) & Native Hermes bundles
cd mobile
npm run typecheck && npm test
npx expo export --platform android && npx expo export --platform ios

# Live 3-Role Playwright E2E Audit against Azure (Guest + Customer + Admin, 1280x800 & 390x844)
cd mobile
node e2e/live-roles-audit.mjs

# Backend .NET 10 release build & integration tests (30 fast tests + Testcontainers SQL/Redis suite)
dotnet build CURATED.slnx -c Release --nologo
dotnet test CURATED.slnx -c Release --no-build --filter "Category!=Containers" --nologo
dotnet test backend.Tests/backend.Tests.csproj -c Release --no-build --filter "Category=Containers" --nologo

# k6 Load Tests (Catalog 20->200 VUs & Flash-Sale Checkout Contention)
docker run --rm -i -v "${PWD}/load-tests:/scripts" grafana/k6 run -e BASE_URL=http://host.docker.internal:8081 /scripts/catalog-browse.js
```

- **Web Playwright Suite (`frontend/e2e/full-site.spec.ts`):** 13 tests across Guest, Customer, and Admin verifying storefront discovery, variant selection, Redis bag mutations, auth/RBAC, checkout, 5-tab Admin operations, and zero horizontal overflow on desktop (`1280×800`) and mobile (`375×812`).
- **Live Azure Mobile Audit (`mobile/e2e/live-roles-audit.mjs`):** Verifies all 3 roles live against `https://curated-egypt-mobile.azurewebsites.net` with **0 pageErrors**, **0 consoleErrors**, **0 horizontal overflow**, live **SignalR WebSocket** (`CONNECTED`), RBAC `/admin` guard enforcement, and real **Gmail SMTP + Hangfire + SSE** delivery (`queued → sending → sent`).
- **Native Modules (Kotlin & Swift) & Resilience ([`curated-native-bridge`](mobile/modules/curated-native-bridge)):**
  - **Android Kotlin ([`CuratedNativeBridgeModule.kt`](mobile/modules/curated-native-bridge/android/src/main/java/com/curated/nativebridge/CuratedNativeBridgeModule.kt)):** Expo Modules JSI bridge using `VibratorManager`/`VibrationEffect`, `ConnectivityManager` (`NetworkCapabilities`), and `android.os.Build` telemetry — compiled directly into the standalone APK.
  - **iOS Swift ([`CuratedNativeBridgeModule.swift`](mobile/modules/curated-native-bridge/ios/CuratedNativeBridgeModule.swift)):** Expo Modules JSI bridge using `UIImpactFeedbackGenerator`, `UINotificationFeedbackGenerator`, `NWPathMonitor`, and `UIDevice` — verified via `pod install` + `xcodebuild` on macOS CI.
  - **Cross-Platform Resilience & Performance:** Global [`AppErrorBoundary`](mobile/src/components/AppErrorBoundary.tsx), `React.memo` + tuned `FlatList` windowing (`initialNumToRender`, `removeClippedSubviews`), and safe Web fallback in [`nativeBridge.ts`](mobile/src/services/nativeBridge.ts) covered by **9/9 unit tests** ([`store.test.mjs`](mobile/src/store/__tests__/store.test.mjs) + [`nativeBridge.test.mjs`](mobile/src/services/__tests__/nativeBridge.test.mjs)).
- **Multi-Platform GitHub Actions CI/CD:**
  - [`ci.yml`](.github/workflows/ci.yml) — Parallel quality gates for `.NET 10`, `Next.js 15` (`tsc` + `build`), and `React Native` (`tsc` + `9/9` unit tests).
  - [`build-android-apk.yml`](.github/workflows/build-android-apk.yml) — Builds the signed standalone **Android Release APK** (with Kotlin native module) to GitHub Releases AND compiles the **Swift iOS native pod** via `xcodebuild` on `macos-latest`.

---

## Author

Built by **[Ahmed Bassal](https://github.com/ahmed-Basal)**.

---

## Star History

[![Star History Chart](https://api.star-history.com/svg?repos=ahmed-Basal/CURATED&type=Date)](https://star-history.com/#ahmed-Basal/CURATED&Date)
