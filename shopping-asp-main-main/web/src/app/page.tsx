import { serverApiFetch } from "@/shared/apiClient";
import type { CategoryDto } from "@/categories/api";
import type { PagedProducts } from "@/products/api";
import { StorefrontPage } from "@/products/pages/StorefrontPage";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [categories, products] = await Promise.all([
    serverApiFetch<CategoryDto[]>("/api/v1/categories", []),
    serverApiFetch<PagedProducts>(
      "/api/v1/products?pageNumber=1&pageSize=8&sort=name",
      {
        data: [],
        pageNumber: 1,
        pageSize: 8,
        totalCount: 0,
      }
    ),
  ]);

  return (
    <StorefrontPage
      initialCategories={categories}
      initialProducts={products}
    />
  );
}
