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
    setValue,
    formState: { errors },
  } = useForm<LoginForm>({ resolver: zodResolver(schema) });

  const fillDemo = (email: string, password: string) => {
    setErrorMsg(null);
    setValue("email", email, { shouldValidate: true });
    setValue("password", password, { shouldValidate: true });
  };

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

            <div className="mt-6 rounded-2xl border border-[#EAEAE6] bg-[#F3F0EB]/80 p-4">
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#3E352B]">
                Demo Accounts (Click to Quick-Fill)
              </p>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => fillDemo("customer@shopping.com", "Customer@123456")}
                  className="rounded-xl border border-[#EAEAE6] bg-white px-3 py-2 text-left transition hover:border-[#1A1C1E]"
                >
                  <p className="text-[11px] font-semibold text-[#1A1C1E]">Customer Demo</p>
                  <p className="mt-0.5 text-[10px] text-[#52525B]">customer@shopping.com</p>
                  <p className="font-mono text-[10px] text-[#71717A]">Customer@123456</p>
                </button>
                <button
                  type="button"
                  onClick={() => fillDemo("admin@shopping.com", "Admin@123456")}
                  className="rounded-xl border border-[#EAEAE6] bg-white px-3 py-2 text-left transition hover:border-[#1A1C1E]"
                >
                  <p className="text-[11px] font-semibold text-[#1A1C1E]">Admin Demo</p>
                  <p className="mt-0.5 text-[10px] text-[#52525B]">admin@shopping.com</p>
                  <p className="font-mono text-[10px] text-[#71717A]">Admin@123456</p>
                </button>
              </div>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}
