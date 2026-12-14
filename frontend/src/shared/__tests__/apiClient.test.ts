import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, apiFetch, formatUsd } from "@/shared/apiClient";
import { useUiStore } from "@/shared/store";

describe("apiClient & UI store", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    useUiStore.setState({
      basketOpen: false,
      sseConnected: false,
      emailEvents: [],
      activeToast: null,
    });
  });

  it("formats USD currency cleanly for integers and decimals", () => {
    expect(formatUsd(250)).toBe("$250");
    expect(formatUsd(19.5)).toBe("$19.50");
    expect(formatUsd(1299.99)).toBe("$1,299.99");
  });

  it("deduplicates concurrent 401 refresh-token calls and retries both requests", async () => {
    let refreshCalls = 0;
    let protectedCalls = 0;

    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/auth/refresh-token")) {
        refreshCalls += 1;
        return new Response(JSON.stringify({ isAuthenticated: true }), { status: 200 });
      }
      protectedCalls += 1;
      if (protectedCalls <= 2) {
        return new Response(JSON.stringify({ message: "Expired" }), { status: 401 });
      }
      return new Response(JSON.stringify({ ok: true, call: protectedCalls }), { status: 200 });
    });

    vi.stubGlobal("fetch", fetchMock);

    const [a, b] = await Promise.all([
      apiFetch<{ ok: boolean }>("/api/v1/orders"),
      apiFetch<{ ok: boolean }>("/api/v1/favorites"),
    ]);

    expect(a.ok).toBe(true);
    expect(b.ok).toBe(true);
    expect(refreshCalls).toBe(1);
    expect(protectedCalls).toBe(4);
  });

  it("extracts FluentValidation errors and ApiResponse messages into ApiError", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            errors: { NewPassword: ["New password must be different from old password."] },
          }),
          { status: 400 }
        )
      )
    );

    await expect(
      apiFetch("/api/v1/auth/change-password", { method: "POST", body: "{}", skipAuthRefresh: true })
    ).rejects.toMatchObject({
      status: 400,
      message: "New password must be different from old password.",
    });

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ message: "Insufficient stock" }), { status: 400 }))
    );

    try {
      await apiFetch("/api/v1/basket/items", { method: "PUT", body: "{}", skipAuthRefresh: true });
      expect.unreachable("Should throw ApiError");
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError);
      expect((err as ApiError).message).toBe("Insufficient stock");
    }
  });

  it("handles 204 NoContent without JSON parse errors", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 204 })));
    const result = await apiFetch<void>("/api/v1/basket", { method: "DELETE", skipAuthRefresh: true });
    expect(result).toBeUndefined();
  });

  it("caps emailEvents at 25 and ignores connected status for activeToast", () => {
    const store = useUiStore.getState();
    store.openBasket();
    expect(useUiStore.getState().basketOpen).toBe(true);
    store.closeBasket();
    expect(useUiStore.getState().basketOpen).toBe(false);

    store.addEmailEvent({
      jobId: "sys",
      to: "*",
      subject: "SSE",
      status: "connected",
      timestampUtc: "2026-12-13T00:00:00Z",
    });
    expect(useUiStore.getState().activeToast).toBeNull();

    for (let i = 0; i < 30; i++) {
      useUiStore.getState().addEmailEvent({
        jobId: `j-${i}`,
        to: "c@curated.test",
        subject: `Order #${i}`,
        status: "sent",
        timestampUtc: "2026-12-13T00:00:00Z",
      });
    }
    expect(useUiStore.getState().emailEvents).toHaveLength(25);
    expect(useUiStore.getState().activeToast?.subject).toBe("Order #29");
  });
});
