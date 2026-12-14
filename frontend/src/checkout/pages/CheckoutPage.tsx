"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, CreditCard, Tag, Truck } from "lucide-react";
import { accountApi } from "@/account/api";
import { basketApi } from "@/basket/api";
import { checkoutApi } from "@/checkout/api";
import { ordersApi } from "@/orders/api";
import { CouponValidationResponse, couponsApi } from "@/products/api";
import { ApiError, formatUsd } from "@/shared/apiClient";
import { AppFooter } from "@/shared/ui/AppFooter";
import { AppHeader } from "@/shared/ui/AppHeader";

const addressSchema = z.object({
  firstName: z.string().min(1, "First name is required").max(100),
  lastName: z.string().min(1, "Last name is required").max(100),
  street: z.string().min(1, "Street is required").max(200),
  city: z.string().min(1, "City is required").max(100),
  state: z.string().min(1, "State is required").max(100),
  zipCode: z.string().min(1, "Zip code is required").max(30),
});

type AddressForm = z.infer<typeof addressSchema>;

export function CheckoutPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [selectedDeliveryId, setSelectedDeliveryId] = useState<number | null>(null);
  const [intentSecret, setIntentSecret] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<CouponValidationResponse | null>(null);
  const [couponMsg, setCouponMsg] = useState<string | null>(null);

  const { data: user, isLoading: loadingUser } = useQuery({
    queryKey: ["account", "me"],
    queryFn: accountApi.me,
    retry: false,
  });

  const { data: basket, isLoading: loadingBasket } = useQuery({
    queryKey: ["basket"],
    queryFn: basketApi.get,
    enabled: Boolean(user),
  });

  const { data: deliveryMethods = [] } = useQuery({
    queryKey: ["delivery-methods"],
    queryFn: ordersApi.deliveryMethods,
  });

  const activeDeliveryId = selectedDeliveryId ?? deliveryMethods[0]?.id ?? null;

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<AddressForm>({
    resolver: zodResolver(addressSchema),
  });

  useEffect(() => {
    if (user?.address) {
      reset(user.address);
    }
  }, [user?.address, reset]);

  const paymentMutation = useMutation({
    mutationFn: () =>
      checkoutApi.createPaymentIntent({
        deliveryMethodId: activeDeliveryId,
        couponCode: appliedCoupon?.valid ? appliedCoupon.code : null,
      }),
    onSuccess: (res) => {
      setIntentSecret(res.clientSecret);
      setErrorMsg(null);
    },
    onError: (err) => {
      setErrorMsg(err instanceof ApiError ? err.message : "Could not initialize Stripe intent.");
    },
  });

  const placeOrderMutation = useMutation({
    mutationFn: (address: AddressForm) => {
      if (!activeDeliveryId) throw new Error("Please select a delivery method.");
      return ordersApi.create({
        basketId: basket?.id,
        deliveryMethodId: activeDeliveryId,
        shippingAddress: address,
        couponCode: appliedCoupon?.valid ? appliedCoupon.code : null,
      });
    },
    onSuccess: (order) => {
      queryClient.invalidateQueries({ queryKey: ["basket"] });
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      router.push(`/orders/${order.id}`);
    },
    onError: (err) => {
      setErrorMsg(err instanceof ApiError ? err.message : "Failed to place order.");
    },
  });

  const validateCouponMutation = useMutation({
    mutationFn: () =>
      couponsApi.validate(
        couponInput,
        (basket?.items ?? []).map((i) => i.productId)
      ),
    onSuccess: (res) => {
      setAppliedCoupon(res.valid ? res : null);
      setCouponMsg(res.message);
    },
  });

  const items = basket?.items ?? [];
  const rawSubtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const discountAmount = appliedCoupon?.valid
    ? items
        .filter((i) => appliedCoupon.applicableProductIds.includes(i.productId))
        .reduce(
          (sum, i) => sum + Math.round(i.price * i.quantity * appliedCoupon.discountPercent) / 100,
          0
        )
    : 0;
  const subtotal = Math.max(0, rawSubtotal - discountAmount);
  const selectedMethod = deliveryMethods.find((d) => d.id === activeDeliveryId);
  const shipping = selectedMethod?.price ?? 0;
  const total = subtotal + shipping;

  return (
    <div className="min-h-screen bg-white pb-20 md:pb-0">
      <AppHeader />

      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <h1 className="font-editorial text-3xl text-[#1A1C1E]">Checkout</h1>

        {loadingUser || loadingBasket ? (
          <p className="py-12 text-xs text-[#71717A]">Loading checkout...</p>
        ) : !user ? (
          <div className="mt-8 rounded-3xl border border-[#EAEAE6] bg-[#FAFAF8] p-10 text-center">
            <p className="text-sm text-[#52525B]">Please sign in to complete your order.</p>
            <Link
              href="/auth/login?next=/checkout"
              className="mt-4 inline-block rounded-full bg-[#1A1C1E] px-6 py-2.5 text-xs font-semibold text-white"
            >
              Sign in
            </Link>
          </div>
        ) : items.length === 0 ? (
          <div className="mt-8 rounded-3xl border border-[#EAEAE6] bg-[#FAFAF8] p-10 text-center">
            <p className="text-sm text-[#52525B]">Your bag is currently empty.</p>
            <Link
              href="/"
              className="mt-4 inline-block rounded-full bg-[#1A1C1E] px-6 py-2.5 text-xs font-semibold text-white"
            >
              Explore Collection
            </Link>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit((data) => placeOrderMutation.mutate(data))}
            className="mt-8 grid gap-8 lg:grid-cols-12"
          >
            <div className="space-y-8 lg:col-span-7">
              <section className="rounded-3xl border border-[#EAEAE6] bg-white p-6">
                <h2 className="text-sm font-semibold text-[#1A1C1E]">Shipping Address</h2>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="text-[11px] font-medium text-[#52525B]">First Name</label>
                    <input
                      {...register("firstName")}
                      className="mt-1 h-10 w-full rounded-full border border-[#EAEAE6] bg-[#FAFAF8] px-4 text-xs"
                    />
                    {errors.firstName && (
                      <p className="mt-1 text-[11px] text-[#D14949]">{errors.firstName.message}</p>
                    )}
                  </div>
                  <div>
                    <label className="text-[11px] font-medium text-[#52525B]">Last Name</label>
                    <input
                      {...register("lastName")}
                      className="mt-1 h-10 w-full rounded-full border border-[#EAEAE6] bg-[#FAFAF8] px-4 text-xs"
                    />
                    {errors.lastName && (
                      <p className="mt-1 text-[11px] text-[#D14949]">{errors.lastName.message}</p>
                    )}
                  </div>
                  <div className="sm:col-span-2">
                    <label className="text-[11px] font-medium text-[#52525B]">Street</label>
                    <input
                      {...register("street")}
                      className="mt-1 h-10 w-full rounded-full border border-[#EAEAE6] bg-[#FAFAF8] px-4 text-xs"
                    />
                    {errors.street && (
                      <p className="mt-1 text-[11px] text-[#D14949]">{errors.street.message}</p>
                    )}
                  </div>
                  <div>
                    <label htmlFor="checkout-city" className="text-[11px] font-medium text-[#52525B]">City</label>
                    <input
                      id="checkout-city"
                      {...register("city")}
                      className="mt-1 h-10 w-full rounded-full border border-[#EAEAE6] bg-[#FAFAF8] px-4 text-xs"
                    />
                    {errors.city && (
                      <p className="mt-1 text-[11px] text-[#D14949]">{errors.city.message}</p>
                    )}
                  </div>
                  <div>
                    <label htmlFor="checkout-state" className="text-[11px] font-medium text-[#52525B]">State</label>
                    <input
                      id="checkout-state"
                      {...register("state")}
                      className="mt-1 h-10 w-full rounded-full border border-[#EAEAE6] bg-[#FAFAF8] px-4 text-xs"
                    />
                    {errors.state && (
                      <p className="mt-1 text-[11px] text-[#D14949]">{errors.state.message}</p>
                    )}
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="checkout-zip" className="text-[11px] font-medium text-[#52525B]">Zip Code</label>
                    <input
                      id="checkout-zip"
                      {...register("zipCode")}
                      className="mt-1 h-10 w-full rounded-full border border-[#EAEAE6] bg-[#FAFAF8] px-4 text-xs"
                    />
                    {errors.zipCode && (
                      <p className="mt-1 text-[11px] text-[#D14949]">{errors.zipCode.message}</p>
                    )}
                  </div>
                </div>
              </section>

              <section className="rounded-3xl border border-[#EAEAE6] bg-white p-6">
                <div className="flex items-center gap-2">
                  <Truck className="h-4 w-4 text-[#1A1C1E]" />
                  <h2 className="text-sm font-semibold text-[#1A1C1E]">Delivery Method</h2>
                </div>

                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {deliveryMethods.map((method) => {
                    const active = activeDeliveryId === method.id;
                    return (
                      <button
                        key={method.id}
                        type="button"
                        onClick={() => setSelectedDeliveryId(method.id)}
                        className={`rounded-2xl border p-4 text-left transition ${
                          active
                            ? "border-[#1A1C1E] bg-[#1A1C1E] text-white"
                            : "border-[#EAEAE6] bg-[#FAFAF8] text-[#1A1C1E] hover:border-[#1A1C1E]"
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs font-semibold">
                          <span>{method.name}</span>
                          <span className="tabular-price">{formatUsd(method.price)}</span>
                        </div>
                        <p className={`mt-1 text-[11px] ${active ? "text-zinc-300" : "text-[#71717A]"}`}>
                          {method.deliveryTime} · {method.description}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </section>

              <section className="rounded-3xl border border-[#EAEAE6] bg-white p-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CreditCard className="h-4 w-4 text-[#1A1C1E]" />
                    <h2 className="text-sm font-semibold text-[#1A1C1E]">Stripe Payment Intent</h2>
                  </div>
                  <button
                    type="button"
                    disabled={paymentMutation.isPending}
                    onClick={() => paymentMutation.mutate()}
                    className="rounded-full border border-[#1A1C1E] px-4 py-1.5 text-[11px] font-semibold text-[#1A1C1E] transition hover:bg-[#1A1C1E] hover:text-white"
                  >
                    {paymentMutation.isPending ? "Preparing..." : "Initialize Payment Intent"}
                  </button>
                </div>

                {intentSecret ? (
                  <div className="mt-3 flex items-center gap-2 rounded-2xl bg-emerald-50 p-3 text-xs text-emerald-800">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    Stripe PaymentIntent ready. You can confirm and place your order.
                  </div>
                ) : (
                  <p className="mt-2 text-xs text-[#71717A]">
                    Optional: initialize a Stripe PaymentIntent before submitting, or place your order directly as Pending.
                  </p>
                )}
              </section>
            </div>

            <aside className="lg:col-span-5">
              <div className="sticky top-24 rounded-3xl border border-[#EAEAE6] bg-[#FAFAF8] p-6">
                <h2 className="text-sm font-semibold text-[#1A1C1E]">Order Summary</h2>
                <ul className="mt-4 space-y-3 border-b border-[#EAEAE6] pb-4">
                  {items.map((item) => (
                    <li
                      key={`${item.productId}-${item.color ?? ""}-${item.size ?? ""}`}
                      className="flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="flex items-center gap-3">
                        <div className="h-12 w-12 overflow-hidden rounded-xl bg-[#F3F0EB]">
                          {item.pictureUrl && (
                            <img
                              src={item.pictureUrl}
                              alt={item.name}
                              className="h-full w-full object-cover"
                            />
                          )}
                        </div>
                        <div>
                          <p className="font-medium text-[#1A1C1E]">{item.name}</p>
                          <p className="text-[11px] text-[#71717A]">
                            Qty {item.quantity}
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

                <div className="mt-4 border-b border-[#EAEAE6] pb-4">
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Tag className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#71717A]" />
                      <input
                        value={couponInput}
                        onChange={(e) => setCouponInput(e.target.value)}
                        placeholder="Coupon code (e.g. MERINO15)"
                        className="h-9 w-full rounded-full border border-[#EAEAE6] bg-white pl-9 pr-3 text-xs uppercase"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={validateCouponMutation.isPending || !couponInput.trim()}
                      onClick={() => validateCouponMutation.mutate()}
                      className="h-9 rounded-full border border-[#1A1C1E] px-4 text-xs font-semibold text-[#1A1C1E] transition hover:bg-[#1A1C1E] hover:text-white disabled:opacity-40"
                    >
                      Apply
                    </button>
                  </div>
                  {couponMsg && (
                    <p
                      className={`mt-1.5 text-[11px] ${
                        appliedCoupon?.valid ? "text-[#16A34A]" : "text-[#D14949]"
                      }`}
                    >
                      {couponMsg}
                    </p>
                  )}
                </div>

                <div className="mt-4 space-y-2 text-xs">
                  <div className="flex justify-between text-[#52525B]">
                    <span>Subtotal</span>
                    <span className="tabular-price">{formatUsd(rawSubtotal)}</span>
                  </div>
                  {discountAmount > 0 && (
                    <div className="flex justify-between text-[#16A34A]">
                      <span>Coupon ({appliedCoupon?.code})</span>
                      <span className="tabular-price">-{formatUsd(discountAmount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-[#52525B]">
                    <span>Shipping</span>
                    <span className="tabular-price">{formatUsd(shipping)}</span>
                  </div>
                  <div className="flex justify-between border-t border-[#EAEAE6] pt-3 text-sm font-semibold text-[#1A1C1E]">
                    <span>Total</span>
                    <span className="tabular-price">{formatUsd(total)}</span>
                  </div>
                </div>

                {errorMsg && <p className="mt-3 text-xs text-[#D14949]">{errorMsg}</p>}

                <button
                  type="submit"
                  disabled={placeOrderMutation.isPending}
                  className="mt-5 h-12 w-full rounded-full bg-[#1A1C1E] text-xs font-semibold text-white transition hover:bg-black disabled:opacity-50"
                >
                  {placeOrderMutation.isPending
                    ? "Placing Order..."
                    : `Place Order — ${formatUsd(total)}`}
                </button>
              </div>
            </aside>
          </form>
        )}
      </main>

      <AppFooter />
    </div>
  );
}
