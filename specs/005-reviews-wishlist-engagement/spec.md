# Feature Specification: 005-reviews-wishlist-engagement

- **Feature ID:** `005`
- **Status:** `Partial / Needs Hardening`
- **Priority:** `P1 (Ratings, Moderation & Newsletter Persistence)`
- **Platforms:** `Backend (.NET 10)` · `Web (Next.js 15)` · `Mobile (Expo RN)`

---

## 1. Overview & Business Value
Drives customer trust and retention through verified product reviews & star ratings, threaded Q&A/comments, personal wishlists (favorites), and newsletter subscriptions.

## 2. Current State (As-Built Audit)
- **Backend (`backend/Comments/`, `backend/Favorites/`, `backend/Emails/Commands/SubscribeNewsletter.cs`):**
  - Entities: `Comment` (self-FK `ParentCommentId` with `DeleteBehavior.Restrict`), `Favorite` (unique on `(UserId, ProductId)`).
  - Endpoints: `GET /products/{id}/comments`, `POST /comments`, `PUT /comments/{id}`, `DELETE /comments/{id}`, `GET /favorites`, `POST /favorites/{id}/toggle`, `POST /emails/subscribe`.
- **Web (`frontend/src/comments/`, `frontend/src/favorites/`, `frontend/src/shared/ui/AppFooter.tsx`):**
  - `ProductComments.tsx` (add, reply, edit, delete), `FavoritesPage.tsx` (view, remove), newsletter form in `AppFooter`.
- **Mobile (`mobile/app/products/[id].tsx`, `mobile/app/favorites.tsx`):**
  - Comments (add, reply, delete — no edit), `favorites.tsx` (view, remove, quick-add to bag).

## 3. Identified Gaps, Bugs & Missing Capabilities
### Bugs & Broken Flows (`P0`/`P1`)
1. **Nested Reply Depth Bug & 500 FK Crash (`AddComment.cs:38-44`, `GetProductComments.cs:30-50`, `DeleteComment.cs:15-29`):** `AddComment` permits replying to a reply (depth `>=2`), `GetProductComments` only projects 1 level (making depth `>=2` invisible), and `DeleteComment` only deletes 1st-level `Replies`—throwing a SQL 500 FK violation (`Restrict`) if grandchildren exist.
2. **Admin Comment Moderation 403 Bug (`DeleteComment.cs:22` vs `mobile/app/products/[id].tsx:450`):** Mobile renders a Delete button for Admins on every comment, but `DeleteComment.cs` strictly checks `comment.UserId == command.UserId` with no `Admin` role override, causing a 403 every time.
3. **Newsletter Never Persisted (`SubscribeNewsletter.cs:24-35`):** Sends a welcome email and discards the email address; no `NewsletterSubscribers` table, no deduplication, no unsubscribe link, and no rate limit.

### Missing Features & Parity Gaps (`P1`–`P2`)
4. **No Star Ratings (1–5) or Average Rating:** `Comment` has no `Rating` column; neither product cards nor PDPs show star ratings, rating distribution histograms, or `"Top Rated"` sorting.
5. **No Verified Purchase Badge:** Reviews don't indicate whether the reviewer actually purchased and paid for the product.
6. **No Pagination or Sorting on Comments & Favorites:** Both `GET /products/{id}/comments` and `GET /favorites` return unbounded result sets.
7. **Missing `UpdatedAt` / `"Edited"` indicator** on edited comments.
8. **Web ↔ Mobile Parity Gaps:**
   - Mobile `app/products/[id].tsx` has no Comment Edit UI (despite `editComment` mutation existing in `curatedApi.ts:454`).
   - Web `FavoritesPage.tsx` lacks the `"Add to Bag"` quick button that Mobile has.
9. **Helpful Votes & Review Media (`P3`):** No `"Helpful"` upvote toggle or customer review photo uploads.

## 4. User Stories & Acceptance Criteria
### US-1: 5-Star Verified Product Reviews
- **As a** Shopper, **I want** to leave a 1–5 star rating with my review and see average ratings and "Verified Purchase" badges on products, **so that** I can judge luxury quality before buying.
- `AC-1.1`: Top-level reviews accept `Rating` (`1..5` required for top-level, null for replies) and compute `IsVerifiedPurchase` server-side from paid `Orders`/`OrderItems`.
- `AC-1.2`: `GET /products` and `GET /products/{id}` include `AverageRating` and `ReviewCount`.

### US-2: Safe Threaded Comments & Admin Moderation
- **As an** Admin, **I want** to moderate/delete any inappropriate comment cleanly without 403 or 500 errors, **so that** product pages remain clean.
- `AC-2.1`: `AddComment` rejects replying to a reply (`parent.ParentCommentId != null` -> `400 Bad Request`), enforcing a clean 2-level thread.
- `AC-2.2`: `DELETE /api/v1/comments/{id}` permits either the comment owner OR users in `Roles.Admin`.

### US-3: Persistent Newsletter Management
- **As a** Store Owner, **I want** newsletter signups stored in SQL Server with deduplication and one-click unsubscribe, **so that** I can actually run campaigns compliantly.
- `AC-3.1`: `POST /api/v1/emails/subscribe` is rate-limited, upserts `NewsletterSubscribers` (unique email + unsubscribe token), and avoids sending duplicate welcome emails on repeat submissions.

## 5. Functional Requirements
- `FR-01`: Add `Rating` (`int?`, `1..5` on top-level reviews), `IsVerifiedPurchase` (`bit`), `UpdatedAt` (`datetime2?`) to `Comment`; restrict 1 top-level review per `(UserId, ProductId)` (while allowing replies).
- `FR-02`: Enforce max thread depth = 1 in `AddComment`; allow `Admin` role in `DeleteComment`.
- `FR-03`: Paginate `GET /products/{id}/comments` (with `sort=newest|highest|lowest`) and `GET /favorites`.
- `FR-04`: Create `NewsletterSubscriber` entity (`Id`, `Email` unique, `SubscribedAt`, `UnsubscribedAt?`, `UnsubscribeToken`) + `POST /api/v1/emails/unsubscribe` + `GET /api/v1/admin/newsletter/subscribers`.
- `FR-05`: Add Comment Edit UI in Mobile and `"Add to Bag"` button in Web `FavoritesPage.tsx`.

## 6. Non-Functional Requirements
- `NFR-01` (Security): Rate-limit `POST /emails/subscribe` and `POST /comments` to prevent spam floods.
- `NFR-02` (Performance): Maintain cached/aggregated `AverageRating` & `ReviewCount` or indexed projection on `Comments(ProductId, ParentCommentId)`.

## 7. Edge Cases & Failure Modes
- Customer tries to submit a second top-level review on the same product → returns `409 Conflict` guiding them to edit their existing review.
- User unsubscribes via tokenized link → sets `UnsubscribedAt` without deleting historical compliance record.
