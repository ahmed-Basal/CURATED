# CURATED — Project Constitution

> **Spec Kit Authority Document** · Governing rules for all specifications (`specs/*/spec.md`), technical plans (`specs/*/plan.md`), implementation tasks (`specs/*/tasks.md`), and code changes across `backend/`, `frontend/`, `mobile/`, and infrastructure.

---

## 1. Product Vision & Scope

**CURATED** is a self-hostable, multi-platform luxury e-commerce platform combining:
- **Backend API (`backend/`):** .NET 10 ASP.NET Core Minimal APIs using Feature-First Vertical Slice Architecture (`backend/<Feature>/Commands|Queries`), lightweight CQRS (`ICommand<T>`, `IQuery<T>`, `Result<T>`), EF Core 10 (SQL Server 2022 / Azure SQL Serverless), StackExchange.Redis (Redis 7 / Upstash TLS), SignalR, Hangfire, MailKit, Stripe, and native .NET 10 Server-Sent Events (SSE).
- **Web Storefront & Admin (`frontend/`):** Next.js 15.3 (App Router, `output: "standalone"`), React 19, TypeScript, Tailwind CSS 4, TanStack Query v5, Zustand v5, React Hook Form + Zod, Stripe Elements, and Playwright E2E.
- **Mobile App (`mobile/`):** React Native 0.88 (Expo SDK 58 + Expo Router), TypeScript, Redux Toolkit + RTK Query (`baseQueryWithReauth`), `expo-secure-store`, `expo-image-picker`, SignalR, and the native Kotlin/Swift JSI bridge (`mobile/modules/curated-native-bridge/`).
- **Deployment Topologies:** Zero-cost Azure Free Tier (`F1 Free` Linux App Services + Azure SQL Serverless Free Offer + Upstash Redis) AND self-hosted Docker Compose + Caddy VPS stack.

---

## 2. Non-Negotiable Architectural Principles

### Principle I — Feature-First Vertical Slices & Uniform CQRS
1. Every backend capability MUST live under `backend/<Feature>/` with `Commands/` and `Queries/`, an entity + `IEntityTypeConfiguration<T>`, and auto-discovered Minimal API endpoints implementing `IEndpoint`.
2. Every command and query MUST route through `ICommandHandler<,>` or `IQueryHandler<,>` returning `Result<T>` (never bypass CQRS with inline `AppDbContext`/`UserManager` queries inside endpoint lambdas).
3. Expected domain/business failures MUST return typed `Result<T>` (`400`, `401`, `403`, `404`, `409`) with structured JSON error payloads (never drop messages on `401 Unauthorized`). Unexpected faults are handled exclusively by `GlobalExceptionHandler` + RFC 7807 `ProblemDetails`.

### Principle II — Zero-Trust Security & Ownership Enforcement
1. **Never leak secrets or verification codes** in HTTP responses, URL query parameters, client bundles, or public release notes (e.g., `forgot-password` MUST NOT return reset codes in JSON).
2. **Explicit Auth & RBAC on every sensitive route:** Every mutation or user-data read MUST explicitly declare `.RequireAuthorization()` or `.RequireAuthorization("AdminOnly")`. No unauthenticated SMTP relay (`POST /api/v1/emails/send`) and no unauthenticated PII stream (`GET /api/v1/emails/stream`).
3. **Server-Derived Identity Only (Zero IDOR):** Ownership keys (`UserId`, `BasketId`, `Email` for password change) MUST be derived from authenticated JWT claims (`ClaimTypes.NameIdentifier`), NEVER trusted from client request bodies or query strings unless verified against `Admin` role.
4. **Hardened Auth & Session Lifecycle:**
   - All state-changing auth operations MUST use `POST` (never `GET`), be protected by `"auth"` rate limiting, and revoke active refresh tokens upon password reset, password change, or role change.
   - `TokenValidationParameters` MUST validate Issuer, Audience, Lifetime (`ClockSkew = TimeSpan.Zero`), and SigningKey.
   - Refresh-token replay of a previously revoked token MUST trigger token-family revocation.
   - Production CORS MUST fail closed (never fall back to `SetIsOriginAllowed(_ => true)` with `AllowCredentials()`).
   - `ForwardedHeaders` MUST only trust configured reverse-proxy networks/proxies so `X-Forwarded-For` cannot spoof rate limiters.
   - Default seeded demo accounts (`admin@shopping.com`, `customer@shopping.com`) MUST NEVER be seeded with hardcoded passwords in Production unless explicitly enabled via opt-in configuration.
5. **Safe File Uploads:** Uploaded files MUST be validated by allowlisted extension, MIME type, magic bytes, and max byte size (e.g., 5 MB), stored with sanitized random filenames (never user-supplied extensions), and persisted to durable object storage (Azure Blob Storage / S3) in cloud deployments.

### Principle III — Financial, Pricing & Inventory Integrity
1. **100% Server-Side Pricing:** Totals, subtotals, shipping fees, taxes, and coupon discounts MUST be computed exclusively on the server from authoritative SQL Server records.
2. **Payment-Order Parity:** `CreatePaymentIntent` and `CreateOrder` MUST compute the exact same net amount (including validated coupons, shipping, and tax). Real card payment confirmation (Stripe Elements on Web, `@stripe/stripe-react-native` PaymentSheet on Mobile) MUST be required before marking an order paid.
3. **Optimistic Concurrency & Stock Recovery:** Inventory decrements MUST use SQL Server `rowversion` (`Product.Version`) inside atomic transactions. Payment failure (`payment_intent.payment_failed`), order cancellation, and abandoned `Pending` order expiration MUST atomically restock inventory and evict the `"catalog"` output cache.
4. **Webhook Idempotency:** Stripe webhooks MUST verify `Stripe-Signature` and deduplicate processed Stripe `Event.Id` values so replays never trigger duplicate emails or double state transitions.

### Principle IV — Data Integrity & Performance
1. Database schemas MUST enforce column max lengths matching FluentValidation rules, foreign-key constraints with safe delete behaviors (`Restrict` on `Category -> Product`, never silent cascade deletion of catalog products), and indexes on all lookup columns (`RefreshTokens.Token`, `Orders.UserId`, `Orders.PaymentIntentId`, `Products.CouponCode`, `Products.Brand`, `Products.NewPrice`).
2. All list endpoints MUST support cursor or page-based pagination with bounded max `PageSize` (`<= 50`) and escaped SQL `LIKE` wildcards.
3. File system / blob deletions MUST occur *after* `SaveChangesAsync()` commits (or via outbox/background cleanup), never before DB commit.
4. Startup migrations MUST fail fast on fatal schema errors rather than swallowing exceptions and serving traffic against a broken schema.

### Principle V — Web & Mobile Platform Parity
1. Every customer-facing and admin capability MUST maintain parity across **Web (`frontend/`)** and **Mobile (`mobile/`)** unless platform-specific (e.g., native haptics, biometrics, push notifications).
2. Shared domain semantics (absolute vs. delta basket quantities, quick-add increment vs. overwrite, variant palettes, admin role guards, comment editing/moderation) MUST behave identically across Web and Mobile.
3. Visual identity follows the CURATED gallery-minimal editorial system (`Bodoni Moda` serif display, `Manrope` sans UI, warm ivory/stone surfaces `#FFFFFF` / `#FAFAF8`, espresso ink `#3E352B`), with planned support for dark theme, WCAG AA accessibility, and i18n/RTL (English + Arabic).

### Principle VI — Quality Gates & Automated Verification
1. Every backend vertical slice MUST have automated unit and/or `WebApplicationFactory` integration tests covering happy paths, validation failures, RBAC enforcement, and concurrency edge cases.
2. Every frontend and mobile feature MUST include component/hook tests (`Vitest`/`RTL` on Web; `node:test` + `@testing-library/react-native` on Mobile) plus deterministic E2E specs free of hardcoded `setTimeout` sleeps and test-data leaks.
3. CI (`.github/workflows/ci.yml`) MUST run backend build + `dotnet test`, web typecheck + lint + unit tests + build, and mobile typecheck + unit tests on every PR.
4. Self-hosted `docker-compose.yml` and `docker-compose.prod.yml` MUST stay aligned with the active database provider (SQL Server 2022) and required environment variables.

---

## 3. Spec-Driven Development Workflow

1. **Constitution First:** Every new feature or fix MUST pass a Constitution Check in its `plan.md`.
2. **Spec (`specs/<NNN-name>/spec.md`):** Defines user stories, functional requirements (`FR-*`), non-functional requirements (`NFR-*`), current implementation status, explicit gaps, and verifiable acceptance criteria (`AC-*`).
3. **Plan (`specs/<NNN-name>/plan.md`):** Maps requirements to exact files across `backend/`, `frontend/`, `mobile/`, database migrations, API contracts, security mitigations, and testing strategy.
4. **Tasks (`specs/<NNN-name>/tasks.md`):** Breaks the plan into sequential, dependency-ordered tasks (`T001`, `T002`, ...) tagged by priority (`P0` Security/Critical Bug, `P1` Core Missing Feature, `P2` Parity & UX, `P3` Scale/Enterprise) and layer (`[BE]`, `[WEB]`, `[MOB]`, `[INFRA]`, `[TEST]`).
