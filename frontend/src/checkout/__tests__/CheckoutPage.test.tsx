import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { accountApi } from "@/account/api";
import { basketApi } from "@/basket/api";
import { checkoutApi } from "@/checkout/api";
import { CheckoutPage } from "@/checkout/pages/CheckoutPage";
import { ordersApi } from "@/orders/api";
import { couponsApi } from "@/products/api";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => "/checkout",
}));

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock("@/shared/ui/AppHeader", () => ({
  AppHeader: () => <header data-testid="app-header" />,
}));

vi.mock("@/shared/ui/AppFooter", () => ({
  AppFooter: () => <footer data-testid="app-footer" />,
}));

describe("CheckoutPage P0 Regressions", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("shows City/State/ZipCode Zod validation errors and forwards applied couponCode to PaymentIntent", async () => {
    vi.spyOn(accountApi, "me").mockResolvedValue({
      id: "user-1",
      email: "buyer@curated.test",
      userName: "buyer",
      displayName: "Buyer",
      roles: ["Customer"],
      address: null,
    });

    vi.spyOn(basketApi, "get").mockResolvedValue({
      id: "user-1",
      items: [
        {
          productId: 5,
          name: "Wool Trench",
          price: 400,
          pictureUrl: "/images/products/wool-trench-coat.jpg",
          quantity: 1,
        },
      ],
    });

    vi.spyOn(ordersApi, "deliveryMethods").mockResolvedValue([
      { id: 1, name: "Courier", description: "Tracked", price: 15, deliveryTime: "2-3 days" },
    ]);

    vi.spyOn(couponsApi, "validate").mockResolvedValue({
      valid: true,
      code: "TRENCH15",
      discountPercent: 15,
      applicableProductIds: [5],
      message: "15% discount applied!",
    });

    const intentSpy = vi.spyOn(checkoutApi, "createPaymentIntent").mockResolvedValue({
      basketId: "user-1",
      paymentIntentId: "pi_123",
      clientSecret: "pi_123_secret",
      amountInCents: 35500,
      discountTotal: 60,
    });

    const client = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });

    render(
      <QueryClientProvider client={client}>
        <CheckoutPage />
      </QueryClientProvider>
    );

    expect(await screen.findByText("Wool Trench")).toBeInTheDocument();

    // Submit empty shipping form -> City, State, and Zip Code errors MUST now be rendered
    fireEvent.click(screen.getByRole("button", { name: /place order/i }));
    expect(await screen.findByText("City is required")).toBeInTheDocument();
    expect(screen.getByText("State is required")).toBeInTheDocument();
    expect(screen.getByText("Zip code is required")).toBeInTheDocument();

    // Apply coupon then initialize PaymentIntent -> couponCode MUST be sent to backend
    fireEvent.change(screen.getByPlaceholderText(/coupon code/i), { target: { value: "TRENCH15" } });
    fireEvent.click(screen.getByRole("button", { name: /^apply$/i }));
    expect(await screen.findByText("15% discount applied!")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /initialize payment intent/i }));

    await waitFor(() => {
      expect(intentSpy).toHaveBeenCalledWith({
        deliveryMethodId: 1,
        couponCode: "TRENCH15",
      });
    });
  });
});
