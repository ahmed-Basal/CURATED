# Technical Plan: 004-checkout-stripe-orders

- **Spec Reference:** [`./spec.md`](./spec.md)
- **Constitution Check:** Enforces Principle II (zero BasketId IDOR, verified webhooks), Principle III (real Stripe payment collection, coupon parity, atomic stock restock, webhook idempotency), Principle IV (SQL indexes, pagination, cache eviction).

---

## 1. Architecture & Design Decisions
1. **Checkout Transaction Sequence:**
   - Step 1: `POST /api/v1/checkout/payment-intent` (body: `{ deliveryMethodId, couponCode? }`) validates stock, computes `Subtotal - Discount + Shipping + Tax`, creates/updates Stripe PaymentIntent with metadata `{ userId, couponCode }`, and returns `{ clientSecret, paymentIntentId, amountInCents, breakdown }`.
   - Step 2: `POST /api/v1/orders` creates the `Pending` order linked to `PaymentIntentId`, decrements stock via `rowversion`, persists `CouponCode`/`DiscountAmount`/`TaxAmount`, evicts `"catalog"` cache, and clears Redis basket.
   - Step 3: Client confirms payment via Stripe `<PaymentElement>` (Web) or `PaymentSheet` (Mobile).
   - Step 4: `StripeWebhook` verifies signature, checks `ProcessedStripeEvents`, transitions `Pending -> PaymentReceived` (or `PaymentFailed` + atomic stock restore).
2. **Idempotent Stock Restoration Helper (`InventoryRestockService`):** Shared by `StripeWebhook` (`payment_failed`/`canceled`), `CancelOrder`, and `ExpireAbandonedPendingOrdersJob`; guarded by `Order.Version` (`rowversion`) and `Order.StockRestored` (`bool`) flag so stock can NEVER be double-restored.
3. **Clean DeliveryMethod Seed:** Replace placeholder DHL/$15/Express/$121 seed strings with realistic luxury shipping tiers (e.g., Standard Insured Courier `$15` / `3–5 business days`, Express Priority Air `$35` / `1–2 business days`, White-Glove Same-Day `$65` / `Same Day`).

## 2. Data Model & Migrations
- **`Orders`:**
  - Add `UserId` (`nvarchar(450)` + FK to `AspNetUsers` with `DeleteBehavior.Restrict`), `CouponCode` (`nvarchar(50)?`), `DiscountAmount` (`decimal(18,2)`), `TaxAmount` (`decimal(18,2)`), `TrackingNumber` (`nvarchar(100)?`), `Carrier` (`nvarchar(60)?`), `CancellationReason` (`nvarchar(300)?`), `StockRestored` (`bit`), `UpdatedAt` (`datetime2`), `Version` (`rowversion`).
  - Indexes: `IX_Orders_UserId_OrderDate`, filtered unique `IX_Orders_PaymentIntentId`.
- **`ProcessedStripeEvents` (New Table):**
  - `EventId` (`nvarchar(128)` PK), `EventType` (`nvarchar(80)`), `ProcessedAt` (`datetime2`).
- **`ReturnRequests` (New Table — `P2`):**
  - `Id`, `OrderId` (FK Cascade), `UserId`, `Reason` (`nvarchar(500)`), `Status` (`Requested | Approved | Rejected | Refunded`), `CreatedAt`, `ResolvedAt?`.

## 3. API Contracts
| Method & Route | Auth Policy | Request DTO | Response DTO | Notes |
| :--- | :--- | :--- | :--- | :--- |
| `POST /api/v1/checkout/payment-intent` | `RequireAuthorization()` | `Request(DeliveryMethodId, CouponCode?)` | `200`: `{ PaymentIntentId, ClientSecret, Subtotal, Discount, Shipping, Tax, Total, AmountInCents }` | No `BasketId`; validates stock + coupon |
| `POST /api/v1/orders` | `RequireAuthorization()` | `Request(DeliveryMethodId, ShippingAddress, CouponCode?, SaveAddress?)` | `201`: `OrderResponse` | Evicts `"catalog"` cache; links `PaymentIntentId` |
| `GET /api/v1/orders` | `RequireAuthorization()` | Query: `PageNumber=1, PageSize=10, Status?` | `PagedResponse<OrderSummaryDto>` | Paginated |
| `POST /api/v1/orders/{id:int}/cancel` | `RequireAuthorization()` | `Request(Reason?)` | `200`: `OrderResponse` | Restocks + issues Stripe refund if paid |
| `POST /api/v1/orders/{id:int}/reorder` | `RequireAuthorization()` | — | `200`: `BasketResponse` | Copies in-stock items back to Redis bag |
| `GET /api/v1/orders/{id:int}/invoice` | `RequireAuthorization()` | — | `200` `application/pdf` (or HTML printable) | Order invoice receipt |

## 4. Client Architecture (Web & Mobile)
- **Web (`frontend/src/checkout/`, `frontend/src/orders/`):**
  - Wire `@stripe/stripe-js` + `@stripe/react-stripe-js` (`<Elements>` + `<PaymentElement>`) in `CheckoutPage.tsx` (with graceful test/config check for `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`).
  - Render Zod error messages for `city`, `state`, and `zipCode`; add `"Save address to profile"` checkbox.
  - Add Cancel Order button, Order Tracking stepper (`Pending → Paid → Processing → Shipped → Delivered`), Reorder button, and Download Invoice button in `OrderDetailPage.tsx`.
- **Mobile (`mobile/app/checkout.tsx`, `mobile/app/orders/`):**
  - Install `@stripe/stripe-react-native` (`StripeProvider`, `initPaymentSheet`, `presentPaymentSheet`) for native iOS/Android checkout (and Stripe Elements web fallback).
  - Add Cancel Order, Reorder, and Tracking timeline UI in `mobile/app/orders/[id].tsx`.

## 5. Security, Concurrency & Observability
- `StripeWebhook`: Refactor to CQRS command; enforce `ProcessedStripeEvents` uniqueness inside DB transaction.
- `ExpireAbandonedPendingOrdersJob`: Scheduled via Hangfire (`"*/15 * * * *"`, disabled or interval-adjusted on Azure F1 InMemory mode to avoid waking SQL).

## 6. Verification & Testing Strategy
- Backend xUnit tests: `CreatePaymentIntent` rejects out-of-stock & applies coupon identically to `CreateOrder`; `BasketId` IDOR eliminated; `CreateOrder` concurrent `rowversion` conflict; `StripeWebhook` idempotency + stock restock on `payment_failed`; `CancelOrder` restock + Stripe refund mock; cache eviction verified.
- Web Playwright E2E: Checkout form validation (all 6 address fields), valid coupon discount parity, cancel order, reorder.
