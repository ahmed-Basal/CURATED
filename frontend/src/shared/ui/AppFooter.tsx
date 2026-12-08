"use client";

import Link from "next/link";
import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { emailsApi } from "@/emails/api";
import { ApiError } from "@/shared/apiClient";

export function AppFooter() {
  const [email, setEmail] = useState("");
  const [statusText, setStatusText] = useState<string | null>(null);

  const subscribeMutation = useMutation({
    mutationFn: (targetEmail: string) => emailsApi.subscribe(targetEmail),
    onSuccess: (res) => {
      setStatusText(`Welcome email queued (${res.trackingId.slice(0, 8)}). Watch live SSE above!`);
      setEmail("");
    },
    onError: (err) => {
      setStatusText(err instanceof ApiError ? err.message : "Could not subscribe.");
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    subscribeMutation.mutate(email.trim());
  };

  return (
    <footer className="mt-16 border-t border-[#EAEAE6] bg-[#FAFAF8]">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-3 lg:px-8">
        <div>
          <span className="font-editorial text-2xl tracking-[0.14em] text-[#1A1C1E]">CURATED</span>
          <p className="mt-2 max-w-xs text-xs leading-relaxed text-[#52525B]">
            Gallery-minimal luxury essentials crafted for permanence. Powered by .NET 10 Vertical Slices & Next.js.
          </p>
        </div>

        <div>
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#1A1C1E]">
            Client Services
          </h3>
          <ul className="mt-3 space-y-2 text-xs text-[#52525B]">
            <li>
              <Link href="/orders" className="hover:text-[#1A1C1E]">
                Orders & Tracking
              </Link>
            </li>
            <li>
              <Link href="/favorites" className="hover:text-[#1A1C1E]">
                Saved Wishlist
              </Link>
            </li>
            <li>
              <Link href="/account" className="hover:text-[#1A1C1E]">
                Shipping Address & Profile
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#1A1C1E]">
            Private Releases
          </h3>
          <form onSubmit={handleSubmit} className="mt-3 flex gap-2">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@atelier.co"
              className="h-10 flex-1 rounded-full border border-[#EAEAE6] bg-white px-4 text-xs text-[#1A1C1E] placeholder:text-[#71717A] focus:border-[#1A1C1E] focus:outline-none"
            />
            <button
              type="submit"
              disabled={subscribeMutation.isPending}
              className="h-10 rounded-full bg-[#1A1C1E] px-5 text-xs font-semibold text-white transition hover:bg-black disabled:opacity-50"
            >
              {subscribeMutation.isPending ? "..." : "Join"}
            </button>
          </form>
          {statusText && <p className="mt-2 text-[11px] text-[#16A34A]">{statusText}</p>}
        </div>
      </div>
    </footer>
  );
}
