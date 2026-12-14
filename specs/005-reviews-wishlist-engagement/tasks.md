# Implementation Tasks: 005-reviews-wishlist-engagement

- **Spec Reference:** [`./spec.md`](./spec.md)
- **Plan Reference:** [`./plan.md`](./plan.md)

---

## Phase 1 — Critical Bug & Moderation Fixes (`P0`/`P1`)
- [ ] **T001** `[P0]` `[BE]` Enforce max reply depth = 1 in `AddComment.cs` (preventing invisible grandchildren and 500 FK errors on delete) (`backend/Comments/Commands/AddComment.cs`).
- [ ] **T002** `[P1]` `[BE]` Allow `Roles.Admin` to delete any comment in `DeleteComment.cs` (`backend/Comments/Commands/DeleteComment.cs`).

## Phase 2 — Star Ratings, Verified Purchase & Newsletter Persistence (`P1`)
- [ ] **T003** `[P1]` `[BE]` Add `Rating`, `IsVerifiedPurchase`, `UpdatedAt` to `Comment`, `AverageRating`/`ReviewCount` to `Product`, and `NewsletterSubscriber` entity via EF migration (`backend/Comments/`, `backend/Products/`, `backend/Emails/`).
- [ ] **T004** `[P1]` `[BE]` Update `AddComment`, `EditComment`, `DeleteComment`, and `GetProductComments` (with pagination & sort) to compute verified purchase badges and maintain product rating stats (`backend/Comments/`).
- [ ] **T005** `[P1]` `[BE]` Persist subscribers in `SubscribeNewsletter.cs` with rate limiting + dedupe, add `POST /api/v1/emails/unsubscribe`, and paginate `GET /api/v1/favorites` (`backend/Emails/`, `backend/Favorites/`).

## Phase 3 — Web & Mobile Parity (`P2`)
- [ ] **T006** `[P2]` `[WEB]` Add star ratings, Verified Purchase badge, Admin Delete button, and comment pagination in `ProductComments.tsx` + rating stars on `ProductCard.tsx` + `"Add to Bag"` on `FavoritesPage.tsx`.
- [ ] **T007** `[P2]` `[MOB]` Wire `useEditCommentMutation` inline edit UI, star rating selector, and Verified Purchase badge in `mobile/app/products/[id].tsx`.

## Phase 4 — Automated Tests (`P1`)
- [ ] **T008** `[P1]` `[TEST]` Add backend xUnit tests for comment depth guard, admin moderation, star rating aggregation, verified purchase detection, favorites pagination, and newsletter persistence (`backend.Tests/Comments/`, `backend.Tests/Favorites/`).
