# Implementation Tasks: 004-checkout-stripe-orders

- **Spec Reference:** [`./spec.md`](./spec.md)
- **Plan Reference:** [`./plan.md`](./plan.md)

---

## Phase 1 — Critical Security & Financial Fixes (`P0`)
- [ ] **T001** `[P0]` `[BE]` Remove client-supplied `BasketId` from `CreatePaymentIntent` and `CreateOrder` (always derive `basket:{userId}` from JWT claims) (`backend/Checkout/Commands/CreatePaymentIntent.cs`, `backend/Orders/Commands/CreateOrder.cs`).
- [ ] **T002** `[P0]` `[BE]` Support `CouponCode` and stock validation in `CreatePaymentIntent` using shared `CouponPricingService` so Stripe charges match `CreateOrder` totals (`backend/Checkout/Commands/CreatePaymentIntent.cs`).
- [ ] **T003** `[P0]` `[BE]` Implement `ProcessedStripeEvents` idempotency + atomic `InventoryRestockService` on `payment_intent.payment_failed` / `payment_intent.canceled` in `StripeWebhook`, and evict `"catalog"` cache in `CreateOrder` (`backend/Checkout/Commands/StripeWebhook.cs`, `backend/Orders/Commands/CreateOrder.cs`).
- [ ] **T004** `[P0]` `[WEB]` Wire real `@stripe/react-stripe-js` `<Elements>` + `<PaymentElement>` + `stripe.confirmPayment()` in `CheckoutPage.tsx` (replacing optional payment bypass) and display missing Zod errors for `city`, `state`, `zipCode` (`frontend/src/checkout/pages/CheckoutPage.tsx`).
- [ ] **T005** `[P0]` `[MOB]` Integrate `@stripe/stripe-react-native` PaymentSheet in `mobile/app/checkout.tsx` (removing swallowed `try/catch` payment bypass).

## Phase 2 — Core Missing Order Lifecycle Features (`P1`)
- [ ] **T006** `[P1]` `[BE]` Add EF migration for `Order` enhancements (`CouponCode`, `DiscountAmount`, `TaxAmount`, `TrackingNumber`, `Carrier`, `StockRestored`, `Version`, `UserId` FK + indexes, `PaymentIntentId` unique index) and clean `DeliveryMethod` seed data (`backend/Orders/Order.cs`, `backend/Checkout/DeliveryMethod.cs`).
- [ ] **T007** `[P1]` `[BE]` Implement `POST /api/v1/orders/{id}/cancel` (restock + Stripe `RefundService` when paid), `charge.refunded` webhook handler, and `ExpireAbandonedPendingOrdersJob` (`backend/Orders/Commands/`, `backend/Checkout/Commands/`).
- [ ] **T008** `[P1]` `[BE]` Add pagination to `GET /api/v1/orders`, implement `POST /api/v1/orders/{id}/reorder`, and add printable/PDF invoice endpoint `GET /api/v1/orders/{id}/invoice` (`backend/Orders/`).

## Phase 3 — Web & Mobile Post-Purchase UX (`P2`)
- [ ] **T009** `[P2]` `[WEB/MOB]` Build Order Status Timeline stepper, Tracking Number display, Cancel Order confirmation, Reorder button, Download Invoice button, and `"Save shipping address"` checkout option across Web & Mobile.
- [ ] **T010** `[P2]` `[BE/WEB/MOB]` Implement Returns / RMA workflow (`POST /api/v1/orders/{id}/returns` + Admin approval/refund) and tax calculation service.

## Phase 4 — Automated Tests (`P1`)
- [ ] **T011** `[P1]` `[TEST]` Add backend xUnit tests covering payment-coupon parity, `rowversion` stock contention, webhook replay idempotency, payment-failure restock, and order cancellation/refund (`backend.Tests/Checkout/`, `backend.Tests/Orders/`).
