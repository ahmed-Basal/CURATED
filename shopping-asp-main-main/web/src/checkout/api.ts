import { apiFetch } from "@/shared/apiClient";

export interface PaymentIntentResponse {
  basketId: string;
  paymentIntentId: string;
  clientSecret: string;
  amountInCents: number;
}

export const checkoutApi = {
  createPaymentIntent: (payload: { basketId?: string | null; deliveryMethodId?: number | null }) =>
    apiFetch<PaymentIntentResponse>("/api/v1/checkout/payment-intent", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};
