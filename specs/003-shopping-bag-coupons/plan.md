# Technical Plan: 003-shopping-bag-coupons

- **Spec Reference:** [`./spec.md`](./spec.md)
- **Constitution Check:** Enforces Principle I (CQRS `ValidateCoupon`), Principle III (shared server-side coupon math + `rowversion` redemption caps), Principle V (fixes critical Mobile cart parity bug).

---

## 1. Architecture & Design Decisions
1. **Shared Pricing & Coupon Service (`CouponPricingService`):** Extract a single pure + DB-backed service used identically by `ValidateCoupon`, `CreatePaymentIntent`, and `CreateOrder` so Bag preview, Stripe charge, and Order total can never diverge.
2. **Idempotent Basket API Enhancement:** Extend `PUT /api/v1/basket/items` request with optional `bool Increment = false`. When `Increment = true`, the handler adds `Quantity` to any existing matching `(ProductId, Color, Size)` line; when `false` (default), it sets absolute `Quantity`. This fixes Quick-Add cleanly across both Web and Mobile without client-side race conditions.
3. **Guest Basket Persistence:** Store guest items in `localStorage` (`curated_guest_basket`) on Web and `AsyncStorage`/`secureStorage` on Mobile; trigger `POST /api/v1/basket/merge` inside the post-login callback on both platforms.

## 2. Data Model & Migrations
- **`Coupons` (New Table):**
  - `Id`, `Code` (`nvarchar(50)`, unique uppercase), `Type` (`Percentage | FixedAmount | FreeShipping`), `Value` (`decimal(18,2)`), `MinOrderAmount` (`decimal(18,2)?`), `MaxDiscountAmount` (`decimal(18,2)?`), `StartsAt`, `ExpiresAt?`, `MaxRedemptions` (`int?`), `MaxRedemptionsPerUser` (`int?`), `CurrentRedemptions` (`int`), `Scope` (`Cart | Category | Product`), `ScopeId` (`int?`), `IsActive` (`bit`), `Version` (`rowversion`).
- **`CouponRedemptions` (New Table):**
  - `Id`, `CouponId` (FK Restrict), `UserId` (FK Cascade), `OrderId` (FK Cascade), `DiscountApplied` (`decimal(18,2)`), `RedeemedAt`. Index `(CouponId, UserId)`.
- **Redis Key Convention:** Prefix keys with `basket:{userId}` (with one-release read fallback to legacy `{userId}` if needed).

## 3. API Contracts
| Method & Route | Auth Policy | Request DTO | Response DTO | Notes |
| :--- | :--- | :--- | :--- | :--- |
| `PUT /api/v1/basket/items` | `RequireAuthorization()` | `Request(ProductId, Color?, Size?, Quantity, Increment=false)` | `200`: `BasketResponse` | Validates variant + total stock; clears stale `PaymentIntentId` |
| `POST /api/v1/basket/merge` | `RequireAuthorization()` | `Request(Items[])` | `200`: `MergeBasketResponse(Basket, Adjustments[])` | Merges guest bag on login |
| `POST /api/v1/coupons/validate` | Anonymous/Auth; rate-limited | `Request(Code, Items[]?)` | `200`: `CouponValidationResponse(Valid, Code, Type, DiscountAmount, FreeShipping, Message)` | Exact cart discount calculation via CQRS |
| `GET/POST/PUT/DELETE /api/v1/admin/coupons` | `AdminOnly` | `CouponUpsertRequest` | `200/201/204` | Full coupon lifecycle management |

## 4. Client Architecture (Web & Mobile)
- **Web (`frontend/src/basket/`, `frontend/src/shared/store.ts`):**
  - Add guest cart state (persisted to `localStorage`) in Zustand; call `POST /api/v1/basket/merge` on login.
  - Update `ProductCard.tsx` Quick-Add to pass `increment: true`.
  - Update `BasketDrawer.tsx` to display `upsertMutation` errors, coupon preview input, and dynamic delivery pricing from `GET /orders/delivery-methods`.
- **Mobile (`mobile/src/components/BagDrawerModal.tsx`, `mobile/src/store/slices/basketSlice.ts`):**
  - Fix `handleAdjustQuantity` to pass `item.quantity + delta` (and disable `+` when `item.quantity >= item.stockQuantity`).
  - Update `ProductCard.tsx` & `favorites.tsx` Quick-Add to pass `increment: true`.
  - Support guest basket in Redux + persisted storage with post-login merge, and add coupon preview in `BagDrawerModal`.

## 5. Security, Concurrency & Observability
- `Coupons.Version` (`rowversion`) prevents concurrent over-redemption beyond `MaxRedemptions`.
- FluentValidation added to `CreateBasket` and `UpsertBasketItem` (reject negative absurd quantities, cap max quantity per line e.g. 99).

## 6. Verification & Testing Strategy
- Backend xUnit tests: `Increment=true` vs absolute quantity, multi-variant stock cap, `POST /basket/merge` clamping, expired/maxed/min-spend coupon rejection, concurrent redemption concurrency test.
- Mobile `node:test` + RNTL tests specifically asserting `BagDrawerModal` `+`/`−` sends absolute quantities `qty+1`/`qty-1` and `0` deletes.
- Web Playwright test verifying Guest add-to-bag → Login → merged bag persists + coupon preview works.
