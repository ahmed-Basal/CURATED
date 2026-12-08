"use client";

import Link from "next/link";
import { Heart, Trash2 } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { accountApi } from "@/account/api";
import { favoritesApi } from "@/favorites/api";
import { formatUsd } from "@/shared/apiClient";
import { AppFooter } from "@/shared/ui/AppFooter";
import { AppHeader } from "@/shared/ui/AppHeader";

export function FavoritesPage() {
  const queryClient = useQueryClient();

  const { data: user, isLoading: loadingUser } = useQuery({
    queryKey: ["account", "me"],
    queryFn: accountApi.me,
    retry: false,
  });

  const { data: favorites = [], isLoading } = useQuery({
    queryKey: ["favorites"],
    queryFn: favoritesApi.list,
    enabled: Boolean(user),
  });

  const toggleMutation = useMutation({
    mutationFn: (productId: number) => favoritesApi.toggle(productId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["favorites"] }),
  });

  return (
    <div className="min-h-screen bg-white pb-20 md:pb-0">
      <AppHeader />
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex items-center gap-2.5">
          <Heart className="h-5 w-5 text-[#1A1C1E]" />
          <h1 className="font-editorial text-3xl text-[#1A1C1E]">Saved Wishlist</h1>
        </div>

        {loadingUser ? (
          <p className="py-12 text-xs text-[#71717A]">Checking session...</p>
        ) : !user ? (
          <div className="mt-8 rounded-3xl border border-[#EAEAE6] bg-[#FAFAF8] p-10 text-center">
            <p className="text-sm text-[#52525B]">Sign in to view your saved pieces.</p>
            <Link
              href="/auth/login?next=/favorites"
              className="mt-4 inline-block rounded-full bg-[#1A1C1E] px-6 py-2.5 text-xs font-semibold text-white"
            >
              Sign in
            </Link>
          </div>
        ) : isLoading ? (
          <p className="py-12 text-xs text-[#71717A]">Loading saved pieces...</p>
        ) : favorites.length === 0 ? (
          <div className="mt-8 rounded-3xl border border-[#EAEAE6] bg-[#FAFAF8] p-10 text-center">
            <p className="text-sm font-medium text-[#1A1C1E]">No saved pieces yet.</p>
            <Link
              href="/"
              className="mt-4 inline-block rounded-full bg-[#1A1C1E] px-6 py-2.5 text-xs font-semibold text-white"
            >
              Explore Collection
            </Link>
          </div>
        ) : (
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {favorites.map((item) => (
              <div
                key={item.productId}
                className="flex flex-col justify-between rounded-2xl border border-[#EAEAE6] p-3.5"
              >
                <Link
                  href={`/products/${item.productId}`}
                  className="block aspect-square overflow-hidden rounded-xl bg-[#F3F0EB]"
                >
                  {item.pictureUrl && (
                    <img
                      src={item.pictureUrl}
                      alt={item.name}
                      className="h-full w-full object-cover"
                    />
                  )}
                </Link>
                <div className="mt-3 flex items-end justify-between gap-2">
                  <div>
                    <p className="text-[11px] text-[#71717A]">{item.categoryName}</p>
                    <Link
                      href={`/products/${item.productId}`}
                      className="text-sm font-medium text-[#1A1C1E] hover:underline"
                    >
                      {item.name}
                    </Link>
                    <p className="tabular-price mt-0.5 text-sm font-semibold text-[#1A1C1E]">
                      {formatUsd(item.newPrice)}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label={`Remove ${item.name}`}
                    onClick={() => toggleMutation.mutate(item.productId)}
                    className="rounded-full border border-[#EAEAE6] p-2 text-[#71717A] hover:text-[#D14949]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
      <AppFooter />
    </div>
  );
}
