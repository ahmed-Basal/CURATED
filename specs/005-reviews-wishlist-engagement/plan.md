# Technical Plan: 005-reviews-wishlist-engagement

- **Spec Reference:** [`./spec.md`](./spec.md)
- **Constitution Check:** Enforces Principle II (rate-limited newsletter/comments, RBAC admin moderation), Principle IV (pagination, unique constraints, safe delete), Principle V (Web Favorites Quick-Add & Mobile Comment Edit parity).

---

## 1. Architecture & Design Decisions
1. **Clean 2-Level Comment Model:** Enforce `parent.ParentCommentId == null` in `AddComment.Handler`. This guarantees `DeleteComment` removing 1st-level replies + parent can never hit a `Restrict` FK 500 error.
2. **Verified Purchase Check:** At review creation, query `db.Orders.AnyAsync(o => o.UserId == userId && (o.Status == OrderStatus.PaymentReceived || o.Status == OrderStatus.Shipped || o.Status == OrderStatus.Delivered) && o.Items.Any(i => i.ProductId == productId))` and snapshot `IsVerifiedPurchase = true` on the `Comment`.
3. **Rating Aggregation:** Denormalize `AverageRating` (`decimal(3,2)`) and `ReviewCount` (`int`) on `Product` (updated inside `AddComment`/`EditComment`/`DeleteComment`) so `GET /products` can sort by `rating` without expensive subqueries.

## 2. Data Model & Migrations
- **`Comments`:**
  - Add `Rating` (`int?`, check constraint `Rating BETWEEN 1 AND 5`), `IsVerifiedPurchase` (`bit`, default `false`), `UpdatedAt` (`datetime2?`).
  - Filtered unique index `IX_Comments_UserId_ProductId_TopLevel` on `(UserId, ProductId) WHERE ParentCommentId IS NULL`.
- **`Products`:** Add `AverageRating` (`decimal(3,2)`, default `0`) and `ReviewCount` (`int`, default `0`).
- **`NewsletterSubscribers` (New Table):**
  - `Id`, `Email` (`nvarchar(256)`, unique), `UnsubscribeToken` (`nvarchar(64)`, unique), `SubscribedAt` (`datetime2`), `UnsubscribedAt` (`datetime2?`).

## 3. API Contracts
| Method & Route | Auth Policy | Request DTO | Response DTO | Notes |
| :--- | :--- | :--- | :--- | :--- |
| `GET /api/v1/products/{id:int}/comments` | Anonymous | Query: `PageNumber=1, PageSize=10, Sort=newest\|highest\|lowest` | `PagedResponse<CommentDto>` + `RatingSummary` | Includes `Rating`, `IsVerifiedPurchase`, `UpdatedAt` |
| `POST /api/v1/comments` | `RequireAuthorization()` | `Request(Content, ProductId, Rating?, ParentCommentId?)` | `201`: `CommentDto` | Rejects depth > 1; updates Product rating stats |
| `PUT /api/v1/comments/{id:int}` | Owner only | `Request(Content, Rating?)` | `200`: `CommentDto` | Sets `UpdatedAt`; recalculates Product rating stats |
| `DELETE /api/v1/comments/{id:int}` | Owner OR `Admin` | Route `id` | `200`: `ApiResponse` | Recalculates Product rating stats |
| `GET /api/v1/favorites` | `RequireAuthorization()` | Query: `PageNumber=1, PageSize=12` | `PagedResponse<FavoriteDto>` | Paginated |
| `POST /api/v1/emails/subscribe` | Anonymous; rate-limited | `Command(Email)` | `202`: `Response` | Persists to `NewsletterSubscribers` |
| `POST /api/v1/emails/unsubscribe` | Anonymous | `Command(Token)` | `200`: `ApiResponse` | Sets `UnsubscribedAt` |

## 4. Client Architecture (Web & Mobile)
- **Web:**
  - Update `ProductCard.tsx` & `ProductDetailPage.tsx` to display star rating summary (`4.8 ★ (24)`).
  - Update `ProductComments.tsx` with 1–5 interactive star selector, Verified Purchase pill, `"Edited"` label, Admin Delete button, and pagination.
  - Add `"Add to Bag"` button (using `increment: true`) to `FavoritesPage.tsx`.
- **Mobile:**
  - Add interactive 1–5 star rating picker, Verified Purchase badge, and inline **Comment Edit UI** (wiring existing `useEditCommentMutation`) to `mobile/app/products/[id].tsx`.
  - Add pagination / load-more to comments and `mobile/app/favorites.tsx`.

## 5. Verification & Testing Strategy
- Backend xUnit tests: depth > 1 rejected (`400`), Admin deletes another user's comment (`200`), non-admin cannot delete another user's comment (`403`), `IsVerifiedPurchase` true/false detection, `AverageRating` recalculation, `NewsletterSubscribers` dedupe & unsubscribe.
- Web & Mobile tests for star rating submission, edit comment, and Favorites Quick-Add.
