# Implementation Tasks: 007-admin-command-center

- **Spec Reference:** [`./spec.md`](./spec.md)
- **Plan Reference:** [`./plan.md`](./plan.md)

---

## Phase 1 — Admin Order Management & State Machine (`P1`)
- [ ] **T001** `[P1]` `[BE]` Implement `OrderStatusTransitions`, `GET /api/v1/admin/orders` (paginated/filtered), `GET /api/v1/admin/orders/{id}`, `PUT /api/v1/admin/orders/{id}/status` (with tracking number + customer email notification), and `POST /api/v1/admin/orders/{id}/refund` (`backend/Orders/`).
- [ ] **T002** `[P1]` `[BE]` Create `AdminAuditLog` entity + `IAuditLogger` service + `GET /api/v1/admin/audit-logs` and wire into all admin mutation handlers (`backend/Admin/`).

## Phase 2 — Analytics, Delivery Methods & User Governance (`P1`)
- [ ] **T003** `[P1]` `[BE]` Implement `GET /api/v1/admin/analytics` returning revenue totals, daily trend, status breakdown, top-selling products, and low-stock inventory alerts (`backend/Admin/Queries/GetAnalytics.cs`).
- [ ] **T004** `[P1]` `[BE]` Implement `POST/PUT/DELETE /api/v1/admin/delivery-methods` with `IsActive` toggle and `"catalog"` cache eviction (`backend/Checkout/Commands/`).
- [ ] **T005** `[P1]` `[BE]` Paginate & add search/role filters to `GET /api/v1/admin/users` and implement `PUT /api/v1/admin/users/{id}/lock` (with self-lock guard and refresh-token revocation) (`backend/Account/`).

## Phase 3 — Web & Mobile Admin Dashboard Upgrade (`P1`/`P2`)
- [ ] **T006** `[P1]` `[WEB]` Modularize `AdminDashboardPage.tsx` and add **Analytics/Overview**, **Orders Fulfillment**, **Coupons**, **Shipping**, and **Audit Log** tabs, plus **Category Edit**, product search/pagination, user lock/unlock, and destructive confirmation modals (`frontend/src/admin/`).
- [ ] **T007** `[P2]` `[MOB]` Modularize `mobile/app/admin.tsx` to add **Orders**, **Analytics KPIs**, **Coupons**, user search, self-demotion guard (fixing `admin.tsx:729-744`), product pagination/search, and rich variant editors matching Web.

## Phase 4 — Automated Tests (`P1`)
- [ ] **T008** `[P1]` `[TEST]` Write backend xUnit tests for Admin Orders state machine, Analytics math, Delivery Methods CRUD, User Lockout, and Audit Logging (`backend.Tests/Admin/`, `backend.Tests/Orders/`).
- [ ] **T009** `[P2]` `[TEST]` Add Playwright E2E test for Admin Order Fulfillment (`Pending → Shipped` with tracking) and Category Edit/Delete cleanup (`frontend/e2e/full-site.spec.ts`).
