"use client";

import Link from "next/link";
import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft, Check, Copy, Heart, Minus, Plus, Tag } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { accountApi } from "@/account/api";
import { basketApi } from "@/basket/api";
import { ProductComments } from "@/comments/components/ProductComments";
import { favoritesApi } from "@/favorites/api";
import { ProductItem, productsApi } from "@/products/api";
import {
  getAllColorOptions,
  getAllSizeOptions,
  getColorName,
  normalizeHex,
} from "@/products/variants";
import { formatUsd } from "@/shared/apiClient";
import { useUiStore } from "@/shared/store";
import { AppFooter } from "@/shared/ui/AppFooter";
import { AppHeader } from "@/shared/ui/AppHeader";

export function ProductDetailPage({
  productId,
  initialProduct,
}: {
  productId: number;
  initialProduct: ProductItem | null;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const { openBasket } = useUiStore();

  const { data: product = initialProduct, isLoading } = useQuery({
    queryKey: ["product", productId],
    queryFn: () => productsApi.getById(productId),
    initialData: initialProduct ?? undefined,
  });

  const { data: user } = useQuery({
    queryKey: ["account", "me"],
    queryFn: accountApi.me,
    retry: false,
    staleTime: 60_000,
  });

  const { data: favorites = [] } = useQuery({
    queryKey: ["favorites"],
    queryFn: favoritesApi.list,
    enabled: Boolean(user),
    retry: false,
  });

  const [selectedPhoto, setSelectedPhoto] = useState(0);
  const [selectedColor, setSelectedColor] = useState<string | null>(
    initialProduct?.colors[0] ?? null
  );
  const [selectedSize, setSelectedSize] = useState<string | null>(
    initialProduct?.sizes[0] ?? null
  );
  const [quantity, setQuantity] = useState(1);
  const [copiedCoupon, setCopiedCoupon] = useState(false);

  const toggleFav = useMutation({
    mutationFn: () => favoritesApi.toggle(productId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["favorites"] }),
  });

  const addToBag = useMutation({
    mutationFn: () =>
      basketApi.upsertItem({
        productId,
        color: selectedColor ?? product?.colors[0] ?? null,
        size: selectedSize ?? product?.sizes[0] ?? null,
        quantity,
      }),
    onSuccess: (updated) => {
      queryClient.setQueryData(["basket"], updated);
      openBasket();
    },
  });

  const requireAuth = () => {
    router.push(`/auth/login?next=${encodeURIComponent(pathname || "/")}`);
  };

  if (isLoading && !product) {
    return (
      <div className="min-h-screen bg-white">
        <AppHeader />
        <div className="mx-auto max-w-6xl px-6 py-16 text-sm text-[#71717A]">Loading piece...</div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="min-h-screen bg-white">
        <AppHeader />
        <div className="mx-auto max-w-6xl px-6 py-20 text-center">
          <p className="text-base font-medium text-[#1A1C1E]">Product not found.</p>
          <Link
            href="/"
            className="mt-4 inline-block rounded-full bg-[#1A1C1E] px-6 py-2.5 text-xs font-semibold text-white"
          >
            Back to collection
          </Link>
        </div>
      </div>
    );
  }

  const allColors = getAllColorOptions(product.colors);
  const availableColorSet = new Set(product.colors.map(normalizeHex));
  const activeColor = selectedColor ?? product.colors[0] ?? allColors[0]?.hex ?? null;
  const isColorAvailable =
    product.colors.length > 0 &&
    activeColor !== null &&
    availableColorSet.has(normalizeHex(activeColor));

  const allSizes = getAllSizeOptions(product.categoryName, product.sizes);
  const availableSizeSet = new Set(product.sizes.map((s) => s.trim().toUpperCase()));
  const activeSize = selectedSize ?? product.sizes[0] ?? allSizes[0] ?? null;
  const isSizeAvailable =
    product.sizes.length > 0 &&
    activeSize !== null &&
    availableSizeSet.has(activeSize.trim().toUpperCase());

  const variantUnavailable = !isColorAvailable || !isSizeAvailable;
  const unavailableReason = !isColorAvailable
    ? activeColor
      ? `Unavailable in ${getColorName(activeColor)}`
      : "No color options available"
    : !isSizeAvailable
      ? activeSize
        ? `Size ${activeSize} is unavailable`
        : "No size options available"
      : null;

  const isFavorited = favorites.some((f) => f.productId === product.id);
  const photos =
    product.photos.length > 0 ? product.photos : ["/images/products/merino-turtleneck.jpg"];

  const copyCoupon = async () => {
    if (!product.couponCode) return;
    try {
      await navigator.clipboard.writeText(product.couponCode);
      setCopiedCoupon(true);
      setTimeout(() => setCopiedCoupon(false), 2000);
    } catch {
      // clipboard blocked
    }
  };

  return (
    <div className="min-h-screen bg-white pb-20 md:pb-0">
      <AppHeader />

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-6 flex items-center gap-2 text-xs text-[#71717A]">
          <Link href="/" className="inline-flex items-center gap-1 hover:text-[#1A1C1E]">
            <ArrowLeft className="h-3.5 w-3.5" />
            Collection
          </Link>
          <span>/</span>
          <span>{product.categoryName}</span>
          <span>/</span>
          <span className="text-[#1A1C1E]">{product.name}</span>
        </div>

        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <div className="relative aspect-square overflow-hidden rounded-3xl bg-[#F3F0EB]">
              <img
                src={photos[selectedPhoto] ?? photos[0]}
                alt={product.name}
                className={`h-full w-full object-cover transition duration-300 ${
                  variantUnavailable || product.stockQuantity <= 0
                    ? "grayscale opacity-45 scale-[0.98]"
                    : ""
                }`}
              />
              {(variantUnavailable || product.stockQuantity <= 0) && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/15 p-4">
                  <span className="rounded-full bg-[#1A1C1E]/95 px-5 py-2 text-xs font-semibold tracking-wide text-white shadow-lg">
                    {product.stockQuantity <= 0 ? "Out of Stock" : unavailableReason}
                  </span>
                </div>
              )}
            </div>
            {photos.length > 1 && (
              <div className="mt-3 flex gap-3">
                {photos.map((photo, idx) => (
                  <button
                    key={`${photo}-${idx}`}
                    type="button"
                    onClick={() => setSelectedPhoto(idx)}
                    className={`h-20 w-20 overflow-hidden rounded-2xl border-2 bg-[#F3F0EB] ${
                      selectedPhoto === idx ? "border-[#1A1C1E]" : "border-transparent"
                    }`}
                  >
                    <img src={photo} alt="" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-3xl bg-[#FAFAF8] p-6 sm:p-8 lg:col-span-6">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-[#EAEAE6] bg-white px-3 py-1 text-[11px] font-medium text-[#52525B]">
                {product.categoryName}
              </span>
              {product.brand && (
                <span className="rounded-full border border-[#EAEAE6] bg-white px-3 py-1 text-[11px] font-medium text-[#1A1C1E]">
                  {product.brand}
                </span>
              )}
              <span
                className={`ml-auto text-[11px] font-semibold ${
                  product.stockQuantity > 0 ? "text-[#16A34A]" : "text-[#D14949]"
                }`}
              >
                {product.stockQuantity > 0
                  ? `In Stock · ${product.stockQuantity} left`
                  : "Out of Stock"}
              </span>
            </div>

            <h1 className="font-editorial mt-4 text-3xl font-normal text-[#1A1C1E] sm:text-4xl">
              {product.name}
            </h1>

            <div className="mt-3 flex flex-wrap items-baseline gap-3">
              <span className="tabular-price text-2xl font-semibold text-[#1A1C1E]">
                {formatUsd(product.newPrice)}
              </span>
              {product.oldPrice > product.newPrice && (
                <span className="tabular-price text-sm text-[#71717A] line-through">
                  {formatUsd(product.oldPrice)}
                </span>
              )}
            </div>

            {product.couponCode && product.couponDiscountPercent > 0 && (
              <button
                type="button"
                onClick={copyCoupon}
                className="mt-4 inline-flex items-center gap-2 rounded-full border border-dashed border-[#1A1C1E] bg-white px-3.5 py-1.5 text-xs font-medium text-[#1A1C1E] transition hover:bg-[#F3F0EB]"
              >
                <Tag className="h-3.5 w-3.5" />
                <span>
                  Coupon: <strong>{product.couponCode}</strong> ({product.couponDiscountPercent}% OFF at checkout)
                </span>
                {copiedCoupon ? (
                  <Check className="h-3.5 w-3.5 text-[#16A34A]" />
                ) : (
                  <Copy className="h-3.5 w-3.5 text-[#71717A]" />
                )}
              </button>
            )}

            <p className="mt-4 text-xs leading-relaxed text-[#52525B] sm:text-sm">
              {product.description}
            </p>

            <div className="mt-6">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[#1A1C1E]">Color</span>
                <span className={isColorAvailable ? "text-[#71717A]" : "font-medium text-[#D14949]"}>
                  {activeColor ? getColorName(activeColor) : "None"}
                  {!isColorAvailable ? " · Unavailable" : ""}
                </span>
              </div>
              <div className="mt-2.5 flex flex-wrap items-center gap-2.5">
                {allColors.map((c) => {
                  const available = availableColorSet.has(normalizeHex(c.hex));
                  const isSelected =
                    activeColor !== null && normalizeHex(activeColor) === normalizeHex(c.hex);
                  return (
                    <button
                      key={c.hex}
                      type="button"
                      title={`${c.name}${available ? "" : " (Unavailable)"}`}
                      aria-label={`Preview color ${c.name}${available ? "" : " (Unavailable)"}`}
                      onClick={() => setSelectedColor(c.hex)}
                      className={`relative h-7 w-7 rounded-full border transition ${
                        isSelected
                          ? "ring-2 ring-[#1A1C1E] ring-offset-2 border-black/30"
                          : "border-black/15"
                      } ${!available ? "opacity-40" : ""}`}
                      style={{ backgroundColor: c.hex }}
                    >
                      {!available && (
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 flex items-center justify-center"
                        >
                          <span className="h-[1.5px] w-6 -rotate-45 bg-[#1A1C1E]/80" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-6">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[#1A1C1E]">Size</span>
                <span className={isSizeAvailable ? "text-[#71717A]" : "font-medium text-[#D14949]"}>
                  {activeSize ?? "None"}
                  {!isSizeAvailable ? " · Unavailable" : ""}
                </span>
              </div>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {allSizes.map((size) => {
                  const available = availableSizeSet.has(size.trim().toUpperCase());
                  const isSelected =
                    activeSize !== null &&
                    activeSize.trim().toUpperCase() === size.trim().toUpperCase();
                  return (
                    <button
                      key={size}
                      type="button"
                      onClick={() => setSelectedSize(size)}
                      className={`h-9 min-w-12 rounded-full px-3.5 text-xs font-semibold transition ${
                        isSelected
                          ? available
                            ? "bg-[#1A1C1E] text-white"
                            : "border border-[#D14949] bg-red-50 text-[#D14949] line-through"
                          : available
                            ? "border border-[#EAEAE6] bg-white text-[#1A1C1E] hover:bg-[#F3F0EB]"
                            : "border border-dashed border-[#EAEAE6] bg-white/60 text-[#71717A] line-through opacity-55 hover:opacity-85"
                      }`}
                    >
                      {size}
                    </button>
                  );
                })}
              </div>
            </div>

            {product.material && (
              <div className="mt-6 flex items-center justify-between border-y border-[#EAEAE6] py-3 text-xs">
                <span className="text-[#71717A]">Base Material</span>
                <span className="font-medium text-[#1A1C1E]">{product.material}</span>
              </div>
            )}

            <div className="mt-6 flex items-center gap-3">
              <div className="flex h-12 items-center gap-3 rounded-full border border-[#EAEAE6] bg-white px-4">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="tabular-price min-w-4 text-center text-xs font-semibold">
                  {quantity}
                </span>
                <button
                  type="button"
                  aria-label="Increase quantity"
                  onClick={() =>
                    setQuantity((q) => Math.min(Math.max(1, product.stockQuantity), q + 1))
                  }
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>

              <button
                type="button"
                disabled={product.stockQuantity <= 0 || variantUnavailable || addToBag.isPending}
                onClick={() => (user ? addToBag.mutate() : requireAuth())}
                className="h-12 flex-1 rounded-full bg-[#1A1C1E] text-xs font-semibold text-white transition hover:bg-black disabled:cursor-not-allowed disabled:opacity-40"
              >
                {product.stockQuantity <= 0
                  ? "Out of Stock"
                  : variantUnavailable
                    ? "Selected Variant Unavailable"
                    : `Add to Bag — ${formatUsd(product.newPrice * quantity)}`}
              </button>

              <button
                type="button"
                aria-label="Toggle favorite"
                onClick={() => (user ? toggleFav.mutate() : requireAuth())}
                className="flex h-12 w-12 items-center justify-center rounded-full border border-[#EAEAE6] bg-white transition hover:bg-[#F3F0EB]"
              >
                <Heart
                  className={`h-4 w-4 ${isFavorited ? "fill-[#1A1C1E] text-[#1A1C1E]" : "text-[#1A1C1E]"}`}
                />
              </button>
            </div>
          </div>
        </div>

        <ProductComments productId={product.id} />
      </main>

      <AppFooter />
    </div>
  );
}
