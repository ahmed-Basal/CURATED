import { apiFetch } from "@/shared/apiClient";

export interface DeliveryMethod {
  id: number;
  name: string;
  description: string;
  price: number;
  deliveryTime: string;
}

export interface OrderItemDto {
  productId: number;
  productName: string;
  pictureUrl: string;
  color?: string | null;
  size?: string | null;
  price: number;
  quantity: number;
}

export interface OrderSummary {
  id: number;
  orderDate: string;
  status: string;
  deliveryMethod: string;
  subtotal: number;
  shippingPrice: number;
  total: number;
  items: OrderItemDto[];
}

export interface ShippingAddressDto {
  firstName: string;
  lastName: string;
  street: string;
  city: string;
  state: string;
  zipCode: string;
}

export interface OrderDetail extends OrderSummary {
  buyerEmail: string;
  shippingAddress: ShippingAddressDto;
}

export interface CreateOrderResponse {
  id: number;
  buyerEmail: string;
  status: string;
  subtotal: number;
  shippingPrice: number;
  total: number;
  orderDate: string;
  emailTrackingId?: string | null;
}

export const ordersApi = {
  deliveryMethods: () => apiFetch<DeliveryMethod[]>("/api/v1/orders/delivery-methods"),
  myOrders: () => apiFetch<OrderSummary[]>("/api/v1/orders"),
  getById: (id: number) => apiFetch<OrderDetail>(`/api/v1/orders/${id}`),
  create: (payload: {
    basketId?: string | null;
    deliveryMethodId: number;
    shippingAddress: ShippingAddressDto;
    couponCode?: string | null;
  }) =>
    apiFetch<CreateOrderResponse>("/api/v1/orders", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};
