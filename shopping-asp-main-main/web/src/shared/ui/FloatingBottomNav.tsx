"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Heart, Home, Package, ShoppingBag, User } from "lucide-react";
import { useUiStore } from "@/shared/store";

export function FloatingBottomNav() {
  const pathname = usePathname();
  const { openBasket } = useUiStore();

  const itemClass = (active: boolean) =>
    `flex h-10 w-12 items-center justify-center rounded-full transition ${
      active ? "bg-white text-[#1A1C1E]" : "text-zinc-300 hover:text-white"
    }`;

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed bottom-4 left-1/2 z-40 flex -translate-x-1/2 items-center gap-1 rounded-full bg-[#1A1C1E] p-1.5 shadow-2xl md:hidden"
    >
      <Link href="/" className={itemClass(pathname === "/")} aria-label="Home">
        <Home className="h-4 w-4" />
      </Link>
      <Link href="/favorites" className={itemClass(pathname.startsWith("/favorites"))} aria-label="Favorites">
        <Heart className="h-4 w-4" />
      </Link>
      <button type="button" onClick={openBasket} className={itemClass(false)} aria-label="Bag">
        <ShoppingBag className="h-4 w-4" />
      </button>
      <Link href="/orders" className={itemClass(pathname.startsWith("/orders"))} aria-label="Orders">
        <Package className="h-4 w-4" />
      </Link>
      <Link href="/account" className={itemClass(pathname.startsWith("/account"))} aria-label="Account">
        <User className="h-4 w-4" />
      </Link>
    </nav>
  );
}
