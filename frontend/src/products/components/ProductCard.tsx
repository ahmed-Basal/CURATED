"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Heart, Plus } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { basketApi } from "@/basket/api";
import { favoritesApi } from "@/favorites/api";
import { ProductItem } from "@/products/api";
import { formatUsd } from "@/shared/apiClient";
import { useUiStore } from "@/shared/store";

interface ProductCardProps {
  product: ProductItem;
  isAuthenticated: boolean;
  isFavorited: boolean;
}

export function ProductCard({ product, isAuthenticated, isFavorited }: ProductCardProps) {
  const router = useRouter();
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const { openBasket } = useUiStore();

  const toggleFav = useMutation({
    mutationFn: () => favoritesApi.toggle(product.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["favorites"] });
    },
  });

  const addToBag = useMutation({
    mutationFn: () =>
      basketApi.upsertItem({
        productId: product.id,
        color: product.colors[0] ?? null,
        size: product.sizes[0] ?? null,
        quantity: 1,
        increment: true,
      }),
    onSuccess: (updated) => {
      queryClient.setQueryData(["basket"], updated);
      openBasket();
    },
  });

  const handleRequireAuth = () => {
    router.push(`/auth/login?next=${encodeURIComponent(pathname || "/")}`);
  };

  const photoUrl = product.photos[0] || "/images/products/merino-turtleneck.jpg";
  const isOutOfStock = product.stockQuantity <= 0;
  const isLowStock = product.stockQuantity > 0 && product.stockQuantity <= 5;

  return (
    <article className="group flex flex-col justify-between rounded-2xl border border-[#EAEAE6] bg-white p-3.5 transition hover:border-[#D4D4CE] hover:shadow-sm">
      <div>
        <div className="mb-2.5 flex items-center justify-between">
          <span className="text-[11px] font-medium text-[#52525B]">{product.categoryName}</span>
          <button
            type="button"
            aria-label={isFavorited ? "Remove from favorites" : "Add to favorites"}
            onClick={() => (isAuthenticated ? toggleFav.mutate() : handleRequireAuth())}
            className="flex h-7 w-7 items-center justify-center rounded-full text-[#1A1C1E] transition hover:bg-[#F3F0EB]"
          >
            <Heart
              className={`h-4 w-4 ${isFavorited ? "fill-[#1A1C1E] text-[#1A1C1E]" : "text-[#52525B]"}`}
            />
          </button>
        </div>

        <Link
          href={`/products/${product.id}`}
          className="relative block aspect-[4/3] overflow-hidden rounded-xl bg-[#F3F0EB]"
        >
          <img
            src={photoUrl}
            alt={product.name}
            className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
          />
          {isLowStock && (
            <span className="absolute bottom-2 left-2 rounded-full bg-white/95 px-2.5 py-0.5 text-[10px] font-semibold text-[#D14949] shadow-sm">
              Only {product.stockQuantity} left
            </span>
          )}
          {isOutOfStock && (
            <span className="absolute bottom-2 left-2 rounded-full bg-[#1A1C1E]/90 px-2.5 py-0.5 text-[10px] font-semibold text-white">
              Sold Out
            </span>
          )}
          {product.couponCode && product.couponDiscountPercent > 0 && (
            <span className="absolute top-2 left-2 rounded-full bg-[#1A1C1E] px-2.5 py-0.5 text-[10px] font-semibold tracking-wide text-white shadow-sm">
              {product.couponCode} · {product.couponDiscountPercent}% OFF
            </span>
          )}
        </Link>
      </div>

      <div className="mt-3.5 flex items-end justify-between gap-2">
        <div className="min-w-0">
          <Link
            href={`/products/${product.id}`}
            className="block truncate text-sm font-medium text-[#1A1C1E] hover:underline"
          >
            {product.name}
          </Link>

          <div className="mt-1 flex items-center gap-2">
            <span className="tabular-price text-sm font-semibold text-[#1A1C1E]">
              {formatUsd(product.newPrice)}
            </span>
            {product.oldPrice > product.newPrice && (
              <span className="tabular-price text-xs text-[#71717A] line-through">
                {formatUsd(product.oldPrice)}
              </span>
            )}
          </div>

          {product.colors.length > 0 && (
            <div className="mt-2 flex items-center gap-1.5">
              {product.colors.slice(0, 4).map((hex) => (
                <span
                  key={hex}
                  title={hex}
                  className="h-2.5 w-2.5 rounded-full border border-black/15"
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          )}
        </div>

        <button
          type="button"
          disabled={isOutOfStock || addToBag.isPending}
          onClick={() => (isAuthenticated ? addToBag.mutate() : handleRequireAuth())}
          className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full bg-[#1A1C1E] px-3.5 text-xs font-semibold text-white transition hover:bg-black disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Plus className="h-3 w-3" />
          Add
        </button>
      </div>
    </article>
  );
}
