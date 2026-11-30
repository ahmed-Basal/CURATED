"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { accountApi } from "@/account/api";
import { ApiError } from "@/shared/apiClient";
import { AppHeader } from "@/shared/ui/AppHeader";

export function ActivateEmailPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const [email, setEmail] = useState(searchParams.get("email") || "");
  const [code, setCode] = useState(searchParams.get("code") || "");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);

  const activateMutation = useMutation({
    mutationFn: () => accountApi.activateEmail(email.trim(), code.trim()),
    onSuccess: async (res) => {
      setIsError(false);
      setFeedback(res.message);
      await queryClient.invalidateQueries({ queryKey: ["account", "me"] });
      await queryClient.invalidateQueries({ queryKey: ["basket"] });
      await queryClient.invalidateQueries({ queryKey: ["favorites"] });
      setTimeout(() => router.push("/"), 800);
    },
    onError: (err) => {
      setIsError(true);
      setFeedback(err instanceof ApiError ? err.message : "Activation failed.");
    },
  });

  const resendMutation = useMutation({
    mutationFn: () => accountApi.resendVerification(email.trim()),
    onSuccess: (res) => {
      setIsError(false);
      setFeedback(`${res.message} (Tracking ${res.emailTrackingId.slice(0, 8)})`);
    },
    onError: (err) => {
      setIsError(true);
      setFeedback(err instanceof ApiError ? err.message : "Could not resend code.");
    },
  });

  return (
    <div className="min-h-screen bg-[#F3F0EB]/50 pb-20 md:pb-0">
      <AppHeader />
      <main className="mx-auto flex max-w-lg items-center justify-center px-4 py-14">
        <div className="w-full rounded-3xl border border-[#EAEAE6] bg-white p-8 shadow-sm">
          <h1 className="font-editorial text-3xl text-[#1A1C1E]">Verify your email</h1>
          <p className="mt-1 text-xs text-[#71717A]">
            Enter the 6-digit verification code sent via Hangfire.
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              activateMutation.mutate();
            }}
            className="mt-6 space-y-4"
          >
            <div>
              <label className="text-[11px] font-medium text-[#52525B]">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 h-11 w-full rounded-full border border-[#EAEAE6] bg-[#FAFAF8] px-4 text-xs"
              />
            </div>
            <div>
              <label className="text-[11px] font-medium text-[#52525B]">6-Digit Code</label>
              <input
                type="text"
                required
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="123456"
                className="mt-1 h-11 w-full rounded-full border border-[#EAEAE6] bg-[#FAFAF8] px-4 text-center text-sm font-semibold tracking-[0.4em]"
              />
            </div>

            {feedback && (
              <p className={`text-xs ${isError ? "text-[#D14949]" : "text-[#16A34A]"}`}>
                {feedback}
              </p>
            )}

            <button
              type="submit"
              disabled={activateMutation.isPending}
              className="h-11 w-full rounded-full bg-[#1A1C1E] text-xs font-semibold text-white transition hover:bg-black"
            >
              {activateMutation.isPending ? "Verifying..." : "Activate Account"}
            </button>
          </form>

          <div className="mt-4 flex items-center justify-between text-xs">
            <button
              type="button"
              disabled={!email.trim() || resendMutation.isPending}
              onClick={() => resendMutation.mutate()}
              className="font-medium text-[#52525B] underline hover:text-[#1A1C1E] disabled:opacity-40"
            >
              Resend verification code
            </button>
            <Link href="/auth/login" className="text-[#71717A] hover:underline">
              Back to Sign in
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
