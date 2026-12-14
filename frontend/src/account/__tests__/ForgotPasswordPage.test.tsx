import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { accountApi } from "@/account/api";
import { ForgotPasswordPage } from "@/account/pages/ForgotPasswordPage";

const pushMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock }),
  usePathname: () => "/auth/forgot-password",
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

describe("Account Auth P0 Security Regressions", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    pushMock.mockReset();
  });

  it("ForgotPasswordPage redirects with email only and never leaks a reset code in the URL", async () => {
    vi.spyOn(accountApi, "forgotPassword").mockResolvedValue({
      message: "If an account exists for that email, a password reset code has been queued.",
      emailTrackingId: "trk-123",
    });

    const client = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });

    render(
      <QueryClientProvider client={client}>
        <ForgotPasswordPage />
      </QueryClientProvider>
    );

    const input = document.querySelector('input[type="email"]') as HTMLInputElement;
    fireEvent.change(input, { target: { value: "client@curated.test" } });
    fireEvent.click(screen.getByRole("button", { name: /send reset code/i }));

    await waitFor(() => {
      expect(pushMock).toHaveBeenCalledWith("/auth/reset-password?email=client%40curated.test");
    });

    const targetUrl = pushMock.mock.calls[0][0] as string;
    expect(targetUrl).not.toContain("code=");
  });

  it("accountApi.activateEmail uses POST with JSON body instead of mutating GET", async () => {
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ statusCode: 200, message: "Account activated successfully." }), {
        status: 200,
      })
    );
    vi.stubGlobal("fetch", fetchMock);

    await accountApi.activateEmail("new@curated.test", "654321");

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/v1/auth/activate-email",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ email: "new@curated.test", code: "654321" }),
      })
    );
  });
});
