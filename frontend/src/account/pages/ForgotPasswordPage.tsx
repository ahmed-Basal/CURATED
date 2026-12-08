"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { accountApi } from "@/account/api";
import { ApiError } from "@/shared/apiClient";
import { AppHeader } from "@/shared/ui/AppHeader";

export function ForgotPasswordPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: () => accountApi.forgotPassword(email.trim()),
    onSuccess: (res) => {
      router.push(`/auth/reset-password?email=${encodeURIComponent(email.trim())}&code=${encodeURIComponent(res.code)}`);
    },
    onError: (err) => {
      setErrorMsg(err instanceof ApiError ? err.message : "Request failed.");
    },
  });

  return (
    <div className="min-h-screen bg-[#F3F0EB]/50 pb-20 md:pb-0">
      <AppHeader />
      <main className="mx-auto flex max-w-lg items-center justify-center px-4 py-14">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setErrorMsg(null);
            mutation.mutate();
          }}
          className="w-full rounded-3xl border border-[#EAEAE6] bg-white p-8 shadow-sm"
        >
          <h1 className="font-editorial text-3xl text-[#1A1C1E]">Forgot password</h1>
          <p className="mt-1 text-xs text-[#71717A]">
            We will queue a 6-digit reset code to your inbox.
          </p>

          <div className="mt-6">
            <label className="text-[11px] font-medium text-[#52525B]">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 h-11 w-full rounded-full border border-[#EAEAE6] bg-[#FAFAF8] px-4 text-xs"
            />
          </div>

          {errorMsg && <p className="mt-3 text-xs text-[#D14949]">{errorMsg}</p>}

          <button
            type="submit"
            disabled={mutation.isPending}
            className="mt-6 h-11 w-full rounded-full bg-[#1A1C1E] text-xs font-semibold text-white"
          >
            {mutation.isPending ? "Sending..." : "Send Reset Code"}
          </button>

          <div className="mt-4 text-center text-xs">
            <Link href="/auth/login" className="text-[#71717A] hover:underline">
              Back to Sign in
            </Link>
          </div>
        </form>
      </main>
    </div>
  );
}
