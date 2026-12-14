# Feature Specification: 002-catalog-products-categories

- **Feature ID:** `002`
- **Status:** `Partial / Needs Hardening`
- **Priority:** `P0 (Security/Data Loss)` / `P1 (Variants & Media)`
- **Platforms:** `Backend (.NET 10)` · `Web (Next.js 15)` · `Mobile (Expo RN)`

---

## 1. Overview & Business Value
Powers the CURATED luxury product catalog, categories, product photography, variant presentation, storefront search/filtering/sorting/pagination, and output caching.

## 2. Current State (As-Built Audit)
- **Backend (`backend/Products/`, `backend/Categories/`, `backend/Shared/ImageStorage.cs`):**
  - Entities: `Category`, `Product` (with `rowversion` `Version`, JSON `Colors`/`Sizes`, `CouponCode`/`CouponDiscountPercent`), `Photo`.
  - Endpoints: `GET /products` (search, categoryId, brand, inStockOnly, sort, pageNumber, pageSize ≤50), `GET /products/{id}`, `POST /products`, `PUT /products/{id}`, `DELETE /products/{id}`, `GET /categories`, `GET /categories/{id}`, `POST /categories`, `PUT /categories/{id}`, `DELETE /categories/{id}`.
  - Caching: `OutputCache("catalog")` (30s) evicted on product/category mutations.
  - Seeding: `CatalogSeeder.cs` seeds 4 luxury categories & 8 fashion products.
- **Web (`frontend/src/products/`, `frontend/src/categories/`):**
  - SSR-prefetched `StorefrontPage` and `ProductDetailPage`, `EditorialHero`, `ProductCard`, `variants.ts` (preset swatch/size matrix).
- **Mobile (`mobile/app/index.tsx`, `mobile/app/products/[id].tsx`):**
  - Storefront with category pills, `inStockOnly` toggle, sort, pagination; Product Detail with gallery, color/size selectors, and reviews.

## 3. Identified Gaps, Bugs & Missing Capabilities
### Security & Data-Loss Risks (`P0`)
1. **Unrestricted File Upload (`Shared/ImageStorage.cs:10-26`, `CreateProduct.cs`, `UpdateProduct.cs`):** Zero validation on extension, MIME type, magic bytes, or file size. User-supplied file extensions (`.svg`, `.html`, `.js`) are preserved inside `wwwroot/images/products/` and served directly by `UseStaticFiles()`. `DeleteImage` lacks web-root path-traversal check.
2. **Destructive Category Cascade Delete (`Product.cs:49-52`, `DeleteCategory.cs:19`):** Deleting a category silently cascade-deletes all products, comments, favorites, and photo DB rows—while leaving disk image files orphaned.
3. **Pre-Commit Disk Deletion (`UpdateProduct.cs:107-123`, `DeleteProduct.cs:23-27`):** Deletes image files from disk *before* `SaveChangesAsync()` commits; any DB failure corrupts media references.
4. **Ephemeral Image Storage on Cloud (`Shared/ImageStorage.cs`):** Local `wwwroot/images/products/` is wiped on Azure App Service redeploys or multi-instance scale-out. Also, leftover junk test folders exist in `backend/wwwroot/images/` (`Asdaslndsa.k/`, `asdsad/`, `sadasd/`, `asus/`, etc.).

### Missing E-Commerce Features (`P1`–`P2`)
5. **No True Product Variants / SKU Inventory:** `Colors` and `Sizes` are flat JSON arrays sharing a single `Product.StockQuantity`. No per-variant SKU, per-variant stock, per-variant price modifier, or color-linked photos.
6. **No Multi-Photo Editing API:** `UpdateProduct` accepts only a single `IFormFile? Photo` and wipes *all* existing photos when uploaded. Missing `POST /products/{id}/photos`, `DELETE /products/{id}/photos/{photoId}`, and photo ordering (`SortOrder` / `IsPrimary`).
7. **Missing Product Lifecycle & Metadata Fields:** No `Slug`, `Sku`, `IsActive` (draft/published), `IsDeleted` (soft delete preserving historical references), `CreatedAt`, or `UpdatedAt`.
8. **Discovery & Filter Gaps (`GetProducts.cs`, `StorefrontPage.tsx`, `mobile/app/index.tsx`):**
   - Backend lacks `minPrice`, `maxPrice`, `color`, `size`, `onSale`, `newest` / `topRated` sort; search ignores `Material` and `Category.Name`; `EF.Functions.Like` doesn't escape `%`/`_`/`[`.
   - Web exposes neither `brand` nor `inStockOnly` (despite API support), lacks search debouncing, lacks URL query-param sync (`?category=&sort=&q=`), and `AppHeader.tsx:26` search input stays out of sync when clicking `"Reset filters"`.
   - Mobile lacks `brand` filter and search debouncing.
9. **Missing DB Constraints & Indexes:** No unique index on `Categories.Name`; no indexes on `Products.Brand`, `Products.NewPrice`, `Products.CouponCode`, `Products.Name`; `UpdateProduct` validator omits `Name` max length.
10. **SEO & Image Optimization (`frontend/`):** Static root metadata only; no per-product `generateMetadata`, OpenGraph/Twitter tags, or JSON-LD `Product` schema; raw `<img>` with `unoptimized: true`.

## 4. User Stories & Acceptance Criteria
### US-1: Safe Media Upload & Multi-Photo Management
- **As an** Admin, **I want** to upload, reorder, and delete individual product photos safely to persistent cloud storage, **so that** product galleries survive redeploys and block malicious uploads.
- `AC-1.1`: Only `.jpg`, `.jpeg`, `.png`, `.webp` up to 5 MB with verified magic bytes are accepted; invalid files return `400`.
- `AC-1.2`: `POST /api/v1/products/{id}/photos` appends photos without wiping existing ones; `DELETE /api/v1/products/{id}/photos/{photoId}` removes one photo *after* DB commit.

### US-2: Per-Variant SKU & Stock Inventory
- **As a** Shopper, **I want** to see exact stock availability and price for my chosen color + size combination, **so that** I never order an out-of-stock size.
- `AC-2.1`: Selecting a color and size updates available stock and price from `ProductVariant` records (with automatic `rowversion` concurrency on the variant).

### US-3: Safe Category Deletion
- **As an** Admin, **I want** deleting a category that still contains products to be blocked with a clear count message, **so that** I never accidentally wipe part of the catalog.
- `AC-3.1`: `DELETE /api/v1/categories/{id}` returns `409 Conflict` if any products reference that category (`DeleteBehavior.Restrict`).

### US-4: Full Faceted Discovery & URL Sync
- **As a** Shopper, **I want** to filter by category, brand, price range, color, size, and in-stock status with debounced search and shareable URLs, **so that** I can quickly find pieces and share links.
- `AC-4.1`: Web storefront syncs filter state with URL search params and resets header search input on `"Reset filters"`.

## 5. Functional Requirements
- `FR-01`: Abstract `IImageStorage` with `LocalImageStorage` (Dev/Docker, with strict allowlist + magic-byte validation + root path guard) and `AzureBlobImageStorage` (Production/Azure).
- `FR-02`: Switch `Category -> Product` FK to `DeleteBehavior.Restrict` and add unique index on `Category.Name`.
- `FR-03`: Introduce `ProductVariant` entity (`Id`, `ProductId`, `Sku`, `Color`, `Size`, `PriceOverride?`, `StockQuantity`, `Version` `rowversion`) while keeping `Product.StockQuantity` aggregated/synced for backward compatibility.
- `FR-04`: Add `POST/DELETE /api/v1/products/{id}/photos` and `PUT /api/v1/products/{id}/photos/reorder`.
- `FR-05`: Extend `GET /api/v1/products` with `minPrice`, `maxPrice`, `color`, `size`, `onSale`, `sort=newest|rating`, `GET /api/v1/products/facets` (available brands/colors/sizes/price bounds), and escaped `LIKE` queries.
- `FR-06`: Add `IsActive`, `IsDeleted`, `Slug`, `CreatedAt`, `UpdatedAt` to `Product` with global query filter `!p.IsDeleted`.

## 6. Non-Functional Requirements
- `NFR-01` (Security): Zero arbitrary file execution/XSS via uploaded images; delete files only post-commit.
- `NFR-02` (Performance): Add SQL indexes on `Product(CategoryId, IsActive, NewPrice)`, `Product(Brand)`, `Product(Slug)` unique, `ProductVariant(ProductId, Color, Size)` unique.
- `NFR-03` (SEO): Dynamic `generateMetadata` + OpenGraph + JSON-LD `Product` schema on `/products/[id]`.

## 7. Edge Cases & Failure Modes
- Attempting to upload a renamed `.exe` or `.svg` as `.jpg` fails magic-byte verification with `400`.
- Soft-deleting a product hides it from storefront queries while preserving existing `OrderItems` snapshots.
- Concurrent checkout on two variants of the same product only contends if they share the exact same `ProductVariant` row.
