# Technical Plan: 007-admin-command-center

- **Spec Reference:** [`./spec.md`](./spec.md)
- **Constitution Check:** Enforces Principle I (CQRS vertical slices for all admin operations), Principle II (`AdminOnly` + audit logging + self-protection), Principle IV (pagination on users/orders/audit logs, `IsActive` soft-disable on delivery methods), Principle V (full Web/Mobile admin parity).

---

## 1. Architecture & Design Decisions
1. **New Backend Feature Folder (`backend/Admin/` or slice extensions):**
   - `Orders/Queries/GetAllOrders.cs`, `Orders/Queries/GetAdminOrderById.cs`, `Orders/Commands/UpdateOrderStatus.cs`, `Orders/Commands/RefundOrder.cs`.
   - `Admin/Queries/GetAnalytics.cs`, `Admin/Queries/GetAuditLogs.cs`, `Admin/AdminAuditLog.cs`, `Admin/IAuditLogger.cs`.
   - `Checkout/Commands/{Create,Update,Delete}DeliveryMethod.cs` (add `IsActive` flag so existing order FKs never break).
   - `Account/Commands/LockUser.cs`.
2. **Order Status State Machine:** Define explicit transition table in `Orders/OrderStatusTransitions.cs`:
   - `Pending` → `PaymentReceived | PaymentFailed | Cancelled`
   - `PaymentReceived` → `Processing | Shipped | Cancelled | Refunded`
   - `Processing` → `Shipped | Cancelled | Refunded`
   - `Shipped` → `Delivered | Refunded`
   - `Delivered` → `Refunded`
3. **Audit Logging Service:** Inject `IAuditLogger` into all Admin command handlers so every mutation persists an `AdminAuditLog` row inside the same `SaveChangesAsync()` transaction.

## 2. Data Model & Migrations
- **`AdminAuditLogs` (New Table):**
  - `Id`, `AdminUserId` (`nvarchar(450)`), `AdminEmail` (`nvarchar(256)`), `Action` (`nvarchar(80)`), `EntityType` (`nvarchar(60)`), `EntityId` (`nvarchar(64)`), `DetailsJson` (`nvarchar(max)?`), `CreatedAt` (`datetime2`). Index `IX_AdminAuditLogs_CreatedAt`.
- **`DeliveryMethods`:** Add `IsActive` (`bit`, default `true`) and column max lengths (`Name` 100, `Description` 300, `DeliveryTime` 100).

## 3. API Contracts
| Method & Route | Auth Policy | Request / Query | Response |
| :--- | :--- | :--- | :--- |
| `GET /api/v1/admin/orders` | `AdminOnly` | `PageNumber, PageSize, Status?, Search?, From?, To?` | `PagedResponse<AdminOrderDto>` |
| `GET /api/v1/admin/orders/{id:int}` | `AdminOnly` | Route `id` | `AdminOrderDetailDto` |
| `PUT /api/v1/admin/orders/{id:int}/status` | `AdminOnly` | `Request(Status, TrackingNumber?, Carrier?, Note?)` | `AdminOrderDetailDto` |
| `POST /api/v1/admin/orders/{id:int}/refund` | `AdminOnly` | `Request(Reason?, RestockInventory=true)` | `AdminOrderDetailDto` |
| `GET /api/v1/admin/analytics` | `AdminOnly` | `Days=30, LowStockThreshold=5` | `AnalyticsDto` |
| `GET /api/v1/admin/users` | `AdminOnly` | `PageNumber, PageSize, Search?, Role?` | `PagedResponse<AdminUserDto>` |
| `PUT /api/v1/admin/users/{id}/lock` | `AdminOnly` | `Request(Locked: bool, Reason?)` | `ApiResponse` |
| `POST/PUT/DELETE /api/v1/admin/delivery-methods` | `AdminOnly` | `DeliveryMethodRequest` | `201/200/204` |
| `GET /api/v1/admin/audit-logs` | `AdminOnly` | `PageNumber, PageSize, EntityType?` | `PagedResponse<AuditLogDto>` |

## 4. Client Architecture (Web & Mobile)
- **Web (`frontend/src/admin/`):**
  - Refactor monolithic 900+ line `AdminDashboardPage.tsx` into modular tab components (`AnalyticsTab`, `OrdersTab`, `ProductsTab`, `CategoriesTab` with Edit, `CouponsTab`, `ShippingTab`, `UsersTab` with Lock/Unlock, `ChatTab`, `EmailsTab`, `AuditTab`) + shared `ConfirmDialog` component.
- **Mobile (`mobile/app/admin.tsx` + `mobile/src/components/admin/`):**
  - Break `admin.tsx` into tab components matching Web (Overview/KPIs, Orders fulfillment, Products with search/pagination/full variant pickers, Categories, Coupons, Users with search + self-demotion guard + lock/unlock, Chat, Emails).

## 5. Verification & Testing Strategy
- Backend xUnit tests: Order state-machine valid/invalid transitions, `AdminOnly` enforcement (`403` for Customer), `LockUser` revoking refresh tokens & blocking self-lock, `GetAnalytics` revenue math, `AdminAuditLog` creation on mutations.
- Web Playwright E2E: Admin updates an order `Pending -> Shipped` with tracking number and verifies customer sees updated status & tracking on `/orders/{id}`.
