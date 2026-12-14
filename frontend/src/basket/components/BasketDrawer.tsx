"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Minus, Plus, ShoppingBag, Trash2, X } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { basketApi } from "@/basket/api";
import { accountApi } from "@/account/api";
import { ApiError, formatUsd } from "@/shared/apiClient";
import { useUiStore } from "@/shared/store";

export function BasketDrawer() {
  const { basketOpen, closeBasket } = useUiStore();
  const queryClient = useQueryClient();
  const [bagError, setBagError] = useState<string | null>(null);

  useEffect(() => {
    if (!basketOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeBasket();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [basketOpen, closeBasket]);

  const { data: user } = useQuery({
    queryKey: ["account", "me"],
    queryFn: accountApi.me,
    retry: false,
    staleTime: 60_000,
  });

  const { data: basket, isLoading } = useQuery({
    queryKey: ["basket"],
    queryFn: basketApi.get,
    enabled: Boolean(user),
    retry: false,
  });

  const upsertMutation = useMutation({
    mutationFn: basketApi.upsertItem,
    onSuccess: (updated) => {
      setBagError(null);
      queryClient.setQueryData(["basket"], updated);
    },
    onError: (err) => {
      setBagError(err instanceof ApiError ? err.message : "Could not update item quantity.");
    },
  });

  const clearMutation = useMutation({
    mutationFn: basketApi.clear,
    onSuccess: () => {
      setBagError(null);
      queryClient.setQueryData(["basket"], { id: user?.id ?? "", items: [] });
    },
    onError: (err) => {
      setBagError(err instanceof ApiError ? err.message : "Could not clear your bag.");
    },
  });

  if (!basketOpen) return null;

  const items = basket?.items ?? [];
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const totalQty = items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Bag"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeBasket();
      }}
      className="fixed inset-0 z-50 flex justify-end bg-black/35 backdrop-blur-[2px]"
    >
      <div className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#EAEAE6] px-6 py-5">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-5 w-5 text-[#1A1C1E]" />
            <h2 className="text-base font-semibold text-[#1A1C1E]">
              Your Bag ({totalQty})
            </h2>
          </div>
          <button
            type="button"
            onClick={closeBasket}
            aria-label="Close bag"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-[#EAEAE6] text-[#1A1C1E] transition hover:bg-[#F3F0EB]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {bagError && (
            <div
              role="alert"
              className="mb-4 rounded-2xl border border-[#D14949]/30 bg-[#FEF2F2] px-4 py-2.5 text-xs text-[#D14949]"
            >
              {bagError}
            </div>
          )}

          {!user ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <p className="text-sm text-[#52525B]">Sign in to view and manage your shopping bag.</p>
              <Link
                href="/auth/login"
                onClick={closeBasket}
                className="mt-4 rounded-full bg-[#1A1C1E] px-6 py-2.5 text-xs font-semibold text-white transition hover:bg-black"
              >
                Sign in
              </Link>
            </div>
          ) : isLoading ? (
            <p className="py-12 text-center text-sm text-[#71717A]">Loading your bag...</p>
          ) : items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <p className="text-sm font-medium text-[#1A1C1E]">Your bag is empty</p>
              <p className="mt-1 text-xs text-[#71717A]">
                Explore the curated collection to add pieces.
              </p>
            </div>
          ) : (
            <ul className="space-y-4">
              {items.map((item) => (
                <li
                  key={`${item.productId}-${item.color ?? ""}-${item.size ?? ""}`}
                  className="flex gap-4 rounded-2xl border border-[#EAEAE6] p-3"
                >
                  <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-[#F3F0EB]">
                    {item.pictureUrl ? (
                      <img
                        src={item.pictureUrl}
                        alt={item.name}
                        className="h-full w-full object-cover"
                      />
                    ) : null}
                  </div>
                  <div className="flex flex-1 flex-col justify-between">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <Link
                          href={`/products/${item.productId}`}
                          onClick={closeBasket}
                          className="text-sm font-medium text-[#1A1C1E] hover:underline"
                        >
                          {item.name}
                        </Link>
                        {(item.color || item.size) && (
                          <p className="mt-0.5 text-[11px] text-[#71717A]">
                            {[item.color, item.size ? `Size ${item.size}` : null]
                              .filter(Boolean)
                              .join(" · ")}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        aria-label={`Remove ${item.name}`}
                        onClick={() =>
                          upsertMutation.mutate({
                            productId: item.productId,
                            color: item.color,
                            size: item.size,
                            quantity: 0,
                          })
                        }
                        className="text-[#71717A] transition hover:text-[#D14949]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="mt-2 flex items-center justify-between">
                      <span className="tabular-price text-sm font-semibold text-[#1A1C1E]">
                        {formatUsd(item.price * item.quantity)}
                      </span>

                      <div className="flex items-center gap-2 rounded-full border border-[#EAEAE6] px-2 py-1">
                        <button
                          type="button"
                          aria-label="Decrease quantity"
                          disabled={upsertMutation.isPending}
                          onClick={() =>
                            upsertMutation.mutate({
                              productId: item.productId,
                              color: item.color,
                              size: item.size,
                              quantity: item.quantity - 1,
                            })
                          }
                          className="p-0.5 text-[#1A1C1E] disabled:opacity-40"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="tabular-price min-w-4 text-center text-xs font-medium">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          aria-label="Increase quantity"
                          disabled={upsertMutation.isPending}
                          onClick={() =>
                            upsertMutation.mutate({
                              productId: item.productId,
                              color: item.color,
                              size: item.size,
                              quantity: item.quantity + 1,
                            })
                          }
                          className="p-0.5 text-[#1A1C1E] disabled:opacity-40"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {user && items.length > 0 && (
          <div className="border-t border-[#EAEAE6] bg-[#FAFAF8] px-6 py-5">
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#52525B]">Subtotal</span>
              <span className="tabular-price text-base font-semibold text-[#1A1C1E]">
                {formatUsd(subtotal)}
              </span>
            </div>
            <p className="mt-1 text-xs text-[#71717A]">
              Shipping methods and promotional discounts are calculated at checkout.
            </p>
            <div className="mt-4 flex flex-col gap-2">
              <Link
                href="/checkout"
                onClick={closeBasket}
                className="flex w-full items-center justify-center rounded-full bg-[#1A1C1E] py-3 text-xs font-semibold text-white transition hover:bg-black"
              >
                Proceed to Checkout
              </Link>
              <button
                type="button"
                disabled={clearMutation.isPending}
                onClick={() => clearMutation.mutate()}
                className="w-full rounded-full border border-[#EAEAE6] bg-white py-2 text-xs font-medium text-[#52525B] transition hover:text-[#1A1C1E]"
              >
                Clear Bag
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
