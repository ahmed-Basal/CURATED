"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { accountApi } from "@/account/api";
import { ApiError } from "@/shared/apiClient";
import { AppHeader } from "@/shared/ui/AppHeader";

const schema = z.object({
  email: z.string().email("Valid email is required"),
  password: z.string().min(1, "Password is required"),
});

type LoginForm = z.infer<typeof schema>;

export function LoginPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextUrl = searchParams.get("next") || "/";
  const queryClient = useQueryClient();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginForm>({ resolver: zodResolver(schema) });

  const mutation = useMutation({
    mutationFn: accountApi.login,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["account", "me"] });
      await queryClient.invalidateQueries({ queryKey: ["basket"] });
      await queryClient.invalidateQueries({ queryKey: ["favorites"] });
      router.push(nextUrl.startsWith("/") ? nextUrl : "/");
    },
    onError: (err) => {
      setErrorMsg(err instanceof ApiError ? err.message : "Sign in failed.");
    },
  });

  return (
    <div className="min-h-screen bg-[#F3F0EB]/50 pb-20 md:pb-0">
      <AppHeader />
      <main className="mx-auto flex max-w-4xl items-center justify-center px-4 py-14 sm:px-6">
        <div className="grid w-full overflow-hidden rounded-3xl border border-[#EAEAE6] bg-white shadow-sm md:grid-cols-12">
          <div className="hidden flex-col justify-between bg-[#3E352B] p-8 text-white md:col-span-5 md:flex">
            <span className="font-editorial text-2xl tracking-[0.16em]">CURATED</span>
            <div>
              <p className="font-editorial text-3xl uppercase leading-tight">
                Welcome
                <br />
                Back
              </p>
              <p className="mt-2 text-xs text-[#E7DED3]">
                Access your saved wishlist, Redis bag, and live order tracking.
              </p>
            </div>
          </div>

          <form
            onSubmit={handleSubmit((data) => {
              setErrorMsg(null);
              mutation.mutate(data);
            })}
            className="p-8 sm:p-10 md:col-span-7"
          >
            <h1 className="font-editorial text-3xl text-[#1A1C1E]">Sign in</h1>
            <p className="mt-1 text-xs text-[#71717A]">
              New to Curated?{" "}
              <Link href="/auth/register" className="font-semibold text-[#1A1C1E] underline">
                Create an account
              </Link>
            </p>

            <div className="mt-6 space-y-4">
              <div>
                <label className="text-[11px] font-medium text-[#52525B]">Email</label>
                <input
                  type="email"
                  {...register("email")}
                  placeholder="you@example.com"
                  className="mt-1 h-11 w-full rounded-full border border-[#EAEAE6] bg-[#FAFAF8] px-4 text-xs focus:border-[#1A1C1E] focus:outline-none"
                />
                {errors.email && <p className="mt-1 text-[11px] text-[#D14949]">{errors.email.message}</p>}
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-medium text-[#52525B]">Password</label>
                  <Link href="/auth/forgot-password" className="text-[11px] text-[#52525B] hover:underline">
                    Forgot password?
                  </Link>
                </div>
                <input
                  type="password"
                  {...register("password")}
                  placeholder="••••••••"
                  className="mt-1 h-11 w-full rounded-full border border-[#EAEAE6] bg-[#FAFAF8] px-4 text-xs focus:border-[#1A1C1E] focus:outline-none"
                />
                {errors.password && (
                  <p className="mt-1 text-[11px] text-[#D14949]">{errors.password.message}</p>
                )}
              </div>
            </div>

            {errorMsg && (
              <div className="mt-4 rounded-2xl bg-red-50 px-4 py-2.5 text-xs text-[#D14949]">
                {errorMsg}
                {errorMsg.toLowerCase().includes("confirm") && (
                  <Link href="/auth/activate" className="ml-2 font-semibold underline">
                    Activate now
                  </Link>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={mutation.isPending}
              className="mt-6 h-11 w-full rounded-full bg-[#1A1C1E] text-xs font-semibold text-white transition hover:bg-black disabled:opacity-50"
            >
              {mutation.isPending ? "Signing in..." : "Sign in"}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
