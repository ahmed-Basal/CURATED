import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BasketDrawer } from "@/basket/components/BasketDrawer";
import { ProductCard } from "@/products/components/ProductCard";
import { ApiError } from "@/shared/apiClient";
import { useUiStore } from "@/shared/store";
import { accountApi } from "@/account/api";
import { basketApi } from "@/basket/api";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => "/",
}));

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

function renderWithQuery(ui: React.ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

describe("BasketDrawer & ProductCard Quick-Add", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    useUiStore.setState({ basketOpen: false });
  });

  it("surfaces stock errors as role=alert, sends absolute +/- quantities, and closes on Escape", async () => {
    useUiStore.setState({ basketOpen: true });

    vi.spyOn(accountApi, "me").mockResolvedValue({
      id: "user-1",
      email: "shopper@curated.test",
      userName: "shopper",
      displayName: "Shopper",
      roles: ["Customer"],
    });

    vi.spyOn(basketApi, "get").mockResolvedValue({
      id: "user-1",
      items: [
        {
          productId: 7,
          name: "Cashmere Trench",
          price: 450,
          pictureUrl: "/images/products/wool-trench-coat.jpg",
          color: "#1A1C1E",
          size: "M",
          quantity: 2,
        },
      ],
    });

    const upsertSpy = vi
      .spyOn(basketApi, "upsertItem")
      .mockRejectedValueOnce(new ApiError(400, "Insufficient stock for 'Cashmere Trench'. Available: 2."));

    renderWithQuery(<BasketDrawer />);

    expect(await screen.findByText("Cashmere Trench")).toBeInTheDocument();
    expect(screen.getByRole("dialog", { name: "Shopping Bag" })).toHaveAttribute("aria-modal", "true");

    // Clicking '+' sends absolute quantity 3 (2 + 1) and renders stock error banner on 400
    fireEvent.click(screen.getByRole("button", { name: "Increase quantity" }));

    await waitFor(() => {
      expect(upsertSpy).toHaveBeenCalledTimes(1);
      expect(upsertSpy.mock.calls[0][0]).toEqual({
        productId: 7,
        color: "#1A1C1E",
        size: "M",
        quantity: 3,
      });
    });

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Insufficient stock for 'Cashmere Trench'. Available: 2."
    );

    // Pressing Escape closes the drawer
    fireEvent.keyDown(window, { key: "Escape" });
    expect(useUiStore.getState().basketOpen).toBe(false);
  });

  it("sends increment:true from ProductCard Quick-Add so existing bag quantity is incremented", async () => {
    const upsertSpy = vi.spyOn(basketApi, "upsertItem").mockResolvedValue({
      id: "user-1",
      items: [
        {
          productId: 12,
          name: "Merino Polo",
          price: 160,
          pictureUrl: "/images/products/striped-knit-polo.jpg",
          color: "#1A1C1E",
          size: "L",
          quantity: 2,
        },
      ],
    });

    renderWithQuery(
      <ProductCard
        isAuthenticated={true}
        isFavorited={false}
        product={{
          id: 12,
          name: "Merino Polo",
          description: "Knit polo",
          brand: "Curated",
          material: "Merino",
          newPrice: 160,
          oldPrice: 200,
          stockQuantity: 10,
          colors: ["#1A1C1E"],
          sizes: ["L"],
          couponCode: null,
          couponDiscountPercent: 0,
          categoryId: 1,
          categoryName: "Knitwear",
          photos: ["/images/products/striped-knit-polo.jpg"],
        }}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: /^add$/i }));

    await waitFor(() => {
      expect(upsertSpy).toHaveBeenCalledTimes(1);
      expect(upsertSpy.mock.calls[0][0]).toEqual({
        productId: 12,
        color: "#1A1C1E",
        size: "L",
        quantity: 1,
        increment: true,
      });
    });
  });
});
