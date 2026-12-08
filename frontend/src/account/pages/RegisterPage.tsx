"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation } from "@tanstack/react-query";
import { accountApi } from "@/account/api";
import { ApiError } from "@/shared/apiClient";
import { AppHeader } from "@/shared/ui/AppHeader";

const schema = z.object({
  displayName: z.string().min(2, "Display name is required").max(100),
  userName: z.string().min(3, "Username must be at least 3 chars").max(50),
  email: z.string().email("Valid email is required"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

type RegisterForm = z.infer<typeof schema>;

export function RegisterPage() {
  const router = useRouter();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterForm>({ resolver: zodResolver(schema) });

  const mutation = useMutation({
    mutationFn: accountApi.register,
    onSuccess: (_, variables) => {
      router.push(`/auth/activate?email=${encodeURIComponent(variables.email)}`);
    },
    onError: (err) => {
      setErrorMsg(err instanceof ApiError ? err.message : "Registration failed.");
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
                Join The
                <br />
                Atelier
              </p>
              <p className="mt-2 text-xs text-[#E7DED3]">
                Verification email is dispatched via Hangfire and streamed live over SSE.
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
            <h1 className="font-editorial text-3xl text-[#1A1C1E]">Create account</h1>
            <p className="mt-1 text-xs text-[#71717A]">
              Already registered?{" "}
              <Link href="/auth/login" className="font-semibold text-[#1A1C1E] underline">
                Sign in
              </Link>
            </p>

            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="text-[11px] font-medium text-[#52525B]">Display Name</label>
                <input
                  {...register("displayName")}
                  placeholder="Helena McNeil"
                  className="mt-1 h-11 w-full rounded-full border border-[#EAEAE6] bg-[#FAFAF8] px-4 text-xs"
                />
                {errors.displayName && (
                  <p className="mt-1 text-[11px] text-[#D14949]">{errors.displayName.message}</p>
                )}
              </div>

              <div>
                <label className="text-[11px] font-medium text-[#52525B]">Username</label>
                <input
                  {...register("userName")}
                  placeholder="helena"
                  className="mt-1 h-11 w-full rounded-full border border-[#EAEAE6] bg-[#FAFAF8] px-4 text-xs"
                />
                {errors.userName && (
                  <p className="mt-1 text-[11px] text-[#D14949]">{errors.userName.message}</p>
                )}
              </div>

              <div className="sm:col-span-2">
                <label className="text-[11px] font-medium text-[#52525B]">Email</label>
                <input
                  type="email"
                  {...register("email")}
                  placeholder="helena@example.com"
                  className="mt-1 h-11 w-full rounded-full border border-[#EAEAE6] bg-[#FAFAF8] px-4 text-xs"
                />
                {errors.email && <p className="mt-1 text-[11px] text-[#D14949]">{errors.email.message}</p>}
              </div>

              <div className="sm:col-span-2">
                <label className="text-[11px] font-medium text-[#52525B]">Password</label>
                <input
                  type="password"
                  {...register("password")}
                  placeholder="Min 6 characters"
                  className="mt-1 h-11 w-full rounded-full border border-[#EAEAE6] bg-[#FAFAF8] px-4 text-xs"
                />
                {errors.password && (
                  <p className="mt-1 text-[11px] text-[#D14949]">{errors.password.message}</p>
                )}
              </div>
            </div>

            {errorMsg && (
              <div className="mt-4 rounded-2xl bg-red-50 px-4 py-2.5 text-xs text-[#D14949]">
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={mutation.isPending}
              className="mt-6 h-11 w-full rounded-full bg-[#1A1C1E] text-xs font-semibold text-white transition hover:bg-black disabled:opacity-50"
            >
              {mutation.isPending ? "Creating account..." : "Create Account"}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
