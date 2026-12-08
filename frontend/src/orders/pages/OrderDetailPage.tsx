"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { ordersApi } from "@/orders/api";
import { formatUsd } from "@/shared/apiClient";
import { AppFooter } from "@/shared/ui/AppFooter";
import { AppHeader } from "@/shared/ui/AppHeader";

export function OrderDetailPage({ orderId }: { orderId: number }) {
  const { data: order, isLoading } = useQuery({
    queryKey: ["orders", orderId],
    queryFn: () => ordersApi.getById(orderId),
  });

  return (
    <div className="min-h-screen bg-white pb-20 md:pb-0">
      <AppHeader />
      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
        <Link href="/orders" className="inline-flex items-center gap-1.5 text-xs text-[#71717A] hover:text-[#1A1C1E]">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Orders
        </Link>

        {isLoading ? (
          <p className="py-12 text-xs text-[#71717A]">Loading order details...</p>
        ) : !order ? (
          <p className="py-12 text-sm text-[#D14949]">Order not found.</p>
        ) : (
          <div className="mt-6 rounded-3xl border border-[#EAEAE6] bg-[#FAFAF8] p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#EAEAE6] pb-5">
              <div>
                <h1 className="font-editorial text-3xl text-[#1A1C1E]">Order #{order.id}</h1>
                <p className="mt-1 text-xs text-[#71717A]">
                  Placed {new Date(order.orderDate).toLocaleString()} · {order.buyerEmail}
                </p>
              </div>
              <span className="rounded-full bg-[#1A1C1E] px-4 py-1.5 text-xs font-semibold text-white">
                {order.status}
              </span>
            </div>

            <div className="mt-6 grid gap-6 sm:grid-cols-2">
              <div className="rounded-2xl bg-white p-4 text-xs">
                <p className="font-semibold text-[#1A1C1E]">Shipping Address</p>
                <p className="mt-2 text-[#52525B]">
                  {order.shippingAddress.firstName} {order.shippingAddress.lastName}
                </p>
                <p className="text-[#52525B]">{order.shippingAddress.street}</p>
                <p className="text-[#52525B]">
                  {order.shippingAddress.city}, {order.shippingAddress.state} {order.shippingAddress.zipCode}
                </p>
              </div>

              <div className="rounded-2xl bg-white p-4 text-xs">
                <p className="font-semibold text-[#1A1C1E]">Summary</p>
                <div className="mt-2 space-y-1 text-[#52525B]">
                  <div className="flex justify-between">
                    <span>Delivery ({order.deliveryMethod})</span>
                    <span className="tabular-price">{formatUsd(order.shippingPrice)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Subtotal</span>
                    <span className="tabular-price">{formatUsd(order.subtotal)}</span>
                  </div>
                  <div className="flex justify-between pt-1 font-semibold text-[#1A1C1E]">
                    <span>Total</span>
                    <span className="tabular-price">{formatUsd(order.total)}</span>
                  </div>
                </div>
              </div>
            </div>

            <ul className="mt-6 space-y-3">
              {order.items.map((item, idx) => (
                <li
                  key={`${item.productId}-${idx}`}
                  className="flex items-center justify-between rounded-2xl bg-white p-3.5 text-xs"
                >
                  <div className="flex items-center gap-3">
                    <div className="h-14 w-14 overflow-hidden rounded-xl bg-[#F3F0EB]">
                      {item.pictureUrl && (
                        <img src={item.pictureUrl} alt={item.productName} className="h-full w-full object-cover" />
                      )}
                    </div>
                    <div>
                      <p className="font-semibold text-[#1A1C1E]">{item.productName}</p>
                      <p className="text-[#71717A]">
                        Qty {item.quantity}
                        {item.color ? ` · ${item.color}` : ""}
                        {item.size ? ` · Size ${item.size}` : ""}
                      </p>
                    </div>
                  </div>
                  <span className="tabular-price font-semibold text-[#1A1C1E]">
                    {formatUsd(item.price * item.quantity)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </main>
      <AppFooter />
    </div>
  );
}
