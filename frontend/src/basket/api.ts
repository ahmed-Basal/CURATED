import { apiFetch } from "@/shared/apiClient";

export interface BasketItem {
  productId: number;
  name: string;
  price: number;
  pictureUrl: string;
  color?: string | null;
  size?: string | null;
  quantity: number;
}

export interface CustomerBasket {
  id: string;
  paymentIntentId?: string | null;
  clientSecret?: string | null;
  items: BasketItem[];
}

export interface UpsertBasketItemRequest {
  productId?: number;
  productName?: string;
  color?: string | null;
  size?: string | null;
  quantity: number;
  increment?: boolean;
}

export const basketApi = {
  get: () => apiFetch<CustomerBasket>("/api/v1/basket"),
  upsertItem: (payload: UpsertBasketItemRequest) =>
    apiFetch<CustomerBasket>("/api/v1/basket/items", {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  clear: () =>
    apiFetch<void>("/api/v1/basket", {
      method: "DELETE",
    }),
};
