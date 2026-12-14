# Technical Plan: 002-catalog-products-categories

- **Spec Reference:** [`./spec.md`](./spec.md)
- **Constitution Check:** Enforces Principle II (validated file uploads & cloud storage), Principle III (variant `rowversion` inventory), Principle IV (`Restrict` FK, post-commit deletion, indexes, escaped LIKE), Principle V (Web/Mobile filter & variant parity).

---

## 1. Architecture & Design Decisions
1. **Pluggable Storage (`IImageStorage`):** Register `AzureBlobImageStorage` when `Storage:AzureBlobConnectionString` is configured; otherwise use hardened `LocalImageStorage` validating magic bytes (JPEG `FF D8 FF`, PNG `89 50 4E 47`, WebP `RIFF..WEBP`), max size `5 * 1024 * 1024`, and generating `Guid.NewGuid() + safeExt`.
2. **Post-Commit File Cleanup:** Collect paths to delete during `UpdateProduct`/`DeleteProduct`/`DeleteProductPhoto` and invoke `imageStorage.DeleteImage` (or enqueue a Hangfire cleanup job) strictly *after* `await db.SaveChangesAsync(ct)` succeeds.
3. **Variant-Aware Catalog:** Add `ProductVariants` child table with its own `rowversion` `Version` token. Existing products auto-migrate a default variant per `(Color, Size)` combination (or single default SKU) so existing clients continue working seamlessly while new Web/Mobile selectors read real per-variant stock.

## 2. Data Model & Migrations
- **`Categories`:** Add unique index `IX_Categories_Name`.
- **`Products`:**
  - Change FK `CategoryId` to `DeleteBehavior.Restrict`.
  - Add `Slug` (`nvarchar(220)`, unique), `IsActive` (`bit`, default `true`), `IsDeleted` (`bit`, default `false`), `CreatedAt`, `UpdatedAt`.
  - Add indexes: `IX_Products_Brand`, `IX_Products_NewPrice`, `IX_Products_CouponCode`, `IX_Products_IsActive_IsDeleted`.
- **`ProductVariants` (New Table):**
  - `Id`, `ProductId` (FK Cascade), `Sku` (`nvarchar(64)`, unique), `Color` (`nvarchar(50)`), `Size` (`nvarchar(50)`), `PriceOverride` (`decimal(18,2)?`), `StockQuantity` (`int`), `PhotoId` (`int?`), `Version` (`rowversion`).
  - Unique index `(ProductId, Color, Size)`.
- **`Photos`:** Add `SortOrder` (`int`, default `0`) and `AltText` (`nvarchar(200)?`).

## 3. API Contracts
| Method & Route | Auth Policy | Request DTO | Response DTO | Notes |
| :--- | :--- | :--- | :--- | :--- |
| `GET /api/v1/products` | Anonymous (`catalog` cache) | Query: `Search, CategoryId, Brand, MinPrice, MaxPrice, Color, Size, InStockOnly, OnSale, Sort, PageNumber, PageSize` | `PagedResponse<ProductItem>` | Escaped `LIKE`; includes `AverageRating`, `ReviewCount`, `TotalStock` |
| `GET /api/v1/products/facets` | Anonymous (`catalog` cache) | Query: `CategoryId?` | `{ Brands[], Colors[], Sizes[], MinPrice, MaxPrice }` | Powers dynamic filter UI |
| `POST /api/v1/products/{id:int}/photos` | `AdminOnly` | `[FromForm] IFormFileCollection Photos` | `201`: `PhotoDto[]` | Appends photos; validated |
| `DELETE /api/v1/products/{id:int}/photos/{photoId:int}` | `AdminOnly` | Route `id`, `photoId` | `204` | Deletes blob post-commit; evicts cache |
| `PUT /api/v1/products/{id:int}/variants` | `AdminOnly` | `VariantUpsertRequest[]` | `200`: `VariantDto[]` | Manages per-SKU stock & prices |
| `DELETE /api/v1/categories/{id:int}` | `AdminOnly` | Route `id` | `200` or `409 Conflict` | Blocked if products exist |

## 4. Client Architecture (Web & Mobile)
- **Web (`frontend/src/products/`):**
  - Sync storefront filters (`search`, `categoryId`, `brand`, `minPrice`, `maxPrice`, `inStockOnly`, `sort`, `page`) with `useSearchParams` / `router.replace`, debounce search (300ms), and sync `AppHeader` controlled search value on Reset.
  - Add `"In Stock Only"`, Brand dropdown, and Price Range controls to `StorefrontPage.tsx`.
  - Update `ProductDetailPage.tsx` to read real `variants[]` stock & price per `(color, size)` and add `generateMetadata` + JSON-LD in `frontend/src/app/products/[id]/page.tsx`.
- **Mobile (`mobile/app/`):**
  - Add debounced search, Brand & Price filter sheet to `mobile/app/index.tsx`.
  - Update `mobile/app/products/[id].tsx` to read real `variants[]` stock, show human-readable color names instead of raw hex strings, and fix gallery slide width inside the 430px desktop web frame.

## 5. Security, Concurrency & Observability
- Magic-byte file signature inspector (`FileSignatureValidator.cs`) + 5 MB `RequestSizeLimit` on upload endpoints.
- Clean up committed junk folders under `backend/wwwroot/images/` (keep only `products/` seeded assets) and `.gitignore` runtime uploads.

## 6. Verification & Testing Strategy
- Backend xUnit tests for: magic-byte upload rejection (`.svg`, spoofed `.jpg`, >5MB), `DeleteCategory` returning `409` when products exist, post-commit image cleanup, escaped `%`/`_` search, faceted filters, and variant `rowversion` updates.
- Web & Mobile tests for debounced search, filter reset sync, and variant stock display.
