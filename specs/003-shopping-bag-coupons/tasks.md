# Implementation Tasks: 003-shopping-bag-coupons

- **Spec Reference:** [`./spec.md`](./spec.md)
- **Plan Reference:** [`./plan.md`](./plan.md)

---

## Phase 1 — Critical Broken Flow Fixes (`P0`)
- [ ] **T001** `[P0]` `[MOB]` Fix `BagDrawerModal.tsx` quantity controls to send `item.quantity + delta` instead of raw `delta` (`-1`/`+1`), and show stock/error feedback (`mobile/src/components/BagDrawerModal.tsx`).
- [ ] **T002** `[P0]` `[BE]` Add `Increment` flag & FluentValidation to `UpsertBasketItem`, enforce aggregate stock + variant membership validation, batch DB queries in `CreateBasket`, prefix Redis keys `basket:{userId}`, and clear stale `PaymentIntentId` on bag mutation (`backend/Basket/`).
- [ ] **T003** `[P0]` `[WEB/MOB]` Update Quick-Add in Web `ProductCard.tsx`, Mobile `ProductCard.tsx`, and Mobile `favorites.tsx` to pass `increment: true` instead of overwriting quantity to `1`.
- [ ] **T004** `[P0]` `[WEB]` Display `upsertMutation` errors in `BasketDrawer.tsx` and replace hardcoded `"DHL $15 / Express $121"` copy with live delivery methods (`frontend/src/basket/components/BasketDrawer.tsx`).

## Phase 2 — Core Missing Features: Guest Cart & Coupon Engine (`P1`)
- [ ] **T005** `[P1]` `[BE]` Implement `POST /api/v1/basket/merge` endpoint with stock clamping and adjustment reporting (`backend/Basket/Commands/MergeBasket.cs`).
- [ ] **T006** `[P1]` `[BE]` Create `Coupon` and `CouponRedemption` entities + EF migration, `CouponPricingService`, rate-limited CQRS `ValidateCoupon`, and Admin CRUD `/api/v1/admin/coupons` (`backend/Coupons/` or `backend/Products/`).
- [ ] **T007** `[P1]` `[WEB/MOB]` Implement Guest Shopping Bag (persisted locally) and automatic `POST /api/v1/basket/merge` after login/register on both Web and Mobile.

## Phase 3 — Bag UX & Parity (`P2`)
- [ ] **T008** `[P2]` `[WEB/MOB]` Add coupon code preview/apply widget directly inside `BasketDrawer.tsx` and `BagDrawerModal.tsx` and disable `+` button when item hits stock limit.

## Phase 4 — Automated Tests (`P1`)
- [ ] **T009** `[P1]` `[TEST]` Add backend xUnit tests for Basket (`Upsert`, `Increment`, `Merge`, stock caps) and Coupon engine (expiry, min spend, `MaxRedemptions`, `MaxPerUser`, fixed vs percentage) (`backend.Tests/Basket/`, `backend.Tests/Coupons/`).
- [ ] **T010** `[P1]` `[TEST]` Add Mobile unit tests for `BagDrawerModal` quantity adjustment math and Web Playwright E2E for Guest cart → Login merge → Coupon validation.
