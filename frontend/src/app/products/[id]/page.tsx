import { serverApiFetch } from "@/shared/apiClient";
import type { ProductItem } from "@/products/api";
import { ProductDetailPage } from "@/products/pages/ProductDetailPage";

export const dynamic = "force-dynamic";

export default async function ProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const productId = Number(id);
  const product = Number.isFinite(productId)
    ? await serverApiFetch<ProductItem | null>(
        `/api/v1/products/${productId}`,
        null
      )
    : null;

  return <ProductDetailPage productId={productId} initialProduct={product} />;
}
