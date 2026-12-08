import { Suspense } from "react";
import { ResetPasswordPage } from "@/account/pages/ResetPasswordPage";

export default function ResetPasswordRoutePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-sm text-[var(--ink-secondary)]">
          Loading password reset...
        </div>
      }
    >
      <ResetPasswordPage />
    </Suspense>
  );
}
