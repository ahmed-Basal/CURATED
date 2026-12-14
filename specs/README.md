# CURATED — Master Spec Kit Index & Missing Features Audit

Welcome to the **CURATED Spec Kit**. This directory documents the **entire full-stack platform** (`.NET 10` Backend + `Next.js 15` Web + `React Native Expo` Mobile + Docker/Azure Infrastructure) following the GitHub Spec Kit methodology:

- **Governance:** [`.specify/memory/constitution.md`](../.specify/memory/constitution.md)
- **Templates:** [`.specify/templates/`](../.specify/templates/)
- **Feature Specifications:** `specs/001` through `specs/009` (each containing `spec.md`, `plan.md`, and `tasks.md`).

---

## 1. Full Platform Spec Matrix

| Spec | Domain | Current Status | Critical Bugs / P0 Security | Key Missing Features |
| :--- | :--- | :--- | :--- | :--- |
| [`001-auth-identity-rbac`](./001-auth-identity-rbac/spec.md) | Authentication, Identity, Profile & RBAC | `Partial / Needs Hardening` | **5 P0s:** `forgot-password` leaks 6-digit code in JSON; `change-password` unauthenticated; `activate-email` mutates via GET w/o rate limit; `X-Forwarded-For` rate-limit bypass; permissive prod CORS fallback | Profile editing (`PUT /account/profile`), multi-address book, delete account/GDPR, token revocation on password/role change, refresh-token reuse detection, OAuth/Social login, 2FA/MFA, active sessions list |
| [`002-catalog-products-categories`](./002-catalog-products-categories/spec.md) | Products, Categories, Media & Discovery | `Partial / Needs Hardening` | **3 P0s:** Arbitrary file upload (no extension/MIME/size check); `DELETE /categories` cascades & wipes products + orphans files; disk image deleted before DB commit | SKU/per-variant inventory & pricing, multi-photo add/delete/reorder API, Azure Blob/S3 persistent storage (replacing ephemeral `wwwroot`), price-range/brand/color/size filters, debounced search + URL sync, soft-delete/archive, SEO/OpenGraph/JSON-LD |
| [`003-shopping-bag-coupons`](./003-shopping-bag-coupons/spec.md) | Redis Shopping Bag & Promotions/Coupons | `Partial / Needs Hardening` | **2 P0s:** Mobile `BagDrawerModal` sends delta (`±1`) to absolute-quantity endpoint (deleting/resetting items); Quick-Add on Web & Mobile overwrites existing quantity to `1` | Guest shopping cart + login cart merge, standalone `Coupon` entity (expiry, usage cap, min spend, cart-wide, fixed-amount), bag coupon preview, total multi-variant stock enforcement, client-side stock limit UI |
| [`004-checkout-stripe-orders`](./004-checkout-stripe-orders/spec.md) | Checkout, Stripe Payments & Orders | `Partial / Needs Hardening` | **4 P0s:** No real Stripe card collection on Web or Mobile (payment bypass); `BasketId` IDOR in `CreatePaymentIntent` & `CreateOrder`; PaymentIntent ignores coupon discounts; failed/cancelled payments never restock inventory | Real Stripe Elements (Web) & Stripe PaymentSheet (Mobile), webhook event idempotency, abandoned `Pending` order expiry & restock job, customer/admin order cancellation & Stripe refunds, returns/RMA, tax calculation, order tracking number & timeline, invoice/PDF receipt, guest checkout, reorder button |
| [`005-reviews-wishlist-engagement`](./005-reviews-wishlist-engagement/spec.md) | Product Reviews, Wishlist & Newsletter | `Partial / Needs Hardening` | **1 P0:** Nested comment depth `>=2` becomes invisible on GET and causes 500 FK error on DELETE | Star ratings (1–5) & average rating aggregation, Verified Purchase badge, Admin comment moderation (currently 403s), Mobile comment edit UI, Web Favorites Quick-Add, persistent `NewsletterSubscribers` table + unsubscribe, pagination on comments & favorites |
| [`006-realtime-concierge-emails`](./006-realtime-concierge-emails/spec.md) | SignalR Concierge Chat & Transactional Emails/SSE | `Partial / Needs Hardening` | **4 P0s:** `POST /emails/send` unauthenticated open SMTP relay; `GET /emails/stream` unauthenticated PII leak; `GetChatHistory` returns OLDEST 100 messages; `EmailService` ignores `EmailSetting:Username` | Mobile live Email SSE / notifications, Push Notifications (`expo-notifications`), SignalR Redis backplane & distributed SSE for scale-out, typing indicators & read-receipt live broadcast, chat attachments/images, chat pagination |
| [`007-admin-command-center`](./007-admin-command-center/spec.md) | Admin Dashboard, Operations & Governance | `Partial / Missing Core Tabs` | **2 P0s:** Zero Admin Order endpoints (`OrderStatus.Shipped`/`Cancelled` unreachable); Mobile admin allows self-demotion | **Admin Orders Management tab** (list/filter/view/status updates/tracking/refunds), **Sales & Revenue Analytics/KPIs**, **Low-Stock Inventory Alerts**, **Delivery Methods CRUD**, **Standalone Coupons Manager**, **User Ban/Lockout/Delete**, **Audit Log**, Web Category Edit UI, delete confirmation dialogs, pagination |
| [`008-mobile-native-parity-offline`](./008-mobile-native-parity-offline/spec.md) | Mobile App Parity, Native Modules & Offline | `Partial / Needs Hardening` | **1 P0:** Mobile `BagDrawerModal` broken qty (tracked in `003`); plus `activate-email` cannot auto-login on mobile (cookie-only tokens) | Full Web↔Mobile parity (variant palette names, custom admin variants, `?next=` return URL, copy coupon, standalone reset-password route, fixed gallery width in 430px web frame), Push Notifications, Offline banner + persisted RTK cache, Universal Links / App Links, Biometric login, native Maestro/Detox E2E |
| [`009-platform-devops-testing-ux`](./009-platform-devops-testing-ux/spec.md) | Infra, Docker, CI/CD, Testing & Global UX | `Partial / Broken Prod Compose` | **2 P0s:** `docker-compose.prod.yml` still uses PostgreSQL while backend is SQL Server (crashes on start); **0 backend tests & 0 frontend unit tests** | Fix `docker-compose.prod.yml` & `Caddyfile` & `.env.example`, non-root Docker container + `HEALTHCHECK`, Backend xUnit + `WebApplicationFactory` suite, Frontend Vitest + RTL suite, clean CI test gates, remove Playwright `setTimeout` hacks & leaked test data, Next.js `not-found.tsx`/`error.tsx`, SEO (`generateMetadata`, `sitemap.ts`, JSON-LD), i18n/RTL (Arabic), Dark Mode, WCAG AA A11y |

---

## 2. Executive Priority Summary (What Is Missing & What Must Be Fixed First)

### P0 — Immediate Blockers (Security Vulnerabilities & Broken Production Flows)
1. **Account Takeover:** `POST /api/v1/auth/forgot-password` returns the 6-digit `Code` directly in the HTTP 200 JSON response (`backend/Account/Commands/ForgotPassword.cs:46`).
2. **Open Email Relay & PII Stream Leak:** `POST /api/v1/emails/send` and `GET /api/v1/emails/stream` have zero authentication (`backend/Emails/`).
3. **Unauthenticated Password Change:** `POST /api/v1/auth/change-password` lacks `.RequireAuthorization()` and `"auth"` rate limiting (`backend/Account/Commands/ChangePassword.cs:48`).
4. **Checkout Payment Bypass & Price Mismatch:** Neither Web (`CheckoutPage.tsx`) nor Mobile (`checkout.tsx`) collects card details via Stripe Elements / Stripe RN SDK; `CreatePaymentIntent` ignores coupons; `BasketId` has an IDOR vulnerability (`CreatePaymentIntent.cs`, `CreateOrder.cs`).
5. **Broken Mobile Cart Quantity:** `mobile/src/components/BagDrawerModal.tsx:41-48` sends `±1` delta to an absolute-quantity API, deleting items on `−` and resetting to `1` on `+`.
6. **Broken Self-Hosted Prod Docker Stack:** `docker-compose.prod.yml` provisions PostgreSQL while `backend/api.csproj` is SQL Server-only.
7. **Inventory Loss & Silent Cascade Deletion:** `StripeWebhook` never restocks on `payment_intent.payment_failed`; `DELETE /categories/{id}` cascade-deletes all products and orphans disk images; `ImageStorage` accepts arbitrary file extensions without validation.
8. **Chat History & SMTP Bugs:** `GetChatHistory` fetches the *oldest* 100 messages; `EmailService` ignores `EmailSetting:Username`; rate limiters trust spoofable `X-Forwarded-For`; CORS falls back to allow-all with credentials if `AllowedOrigins` is empty.

### P1 — Major Missing E-Commerce Features
1. **Admin Order Management & Fulfillment Lifecycle** (`GET /admin/orders`, `PUT /admin/orders/{id}/status`, tracking numbers, unlocking `Shipped`/`Cancelled`).
2. **Order Cancellation, Stripe Refunds & Returns/RMA** (with atomic stock restoration).
3. **Product Star Ratings (1–5), Average Rating & Verified Purchase Badges + Admin Comment Moderation**.
4. **Standalone Coupon & Promotions Engine** (expiry, usage limits, cart-wide/fixed/percent discounts, min order value).
5. **True Product Variants / SKU Inventory** (per color+size stock, price delta, variant photo).
6. **Admin Analytics Dashboard & Inventory Alerts** (revenue, orders by status, top products, low-stock warnings).
7. **Guest Shopping Cart + Automatic Merge on Login** (and optional Guest Checkout).
8. **Durable Cloud Media Storage** (Azure Blob Storage / S3 instead of ephemeral container `wwwroot`) + **Multi-Photo Editing**.
9. **User Profile Editing, Multiple Saved Addresses & Account Deletion**.
10. **Automated Test Suites** (Backend xUnit/Integration tests — currently `0`; Frontend Vitest/RTL — currently `0`).

### P2 — Cross-Platform Parity, Discovery & Modern UX
1. **Discovery Upgrades:** Price range filter, Brand/Color/Size facet filters, debounced search, URL query-param sync, "Newest"/"Top Rated" sorts, Delivery Methods CRUD.
2. **Web ↔ Mobile Parity:** Web Category Edit & Favorites Quick-Add; Mobile Comment Edit, live Email SSE/Push notifications, `?next=` redirect, rich variant selectors, self-demotion guard, fixed desktop-frame gallery width.
3. **Production Web Polish:** Next.js `not-found.tsx` / `error.tsx` / `loading.tsx`, dynamic SEO metadata + JSON-LD + `sitemap.ts`, WCAG AA accessibility (`BasketDrawer` dialog/focus trap, label `htmlFor`), remove hardcoded demo credentials in production builds.
4. **Pagination & Database Hygiene:** Paginate all unbounded endpoints (`admin/users`, `orders`, `favorites`, `comments`, `chat/conversations`), add missing SQL indexes, enforce uniform CQRS handlers, persist `NewsletterSubscribers`, add Admin Audit Logging.

### P3 — Enterprise Scale & Localization
1. **i18n & RTL Support** (English + Arabic + multi-currency formatting).
2. **Dark Mode** across Web & Mobile.
3. **OAuth / Social Login (Google, Apple), 2FA/MFA, Active Session Management & Biometric Auth**.
4. **Horizontal Scale-Out:** Redis backplane for SignalR & distributed SSE/PubSub, native mobile offline cache & push notifications (`expo-notifications`), Universal Links / App Links, Maestro/Detox native E2E.
