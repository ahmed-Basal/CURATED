"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { accountApi } from "@/account/api";
import { ApiError } from "@/shared/apiClient";
import { AppHeader } from "@/shared/ui/AppHeader";

export function ResetPasswordPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState(searchParams.get("email") || "");
  const [code, setCode] = useState(searchParams.get("code") || "");
  const [newPassword, setNewPassword] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);

  const mutation = useMutation({
    mutationFn: () =>
      accountApi.resetPassword({
        email: email.trim(),
        code: code.trim(),
        newPassword,
      }),
    onSuccess: (res) => {
      setIsError(false);
      setFeedback(res.message);
      setTimeout(() => router.push("/auth/login"), 1200);
    },
    onError: (err) => {
      setIsError(true);
      setFeedback(err instanceof ApiError ? err.message : "Reset failed.");
    },
  });

  return (
    <div className="min-h-screen bg-[#F3F0EB]/50 pb-20 md:pb-0">
      <AppHeader />
      <main className="mx-auto flex max-w-lg items-center justify-center px-4 py-14">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            mutation.mutate();
          }}
          className="w-full rounded-3xl border border-[#EAEAE6] bg-white p-8 shadow-sm"
        >
          <h1 className="font-editorial text-3xl text-[#1A1C1E]">Reset password</h1>
          <div className="mt-6 space-y-4">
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
                className="mt-1 h-11 w-full rounded-full border border-[#EAEAE6] bg-[#FAFAF8] px-4 text-xs"
              />
            </div>
            <div>
              <label className="text-[11px] font-medium text-[#52525B]">New Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="mt-1 h-11 w-full rounded-full border border-[#EAEAE6] bg-[#FAFAF8] px-4 text-xs"
              />
            </div>
          </div>

          {feedback && (
            <p className={`mt-3 text-xs ${isError ? "text-[#D14949]" : "text-[#16A34A]"}`}>
              {feedback}
            </p>
          )}

          <button
            type="submit"
            disabled={mutation.isPending}
            className="mt-6 h-11 w-full rounded-full bg-[#1A1C1E] text-xs font-semibold text-white"
          >
            {mutation.isPending ? "Updating..." : "Reset Password"}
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
