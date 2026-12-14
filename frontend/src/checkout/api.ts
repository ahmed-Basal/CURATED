import { apiFetch } from "@/shared/apiClient";

export interface PaymentIntentResponse {
  basketId: string;
  paymentIntentId: string;
  clientSecret: string;
  amountInCents: number;
  discountTotal?: number;
}

export const checkoutApi = {
  createPaymentIntent: (payload: {
    deliveryMethodId?: number | null;
    couponCode?: string | null;
  }) =>
    apiFetch<PaymentIntentResponse>("/api/v1/checkout/payment-intent", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};
