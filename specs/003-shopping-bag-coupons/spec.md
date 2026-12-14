# Feature Specification: 003-shopping-bag-coupons

- **Feature ID:** `003`
- **Status:** `Partial / Needs Hardening`
- **Priority:** `P0 (Broken Mobile Cart)` / `P1 (Guest Cart & Coupon Engine)`
- **Platforms:** `Backend (.NET 10)` · `Web (Next.js 15)` · `Mobile (Expo RN)`

---

## 1. Overview & Business Value
Provides a distributed Redis-backed shopping bag (3-day TTL) and promotional coupon system across Web and Mobile with accurate stock enforcement and discount math.

## 2. Current State (As-Built Audit)
- **Backend (`backend/Basket/`, `backend/Products/Queries/ValidateCoupon.cs`):**
  - Redis store: `BasketRedisStore` (`StackExchange.Redis`, raw key `{userId}`, 3-day TTL).
  - Endpoints: `GET /basket`, `POST /basket` (bulk replace, unused by clients), `PUT /basket/items` (absolute quantity; `<=0` removes), `DELETE /basket`, `POST /coupons/validate`.
- **Web (`frontend/src/basket/`):**
  - `BasketDrawer.tsx` slide-over drawer, `basket/api.ts` React Query hooks.
- **Mobile (`mobile/src/components/BagDrawerModal.tsx`, `mobile/src/store/slices/basketSlice.ts`):**
  - Slide-up modal drawer, RTK Query basket endpoints, Redux subtotal/count/coupon selectors.

## 3. Identified Gaps, Bugs & Missing Capabilities
### Critical Bugs (`P0`)
1. **Mobile Bag Quantity Controls Broken (`mobile/src/components/BagDrawerModal.tsx:41-48,160-175`):** Passes `delta` (`-1` or `+1`) directly to `PUT /api/v1/basket/items` which expects an **absolute** `Quantity`. Tapping `−` sends `-1` (immediately deleting the item); tapping `+` sends `1` (resetting quantity to 1).
2. **Quick-Add Overwrites Existing Quantity (`frontend/src/products/components/ProductCard.tsx:33-39`, `mobile/src/components/ProductCard.tsx:64-69`, `mobile/app/favorites.tsx:46`):** Always sends `quantity: 1` to `PUT /basket/items`, resetting an item with qty 3 back to 1 instead of incrementing.
3. **Multi-Variant Stock Bypass & Unvalidated Variants (`CreateBasket.cs:54`, `UpsertBasketItem.cs:70`):** Checks stock per line rather than total quantity across all variants of the same product (until `ProductVariant` stock lands), does not validate `Color`/`Size` against product options, and leaves stale `PaymentIntentId` intact on item update.

### Missing E-Commerce Features (`P1`–`P2`)
4. **No Guest Shopping Bag & Login Cart Merge:** Anonymous visitors are blocked and redirected to `/auth/login` when tapping "Add to Bag". No guest cookie/local cart and no automatic merge into Redis basket upon login/register (`POST /api/v1/basket/merge`).
5. **No Standalone `Coupon` Promotions Engine:** Coupons are currently 2 columns (`CouponCode`, `CouponDiscountPercent`) on `Product`. Missing:
   - Expiration dates (`StartsAt`, `ExpiresAt`)
   - Usage limits (`MaxRedemptions`, `MaxPerUser`, `CouponRedemption` audit table)
   - Minimum order subtotal (`MinOrderAmount`)
   - Discount types (`Percentage` vs. `FixedAmount` vs. `FreeShipping`)
   - Cart-wide vs. category-scoped vs. product-scoped coupons
   - Active/inactive toggle & Admin CRUD
6. **`ValidateCoupon` Bug (`backend/Products/Queries/ValidateCoupon.cs:57`):** Computes `Max(CouponDiscountPercent)` across *all* products sharing a code (even products not in the submitted cart) instead of computing the actual cart discount amount; lacks rate limiting and bypasses CQRS.
7. **Basket UX & Performance Gaps:**
   - No coupon preview inside `BasketDrawer` / `BagDrawerModal` (only visible at `/checkout`).
   - Web `BasketDrawer.tsx:29-34` swallows `upsertMutation` errors (e.g., `"Insufficient stock"` is never shown to the user!) and hardcodes `"DHL $15 / Express $121"` copy (`line 200`).
   - `CreateBasket.cs` runs N+1 SQL queries per item instead of a single batched query, and Redis keys lack a namespace prefix (`basket:{userId}`).

## 4. User Stories & Acceptance Criteria
### US-1: Accurate Bag Quantity Increment / Decrement
- **As a** Mobile or Web Shopper, **I want** `+`, `−`, and Quick-Add to adjust quantities accurately without wiping items, **so that** my shopping bag behaves predictably.
- `AC-1.1`: Tapping `+` on a Mobile bag item with quantity `2` sends `quantity: 3`; tapping `−` sends `quantity: 1`; tapping `−` at `1` removes the item.
- `AC-1.2`: Clicking Quick-Add on a product already in the bag with quantity `N` updates it to `N + 1` (capped at available stock).

### US-2: Guest Cart with Seamless Login Merge
- **As a** Guest Shopper, **I want** to add luxury items to my bag before signing in and have them merged into my account when I log in, **so that** I don't lose my selections.
- `AC-2.1`: Guests can add/edit/remove items in local/guest-session storage without forced login redirects.
- `AC-2.2`: Immediately after login or registration, `POST /api/v1/basket/merge` merges guest items into the authenticated Redis basket, capping quantities at live stock and notifying the user of any stock adjustment.

### US-3: Real Promotional Coupon Engine
- **As a** Store Admin & Shopper, **I want** time-bound, usage-capped, cart-wide or scoped coupons (percentage, fixed amount, free shipping), **so that** promotions are financially controlled.
- `AC-3.1`: Expired, disabled, exhausted, or under-minimum-spend coupons return a clear rejection reason from `POST /api/v1/coupons/validate`.
- `AC-3.2`: Shoppers can preview valid coupon discounts inside the Bag Drawer before navigating to Checkout.

## 5. Functional Requirements
- `FR-01`: Fix `mobile/src/components/BagDrawerModal.tsx` to pass `item.quantity + delta` (absolute target quantity), and add `mode: "set" | "increment"` (or compute target quantity) for Quick-Add on Web & Mobile.
- `FR-02`: Namespace Redis keys as `basket:{userId}`, invalidate `PaymentIntentId`/`ClientSecret` whenever basket items mutate, batch DB lookups in `CreateBasket`, and validate requested `Color`/`Size` + aggregate stock.
- `FR-03`: Add `POST /api/v1/basket/merge` for merging guest items after login.
- `FR-04`: Create standalone `Coupon` & `CouponRedemption` entities with Admin CRUD (`/api/v1/admin/coupons`) and server-side `CouponDiscountCalculator` shared by `ValidateCoupon`, `CreatePaymentIntent`, and `CreateOrder`.
- `FR-05`: Surface stock/upsert errors as visible inline banners/toasts in Web `BasketDrawer` and Mobile `BagDrawerModal`, and replace hardcoded shipping strings with live delivery method minimum price.

## 6. Non-Functional Requirements
- `NFR-01` (Security): Rate-limit `POST /api/v1/coupons/validate` to prevent coupon enumeration; enforce `MaxPerUser` atomically at order commit.
- `NFR-02` (Reliability): Basket operations degrade gracefully with clear `503` message if Redis is transiently unreachable.

## 7. Edge Cases & Failure Modes
- Guest cart contains an item that went out of stock before login → merge skips/clamps item and returns `adjustments[]` notice.
- Two checkouts race on the last remaining redemption of a coupon (`MaxRedemptions = 1`) → `Coupon.Version` `rowversion` rejects the second checkout cleanly.
