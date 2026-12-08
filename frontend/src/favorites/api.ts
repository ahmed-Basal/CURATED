import { apiFetch } from "@/shared/apiClient";

export interface FavoriteItem {
  productId: number;
  name: string;
  brand: string;
  newPrice: number;
  oldPrice: number;
  stockQuantity: number;
  categoryName: string;
  pictureUrl: string;
  favoritedAt: string;
}

export const favoritesApi = {
  list: () => apiFetch<FavoriteItem[]>("/api/v1/favorites"),
  toggle: (productId: number) =>
    apiFetch<{ productId: number; isFavorited: boolean }>(`/api/v1/favorites/${productId}/toggle`, {
      method: "POST",
    }),
};
