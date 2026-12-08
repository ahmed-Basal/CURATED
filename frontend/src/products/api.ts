import { apiFetch } from "@/shared/apiClient";

export interface ProductItem {
  id: number;
  name: string;
  description: string;
  brand: string;
  material: string;
  newPrice: number;
  oldPrice: number;
  stockQuantity: number;
  colors: string[];
  sizes: string[];
  couponCode?: string | null;
  couponDiscountPercent: number;
  categoryId: number;
  categoryName: string;
  photos: string[];
}

export interface PagedProducts {
  pageNumber: number;
  pageSize: number;
  totalCount: number;
  data: ProductItem[];
}

export interface ProductQueryParams {
  search?: string;
  categoryId?: number;
  brand?: string;
  inStockOnly?: boolean;
  sort?: string;
  pageNumber?: number;
  pageSize?: number;
}

export interface CouponValidationResponse {
  valid: boolean;
  code: string;
  discountPercent: number;
  applicableProductIds: number[];
  message: string;
}

export const productsApi = {
  list: (params: ProductQueryParams = {}) => {
    const qs = new URLSearchParams();
    if (params.search) qs.set("search", params.search);
    if (params.categoryId) qs.set("categoryId", String(params.categoryId));
    if (params.brand) qs.set("brand", params.brand);
    if (params.inStockOnly) qs.set("inStockOnly", "true");
    if (params.sort) qs.set("sort", params.sort);
    qs.set("pageNumber", String(params.pageNumber ?? 1));
    qs.set("pageSize", String(params.pageSize ?? 8));
    return apiFetch<PagedProducts>(`/api/v1/products?${qs.toString()}`);
  },
  getById: (id: number) => apiFetch<ProductItem>(`/api/v1/products/${id}`),
  create: (formData: FormData) =>
    apiFetch<{ id: number; name: string }>("/api/v1/products", {
      method: "POST",
      body: formData,
    }),
  update: (id: number, formData: FormData) =>
    apiFetch<{ statusCode: number; message: string }>(`/api/v1/products/${id}`, {
      method: "PUT",
      body: formData,
    }),
  remove: (id: number) =>
    apiFetch<{ statusCode: number; message: string }>(`/api/v1/products/${id}`, {
      method: "DELETE",
    }),
};

export const couponsApi = {
  validate: (code: string, productIds?: number[]) =>
    apiFetch<CouponValidationResponse>("/api/v1/coupons/validate", {
      method: "POST",
      body: JSON.stringify({ code, productIds }),
    }),
};
