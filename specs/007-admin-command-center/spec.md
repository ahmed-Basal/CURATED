# Feature Specification: 007-admin-command-center

- **Feature ID:** `007`
- **Status:** `Partial / Missing Core Tabs`
- **Priority:** `P1 (Missing Admin Orders, Analytics & Ops)`
- **Platforms:** `Backend (.NET 10)` · `Web (Next.js 15)` · `Mobile (Expo RN)`

---

## 1. Overview & Business Value
Provides Store Administrators with a complete operations console to manage orders & fulfillment, revenue analytics, products/inventory, categories, coupons, delivery methods, customers/RBAC, live concierge chat, emails, and audit trails.

## 2. Current State (As-Built Audit)
- **Web (`frontend/src/admin/pages/AdminDashboardPage.tsx`) & Mobile (`mobile/app/admin.tsx`):**
  - 5 Tabs implemented: **Products** (CRUD + image upload), **Categories** (Web: Create/Delete; Mobile: Create/Edit/Delete), **Users** (list + `Admin`/`Customer` role toggle), **Live Chat** (SignalR conversations), **Emails** (Hangfire enqueue; Web also renders SSE feed).
  - Web has 4 basic status cards (product count, user count, SignalR status, SSE status) and user search.
  - Hangfire Dashboard at `/hangfire` (`AdminDashboardAuthorizationFilter` in Production).

## 3. Identified Gaps, Bugs & Missing Capabilities
### Critical Operational Gaps (`P0`/`P1`)
1. **Zero Admin Order Management (Biggest Missing Feature):**
   - No `GET /api/v1/admin/orders` (list/filter/search all orders across customers).
   - No `GET /api/v1/admin/orders/{id}` (`GetOrderById.cs` restricts strictly to `o.UserId == currentUserId`, blocking Admins!).
   - No `PUT /api/v1/admin/orders/{id}/status` (transition `Pending → PaymentReceived → Processing → Shipped → Delivered → Cancelled`, attach `TrackingNumber`/`Carrier`, issue Stripe refunds).
   - Because of this, `OrderStatus.Shipped` and `OrderStatus.Cancelled` are **completely unreachable dead enum values**.
2. **Zero Sales, Revenue & Inventory Analytics:** No `GET /api/v1/admin/analytics` endpoint for GMV/revenue over time (7d/30d/90d), order counts by status, average order value (AOV), top-selling products, or low-stock / out-of-stock alerts.
3. **No Delivery Methods CRUD:** `DeliveryMethods` has only `GET /orders/delivery-methods`—Admins cannot add, edit pricing/times, or disable shipping options.
4. **No Standalone Coupons Tab:** Coupons cannot be managed centrally (creation, expiry, usage metrics, deactivation).
5. **Incomplete User Governance:**
   - `GET /api/v1/admin/users` is unpaginated full-table scan.
   - Admins cannot lock/ban/suspend (`LockoutEnd`), unlock, or delete abusive accounts.
   - **Mobile Self-Demotion Bug (`mobile/app/admin.tsx:729-744`):** Mobile UI lets an Admin click toggle on their own row (Web guards via `isSelf` at `AdminDashboardPage.tsx:842,879`).
6. **Zero Audit Logging:** No `AdminAuditLogs` table recording who changed a user role, edited/deleted a product, refunded an order, or updated shipping rates.
7. **Admin UX & Parity Gaps:**
   - Web has **no Category Edit UI** (despite `PUT /categories/{id}` existing and Mobile having it).
   - Both Web (`AdminDashboardPage.tsx:92`) and Mobile (`admin.tsx:79`) hardcode `pageSize: 50` on Admin Products with **no search or pagination**.
   - Web has **no confirmation modal** before deleting a product or category.
   - Mobile lacks Admin KPI cards, user search, and custom color/shoe-size variant editors.

## 4. User Stories & Acceptance Criteria
### US-1: Full Admin Order Fulfillment Workflow
- **As an** Admin, **I want** an Orders tab where I can search/filter all customer orders, inspect details, update fulfillment status (`Processing → Shipped → Delivered`), enter carrier tracking numbers, and trigger refunds, **so that** I can actually fulfill orders.
- `AC-1.1`: `GET /api/v1/admin/orders` supports pagination, `status`, `search` (order ID or buyer email), and date range filters.
- `AC-1.2`: `PUT /api/v1/admin/orders/{id}/status` validates allowed state transitions, saves `TrackingNumber`/`Carrier`, enqueues a customer status-update email via Hangfire, and writes an `AdminAuditLog` entry.

### US-2: Business KPIs & Low-Stock Inventory Alerts
- **As an** Admin, **I want** an Overview/Analytics tab showing total revenue, orders by status, daily revenue trend, top products, and low-stock items (`StockQuantity <= 5`), **so that** I can restock before running out.
- `AC-2.1`: `GET /api/v1/admin/analytics?days=30` returns revenue totals, order breakdown by status, daily time series, top 5 products, and low-stock alert list.

### US-3: Complete Catalog, Delivery, Coupon & User Governance
- **As an** Admin, **I want** CRUD for Delivery Methods and Coupons, paginated user/product tables with search, user suspension (`Lockout`), category editing on Web, delete confirmations, and an Audit Log, **so that** store operations are safe and auditable.
- `AC-3.1`: `PUT /api/v1/admin/users/{id}/lock` sets `LockoutEnd` and immediately revokes all active refresh tokens for that user.

## 5. Functional Requirements
- `FR-01`: Add Admin Orders vertical slice: `GET /api/v1/admin/orders`, `GET /api/v1/admin/orders/{id}`, `PUT /api/v1/admin/orders/{id}/status`, `POST /api/v1/admin/orders/{id}/refund`.
- `FR-02`: Add Admin Analytics slice: `GET /api/v1/admin/analytics`.
- `FR-03`: Add Admin Delivery Methods CRUD: `POST/PUT/DELETE /api/v1/admin/delivery-methods` (evicting `"catalog"` cache).
- `FR-04`: Paginate `GET /api/v1/admin/users` (with `search`, `role` filters) and add `PUT /api/v1/admin/users/{id}/lock`.
- `FR-05`: Add `AdminAuditLog` entity (`Id`, `AdminUserId`, `AdminEmail`, `Action`, `EntityType`, `EntityId`, `DetailsJson`, `CreatedAt`) + `GET /api/v1/admin/audit-logs`.
- `FR-06`: Expand Web & Mobile Admin Dashboards to include **Overview/Analytics**, **Orders**, **Products** (paginated + search + multi-photo + variants), **Categories** (with Edit on Web), **Coupons**, **Shipping**, **Users** (paginated + search + lock/unlock + self-demotion guard on Mobile), **Chat**, **Emails**, and **Audit Log**.

## 6. Non-Functional Requirements
- `NFR-01` (Security): Every `/api/v1/admin/*` route enforces `.RequireAuthorization("AdminOnly")` and logs all state mutations to `AdminAuditLogs`.
- `NFR-02` (UX): All destructive actions (delete product/category/coupon, cancel/refund order, demote/lock user) require explicit confirmation dialogs on Web & Mobile.

## 7. Edge Cases & Failure Modes
- Invalid order status transition (e.g., `Delivered -> Pending` or `Cancelled -> Shipped`) returns `400 Bad Request`.
- Admin attempting to lock or demote their own account returns `400 Bad Request`.
- Deleting a `DeliveryMethod` referenced by historical `Orders` (`DeleteBehavior.Restrict`) is rejected (`409 Conflict`)—Admins deactivate (`IsActive = false`) instead.
