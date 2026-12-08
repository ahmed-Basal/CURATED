"use client";

import Link from "next/link";
import { Package } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { accountApi } from "@/account/api";
import { ordersApi } from "@/orders/api";
import { formatUsd } from "@/shared/apiClient";
import { AppFooter } from "@/shared/ui/AppFooter";
import { AppHeader } from "@/shared/ui/AppHeader";

export function OrdersPage() {
  const { data: user, isLoading: loadingUser } = useQuery({
    queryKey: ["account", "me"],
    queryFn: accountApi.me,
    retry: false,
  });

  const { data: orders = [], isLoading } = useQuery({
    queryKey: ["orders"],
    queryFn: ordersApi.myOrders,
    enabled: Boolean(user),
  });

  return (
    <div className="min-h-screen bg-white pb-20 md:pb-0">
      <AppHeader />
      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex items-center gap-2.5">
          <Package className="h-5 w-5 text-[#1A1C1E]" />
          <h1 className="font-editorial text-3xl text-[#1A1C1E]">Your Orders</h1>
        </div>

        {loadingUser ? (
          <p className="py-12 text-xs text-[#71717A]">Checking session...</p>
        ) : !user ? (
          <div className="mt-8 rounded-3xl border border-[#EAEAE6] bg-[#FAFAF8] p-10 text-center">
            <p className="text-sm text-[#52525B]">Sign in to view your order history.</p>
            <Link
              href="/auth/login?next=/orders"
              className="mt-4 inline-block rounded-full bg-[#1A1C1E] px-6 py-2.5 text-xs font-semibold text-white"
            >
              Sign in
            </Link>
          </div>
        ) : isLoading ? (
          <p className="py-12 text-xs text-[#71717A]">Loading orders...</p>
        ) : orders.length === 0 ? (
          <div className="mt-8 rounded-3xl border border-[#EAEAE6] bg-[#FAFAF8] p-10 text-center">
            <p className="text-sm text-[#52525B]">You have not placed any orders yet.</p>
            <Link
              href="/"
              className="mt-4 inline-block rounded-full bg-[#1A1C1E] px-6 py-2.5 text-xs font-semibold text-white"
            >
              Explore Collection
            </Link>
          </div>
        ) : (
          <ul className="mt-8 space-y-4">
            {orders.map((order) => (
              <li
                key={order.id}
                className="rounded-3xl border border-[#EAEAE6] bg-white p-5 transition hover:border-[#D4D4CE]"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <Link
                      href={`/orders/${order.id}`}
                      className="text-sm font-semibold text-[#1A1C1E] hover:underline"
                    >
                      Order #{order.id}
                    </Link>
                    <p className="mt-0.5 text-xs text-[#71717A]">
                      {new Date(order.orderDate).toLocaleDateString()} · {order.deliveryMethod}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="rounded-full bg-[#F3F0EB] px-3 py-1 text-[11px] font-semibold text-[#1A1C1E]">
                      {order.status}
                    </span>
                    <span className="tabular-price text-sm font-semibold text-[#1A1C1E]">
                      {formatUsd(order.total)}
                    </span>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  {order.items.map((item, idx) => (
                    <div
                      key={`${item.productId}-${idx}`}
                      className="flex items-center gap-2 rounded-xl bg-[#FAFAF8] px-2.5 py-1.5 text-xs"
                    >
                      {item.pictureUrl && (
                        <img
                          src={item.pictureUrl}
                          alt={item.productName}
                          className="h-8 w-8 rounded-lg object-cover"
                        />
                      )}
                      <span className="font-medium text-[#1A1C1E]">{item.productName}</span>
                      <span className="text-[#71717A]">×{item.quantity}</span>
                    </div>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        )}
      </main>
      <AppFooter />
    </div>
  );
}
