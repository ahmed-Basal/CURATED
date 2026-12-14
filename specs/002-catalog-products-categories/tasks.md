# Implementation Tasks: 002-catalog-products-categories

- **Spec Reference:** [`./spec.md`](./spec.md)
- **Plan Reference:** [`./plan.md`](./plan.md)

---

## Phase 1 — Critical Security & Data-Loss Fixes (`P0`)
- [ ] **T001** `[P0]` `[BE]` Implement strict image validation (allowlisted `.jpg/.jpeg/.png/.webp`, magic-byte check, 5 MB max, GUID filename) and web-root path-traversal guard in `ImageStorage.cs` (`backend/Shared/ImageStorage.cs`).
- [ ] **T002** `[P0]` `[BE]` Change `Category -> Product` FK to `DeleteBehavior.Restrict`, return `409 Conflict` when deleting non-empty categories, and add unique index on `Categories.Name` (`backend/Products/Product.cs`, `backend/Categories/Commands/DeleteCategory.cs`).
- [ ] **T003** `[P0]` `[BE]` Move `imageStorage.DeleteImage` calls to execute *after* `SaveChangesAsync()` commits in `UpdateProduct.cs` and `DeleteProduct.cs`; add missing `Name` max-length rule to `UpdateProduct.Validator` (`backend/Products/Commands/`).
- [ ] **T004** `[P0]` `[BE]` Escape SQL `LIKE` wildcards (`%`, `_`, `[`) in `GetProducts.cs` and remove committed junk folders under `backend/wwwroot/images/` (`backend/Products/Queries/GetProducts.cs`).

## Phase 2 — Core Missing Catalog Features (`P1`)
- [ ] **T005** `[P1]` `[BE]` Add `AzureBlobImageStorage` implementation behind `IImageStorage` with config switch for Production/Azure (`backend/Shared/ImageStorage.cs`, `backend/Program.cs`).
- [ ] **T006** `[P1]` `[BE]` Create `ProductVariant` entity (SKU, Color, Size, PriceOverride, StockQuantity, `rowversion`) + `Product` lifecycle fields (`Slug`, `IsActive`, `IsDeleted`, `CreatedAt`, `UpdatedAt`) + SQL indexes via EF migration (`backend/Products/`).
- [ ] **T007** `[P1]` `[BE]` Implement `POST/DELETE /api/v1/products/{id}/photos` and `PUT /api/v1/products/{id}/variants` so admins can edit galleries without wiping photos and manage per-SKU stock (`backend/Products/Commands/`).
- [ ] **T008** `[P1]` `[BE]` Extend `GET /api/v1/products` with `minPrice`, `maxPrice`, `color`, `size`, `onSale`, `newest`/`rating` sort, and `Material`/`Category.Name` search; add `GET /api/v1/products/facets` (`backend/Products/Queries/`).

## Phase 3 — Web & Mobile Discovery, Variants & SEO (`P2`)
- [ ] **T009** `[P2]` `[WEB]` Add `inStockOnly`, Brand, Price Range, Color/Size filters, 300ms search debounce, URL query-param sync, and fix `AppHeader` search reset desync (`frontend/src/products/pages/StorefrontPage.tsx`, `frontend/src/shared/ui/AppHeader.tsx`).
- [ ] **T010** `[P2]` `[WEB]` Wire `ProductDetailPage.tsx` to `ProductVariant` stock/pricing and add dynamic `generateMetadata`, OpenGraph, and JSON-LD `Product` schema (`frontend/src/app/products/[id]/page.tsx`).
- [ ] **T011** `[P2]` `[MOB]` Add Brand/Price filters, search debounce, real variant stock, human-readable color names, and fix 430px desktop web-frame gallery width (`mobile/app/index.tsx`, `mobile/app/products/[id].tsx`).

## Phase 4 — Automated Tests (`P1`)
- [ ] **T012** `[P1]` `[TEST]` Add backend xUnit tests for image validation, `409` category delete guard, post-commit deletion, facets/filtering, and multi-photo CRUD (`backend.Tests/Products/`, `backend.Tests/Categories/`).
