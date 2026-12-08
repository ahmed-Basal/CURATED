"use client";

import Link from "next/link";
import { useState } from "react";
import { Heart, Search, ShoppingBag, ShieldCheck, User } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { accountApi } from "@/account/api";
import { basketApi } from "@/basket/api";
import { categoriesApi } from "@/categories/api";
import { EmailNotificationBell } from "@/emails/components/EmailNotificationBell";
import { useUiStore } from "@/shared/store";

interface AppHeaderProps {
  search?: string;
  onSearchChange?: (value: string) => void;
  activeCategoryId?: number;
  onSelectCategory?: (id?: number) => void;
}

export function AppHeader({
  search = "",
  onSearchChange,
  activeCategoryId,
  onSelectCategory,
}: AppHeaderProps) {
  const [localSearch, setLocalSearch] = useState(search);
  const { openBasket } = useUiStore();

  const { data: user } = useQuery({
    queryKey: ["account", "me"],
    queryFn: accountApi.me,
    retry: false,
    staleTime: 60_000,
  });

  const { data: categories = [] } = useQuery({
    queryKey: ["categories"],
    queryFn: categoriesApi.list,
    enabled: Boolean(onSelectCategory),
    staleTime: 60_000,
  });

  const { data: basket } = useQuery({
    queryKey: ["basket"],
    queryFn: basketApi.get,
    enabled: Boolean(user),
    retry: false,
  });

  const bagCount = basket?.items.reduce((sum, i) => sum + i.quantity, 0) ?? 0;
  const isAdmin = user?.roles.includes("Admin") ?? false;

  return (
    <header className="sticky top-0 z-40 border-b border-[#EAEAE6] bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-3 sm:gap-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-4 sm:gap-8">
          <Link
            href="/"
            className="font-editorial text-xl font-normal tracking-[0.12em] text-[#1A1C1E] sm:text-2xl sm:tracking-[0.14em]"
          >
            CURATED
          </Link>

          {onSelectCategory && (
            <nav className="hidden items-center gap-6 lg:flex" aria-label="Primary categories">
              <button
                type="button"
                onClick={() => onSelectCategory(undefined)}
                className={`text-[11px] font-semibold uppercase tracking-[0.12em] transition ${
                  activeCategoryId === undefined
                    ? "text-[#1A1C1E] underline decoration-2 underline-offset-8"
                    : "text-[#52525B] hover:text-[#1A1C1E]"
                }`}
              >
                New Arrivals
              </button>
              {categories.slice(0, 4).map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onSelectCategory(cat.id)}
                  className={`text-[11px] font-semibold uppercase tracking-[0.12em] transition ${
                    activeCategoryId === cat.id
                      ? "text-[#1A1C1E] underline decoration-2 underline-offset-8"
                      : "text-[#52525B] hover:text-[#1A1C1E]"
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </nav>
          )}
        </div>

        <div className="flex items-center gap-1.5 sm:gap-3">
          {onSearchChange && (
            <div className="relative hidden md:block">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#71717A]" />
              <input
                type="search"
                value={localSearch}
                onChange={(e) => {
                  setLocalSearch(e.target.value);
                  onSearchChange(e.target.value);
                }}
                placeholder="Search pieces..."
                className="h-9 w-52 rounded-full border border-[#EAEAE6] bg-[#FAFAF8] pl-9 pr-4 text-xs text-[#1A1C1E] placeholder:text-[#71717A] focus:border-[#1A1C1E] focus:outline-none"
              />
            </div>
          )}

          <EmailNotificationBell />

          <Link
            href="/favorites"
            aria-label="Favorites"
            className="hidden h-9 w-9 items-center justify-center rounded-full border border-[#EAEAE6] bg-white text-[#1A1C1E] transition hover:bg-[#F3F0EB] sm:flex"
          >
            <Heart className="h-4 w-4" />
          </Link>

          {isAdmin && (
            <Link
              href="/admin"
              className="hidden items-center gap-1 rounded-full border border-[#EAEAE6] bg-[#FAFAF8] px-3 py-1.5 text-[11px] font-semibold text-[#1A1C1E] transition hover:bg-[#F3F0EB] sm:inline-flex"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Admin
            </Link>
          )}

          {user ? (
            <Link
              href="/account"
              className="flex h-9 items-center gap-2 rounded-full border border-[#EAEAE6] bg-white px-3 text-xs font-medium text-[#1A1C1E] transition hover:bg-[#F3F0EB]"
            >
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#3E352B] text-[10px] font-semibold text-white">
                {user.displayName.slice(0, 1).toUpperCase()}
              </span>
              <span className="hidden max-w-24 truncate sm:inline">{user.displayName}</span>
            </Link>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                href="/auth/login"
                className="flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full border border-[#EAEAE6] bg-white px-2.5 text-xs font-medium text-[#1A1C1E] transition hover:bg-[#F3F0EB] sm:px-3.5"
              >
                <User className="h-3.5 w-3.5" />
                <span>Sign in</span>
              </Link>
              <Link
                href="/auth/register"
                className="hidden h-9 items-center rounded-full border border-[#1A1C1E] bg-[#FAFAF8] px-3.5 text-xs font-semibold text-[#1A1C1E] transition hover:bg-[#1A1C1E] hover:text-white sm:inline-flex"
              >
                Sign up
              </Link>
            </div>
          )}

          <button
            type="button"
            onClick={openBasket}
            className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#1A1C1E] px-3 text-xs font-semibold text-white transition hover:bg-black sm:px-4"
          >
            <ShoppingBag className="h-3.5 w-3.5" />
            <span>Bag ({bagCount})</span>
          </button>
        </div>
      </div>
    </header>
  );
}
