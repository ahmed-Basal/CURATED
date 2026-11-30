import { Suspense } from "react";
import { LoginPage } from "@/account/pages/LoginPage";

export default function LoginRoutePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-sm text-[var(--ink-secondary)]">
          Loading sign in...
        </div>
      }
    >
      <LoginPage />
    </Suspense>
  );
}
