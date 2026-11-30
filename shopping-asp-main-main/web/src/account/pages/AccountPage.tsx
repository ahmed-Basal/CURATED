"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { LogOut, Package, ShieldCheck } from "lucide-react";
import { AddressDto, accountApi } from "@/account/api";
import { ApiError } from "@/shared/apiClient";
import { AppFooter } from "@/shared/ui/AppFooter";
import { AppHeader } from "@/shared/ui/AppHeader";

export function AccountPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [addressMsg, setAddressMsg] = useState<string | null>(null);
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [passwordMsg, setPasswordMsg] = useState<string | null>(null);

  const { data: user, isLoading } = useQuery({
    queryKey: ["account", "me"],
    queryFn: accountApi.me,
    retry: false,
  });

  const { register, handleSubmit, reset } = useForm<AddressDto>();

  useEffect(() => {
    if (user?.address) {
      reset(user.address);
    }
  }, [user?.address, reset]);

  const addressMutation = useMutation({
    mutationFn: accountApi.updateAddress,
    onSuccess: (res) => {
      setAddressMsg(res.message);
      queryClient.invalidateQueries({ queryKey: ["account", "me"] });
    },
    onError: (err) => setAddressMsg(err instanceof ApiError ? err.message : "Update failed."),
  });

  const passwordMutation = useMutation({
    mutationFn: () =>
      accountApi.changePassword({
        email: user?.email ?? "",
        oldPassword,
        newPassword,
      }),
    onSuccess: (res) => {
      setPasswordMsg(res.message);
      setOldPassword("");
      setNewPassword("");
    },
    onError: (err) => setPasswordMsg(err instanceof ApiError ? err.message : "Failed."),
  });

  const logoutMutation = useMutation({
    mutationFn: accountApi.logout,
    onSettled: () => {
      queryClient.clear();
      router.push("/");
    },
  });

  return (
    <div className="min-h-screen bg-white pb-20 md:pb-0">
      <AppHeader />

      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
        {isLoading ? (
          <p className="text-xs text-[#71717A]">Loading profile...</p>
        ) : !user ? (
          <div className="rounded-3xl border border-[#EAEAE6] bg-[#FAFAF8] p-10 text-center">
            <h1 className="font-editorial text-3xl text-[#1A1C1E]">Account</h1>
            <p className="mt-2 text-sm text-[#52525B]">
              Sign in to manage your profile and saved address, or create a new account.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/auth/login?next=/account"
                className="inline-block rounded-full bg-[#1A1C1E] px-6 py-2.5 text-xs font-semibold text-white"
              >
                Sign in
              </Link>
              <Link
                href="/auth/register"
                className="inline-block rounded-full border border-[#1A1C1E] bg-white px-6 py-2.5 text-xs font-semibold text-[#1A1C1E] transition hover:bg-[#F3F0EB]"
              >
                Sign up
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-8">
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-[#EAEAE6] bg-[#FAFAF8] p-6">
              <div className="flex items-center gap-4">
                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#3E352B] font-editorial text-2xl text-white">
                  {user.displayName.slice(0, 1).toUpperCase()}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h1 className="font-editorial text-2xl text-[#1A1C1E]">{user.displayName}</h1>
                    {user.roles.map((r) => (
                      <span
                        key={r}
                        className="rounded-full bg-[#1A1C1E] px-2.5 py-0.5 text-[10px] font-semibold text-white"
                      >
                        {r}
                      </span>
                    ))}
                  </div>
                  <p className="text-xs text-[#71717A]">
                    {user.email} · @{user.userName}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href="/orders"
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#EAEAE6] bg-white px-4 text-xs font-medium text-[#1A1C1E] hover:bg-[#F3F0EB]"
                >
                  <Package className="h-3.5 w-3.5" /> Your Orders
                </Link>
                {user.roles.includes("Admin") && (
                  <Link
                    href="/admin"
                    className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#1A1C1E] px-4 text-xs font-semibold text-white"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" /> Admin Dashboard
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => logoutMutation.mutate()}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#EAEAE6] bg-white px-4 text-xs font-medium text-[#D14949] hover:bg-red-50"
                >
                  <LogOut className="h-3.5 w-3.5" /> Sign out
                </button>
              </div>
            </div>

            <div className="grid gap-8 md:grid-cols-2">
              <form
                onSubmit={handleSubmit((data) => addressMutation.mutate(data))}
                className="rounded-3xl border border-[#EAEAE6] bg-white p-6"
              >
                <h2 className="text-sm font-semibold text-[#1A1C1E]">Saved Shipping Address</h2>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <input
                    {...register("firstName", { required: true })}
                    placeholder="First Name"
                    className="h-10 rounded-full border border-[#EAEAE6] bg-[#FAFAF8] px-4 text-xs"
                  />
                  <input
                    {...register("lastName", { required: true })}
                    placeholder="Last Name"
                    className="h-10 rounded-full border border-[#EAEAE6] bg-[#FAFAF8] px-4 text-xs"
                  />
                  <input
                    {...register("street", { required: true })}
                    placeholder="Street"
                    className="h-10 rounded-full border border-[#EAEAE6] bg-[#FAFAF8] px-4 text-xs sm:col-span-2"
                  />
                  <input
                    {...register("city", { required: true })}
                    placeholder="City"
                    className="h-10 rounded-full border border-[#EAEAE6] bg-[#FAFAF8] px-4 text-xs"
                  />
                  <input
                    {...register("state", { required: true })}
                    placeholder="State"
                    className="h-10 rounded-full border border-[#EAEAE6] bg-[#FAFAF8] px-4 text-xs"
                  />
                  <input
                    {...register("zipCode", { required: true })}
                    placeholder="Zip Code"
                    className="h-10 rounded-full border border-[#EAEAE6] bg-[#FAFAF8] px-4 text-xs sm:col-span-2"
                  />
                </div>
                {addressMsg && <p className="mt-3 text-xs text-[#16A34A]">{addressMsg}</p>}
                <button
                  type="submit"
                  disabled={addressMutation.isPending}
                  className="mt-4 h-10 rounded-full bg-[#1A1C1E] px-6 text-xs font-semibold text-white"
                >
                  Save Address
                </button>
              </form>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  passwordMutation.mutate();
                }}
                className="rounded-3xl border border-[#EAEAE6] bg-white p-6"
              >
                <h2 className="text-sm font-semibold text-[#1A1C1E]">Change Password</h2>
                <div className="mt-4 space-y-3">
                  <input
                    type="password"
                    required
                    value={oldPassword}
                    onChange={(e) => setOldPassword(e.target.value)}
                    placeholder="Current Password"
                    className="h-10 w-full rounded-full border border-[#EAEAE6] bg-[#FAFAF8] px-4 text-xs"
                  />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="New Password"
                    className="h-10 w-full rounded-full border border-[#EAEAE6] bg-[#FAFAF8] px-4 text-xs"
                  />
                </div>
                {passwordMsg && <p className="mt-3 text-xs text-[#16A34A]">{passwordMsg}</p>}
                <button
                  type="submit"
                  disabled={passwordMutation.isPending}
                  className="mt-4 h-10 rounded-full bg-[#1A1C1E] px-6 text-xs font-semibold text-white"
                >
                  Update Password
                </button>
              </form>
            </div>
          </div>
        )}
      </main>

      <AppFooter />
    </div>
  );
}
