# Feature Specification: 004-checkout-stripe-orders

- **Feature ID:** `004`
- **Status:** `Partial / Needs Hardening`
- **Priority:** `P0 (Payment Bypass & IDOR)` / `P1 (Cancel, Refunds & Tracking)`
- **Platforms:** `Backend (.NET 10)` · `Web (Next.js 15)` · `Mobile (Expo RN)`

---

## 1. Overview & Business Value
Handles end-to-end order checkout: shipping address, delivery methods, coupon discount calculation, Stripe PaymentIntent collection & webhook confirmation, `rowversion`-protected inventory deduction, and customer order lifecycle (tracking, cancellation, refunds, returns, invoices).

## 2. Current State (As-Built Audit)
- **Backend (`backend/Checkout/`, `backend/Orders/`):**
  - Entities: `DeliveryMethod`, `Order` (with owned `ShippingAddress`, `OrderStatus` enum: `Pending`, `PaymentReceived`, `PaymentFailed`, `Shipped`, `Cancelled`), `OrderItem`.
  - Endpoints: `POST /checkout/payment-intent`, `POST /checkout/webhook`, `POST /orders`, `GET /orders`, `GET /orders/{id}`, `GET /orders/delivery-methods`.
- **Web (`frontend/src/checkout/`, `frontend/src/orders/`):**
  - `CheckoutPage.tsx`, `OrdersPage.tsx`, `OrderDetailPage.tsx`. `@stripe/react-stripe-js` and `@stripe/stripe-js` are in `package.json` but **never imported**.
- **Mobile (`mobile/app/checkout.tsx`, `mobile/app/orders/`):**
  - `checkout.tsx`, `orders/index.tsx`, `orders/[id].tsx`. `@stripe/stripe-react-native` is **not installed**.

## 3. Identified Gaps, Bugs & Missing Capabilities
### Critical Security & Financial Bugs (`P0`)
1. **Checkout Payment Bypass (Zero Real Card Collection):**
   - Web `CheckoutPage.tsx:262-288` only offers an optional `"Initialize Payment Intent"` button with no Stripe `<Elements>` / `<PaymentElement>` / `stripe.confirmPayment()`. Shoppers click `"Place Order"` without paying.
   - Mobile `checkout.tsx:153-160` silently swallows `createPaymentIntent` errors in `try { ... } catch {}` and places an order with zero card input.
2. **BasketId IDOR (`CreatePaymentIntent.cs:28-32`, `CreateOrder.cs:69-70,160`):** Accepts client-supplied `BasketId` without verifying `basketId == authenticatedUserId`, allowing any logged-in user to hijack or delete another user's Redis basket.
3. **Stripe PaymentIntent vs. Order Coupon Price Mismatch (`CreatePaymentIntent.cs:64-73` vs `CreateOrder.cs:88-126`):** `CreatePaymentIntent` does not accept `CouponCode`, charging full price on Stripe while `CreateOrder` applies the discount—and `Order` doesn't even persist `CouponCode` or `DiscountAmount`.
4. **No Inventory Restock on Payment Failure or Abandoned Orders (`StripeWebhook.cs:66-77`):** `CreateOrder` decrements stock while status is `Pending`, but `payment_intent.payment_failed` never restores stock, and abandoned `Pending` orders hold stock permanently.
5. **No Webhook Idempotency & Stale Catalog Cache:** `StripeWebhook` does not deduplicate Stripe `Event.Id` (replays send duplicate emails); `CreateOrder.cs:153` decrements stock without evicting `"catalog"` `OutputCache`.

### Missing E-Commerce Features (`P1`–`P2`)
6. **Order Cancellation, Stripe Refunds & Returns/RMA:** No `POST /api/v1/orders/{id}/cancel` (restocking inventory & issuing Stripe refund if already paid), no `charge.refunded` / `payment_intent.canceled` webhook handlers, no return request workflow.
7. **Order Tracking & Fulfillment Metadata:** `Order` lacks `TrackingNumber`, `Carrier`, `EstimatedDelivery`, `ShippedAt`, `DeliveredAt`, `CancelledAt`, `CouponCode`, `DiscountAmount`, `TaxAmount`, and `UpdatedAt`. Status `Delivered` & `Refunded` are missing from `OrderStatus`.
8. **Tax Calculation:** Zero tax computation or jurisdiction rate display during checkout.
9. **Invoice / Receipt PDF & Print View:** Customers cannot download or print a formatted order receipt/invoice (`GET /api/v1/orders/{id}/invoice`).
10. **Checkout & Order UX Gaps:**
    - `DeliveryMethod` seed data (`DeliveryMethod.cs:22-37`) contains placeholder typos (`"only a week"`, `"the first fast delivery"`, `"$121 / only two weeks"`).
    - Web `CheckoutPage.tsx:205-225` omits Zod error messages for `city`, `state`, and `zipCode`.
    - No `"Save shipping address to profile"` checkbox during checkout.
    - No `"Reorder"` one-tap button on `OrderDetailPage`.
    - No pagination on `GET /api/v1/orders`.
    - Missing DB indexes on `Orders.UserId` and `Orders.PaymentIntentId`, and missing FK `Orders.UserId -> AspNetUsers`.
    - No Guest Checkout option (`P2`).

## 4. User Stories & Acceptance Criteria
### US-1: Verified Stripe Payment Collection on Web & Mobile
- **As a** Customer, **I want** to enter my card via Stripe Elements (Web) or Stripe PaymentSheet (Mobile) for the exact discounted total, **so that** my order is genuinely paid and confirmed.
- `AC-1.1`: `POST /api/v1/checkout/payment-intent` always reads the caller's own Redis basket (`basket:{userId}`), validates stock, applies any validated `CouponCode`, and computes `AmountInCents = (Subtotal - Discount + Shipping + Tax) * 100`.
- `AC-1.2`: Web mounts `<Elements>` + `<PaymentElement>` and Mobile opens Stripe `PaymentSheet` before finalizing paid checkout.

### US-2: Safe Stock Restock & Webhook Idempotency
- **As a** Store Owner, **I want** failed payments, expired pending orders, and cancellations to restore stock atomically without duplicate webhook side effects, **so that** inventory stays accurate.
- `AC-2.1`: `StripeWebhook` records `ProcessedStripeEvents(EventId)` in the same DB transaction as order updates; duplicate deliveries return `200 OK` without re-sending emails.
- `AC-2.2`: `payment_intent.payment_failed` and a recurring Hangfire job (expiring `Pending` orders > 30m old) atomically increment `StockQuantity` and evict `"catalog"` cache.

### US-3: Customer Order Cancellation, Refunds & Invoice Download
- **As a** Customer, **I want** to cancel unshipped orders, view shipment tracking, reorder past purchases, and download an invoice, **so that** I have full post-purchase control.
- `AC-3.1`: `POST /api/v1/orders/{id}/cancel` allows cancelling `Pending` or `PaymentReceived` (unshipped) orders, restores stock, triggers a Stripe refund via `RefundService` if `PaymentReceived`, and sends a cancellation email.

## 5. Functional Requirements
- `FR-01`: Remove client-supplied `BasketId` from `CreatePaymentIntent` and `CreateOrder` (always derive `basket:{userId}` from JWT claims).
- `FR-02`: Accept `CouponCode` in `CreatePaymentIntent` and compute totals via shared `CouponPricingService`; persist `CouponCode`, `DiscountAmount`, `TaxAmount`, `TrackingNumber`, `Carrier`, `StatusHistory` on `Order`.
- `FR-03`: Expand `OrderStatus` to `Pending`, `PaymentReceived`, `PaymentFailed`, `Processing`, `Shipped`, `Delivered`, `Cancelled`, `Refunded`.
- `FR-04`: Add `ProcessedStripeEvents` table + handlers for `payment_intent.succeeded`, `payment_intent.payment_failed`, `payment_intent.canceled`, and `charge.refunded`.
- `FR-05`: Add `POST /api/v1/orders/{id}/cancel`, `POST /api/v1/orders/{id}/reorder`, `GET /api/v1/orders/{id}/invoice`, `POST /api/v1/orders/{id}/returns`, and pagination on `GET /api/v1/orders`.
- `FR-06`: Add recurring Hangfire job `ExpireAbandonedPendingOrdersJob` (every 15m) to cancel stale `Pending` orders (>30m) and restock inventory.

## 6. Non-Functional Requirements
- `NFR-01` (Security): Never accept client-supplied prices, discounts, or `BasketId`; verify `Stripe-Signature` strictly.
- `NFR-02` (Performance): Add SQL indexes `IX_Orders_UserId_OrderDate` and `IX_Orders_PaymentIntentId` (unique filtered `WHERE PaymentIntentId IS NOT NULL`).

## 7. Edge Cases & Failure Modes
- Customer changes bag quantity after initializing PaymentIntent → `UpsertBasketItem` clears `PaymentIntentId`, forcing fresh intent creation with accurate amount.
- Concurrent webhook + customer cancel on the same order → `Order.Version` `rowversion` prevents double-restock or double-refund.
