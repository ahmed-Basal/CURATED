import { Suspense } from "react";
import { ActivateEmailPage } from "@/account/pages/ActivateEmailPage";

export default function ActivateRoutePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-sm text-[var(--ink-secondary)]">
          Verifying email...
        </div>
      }
    >
      <ActivateEmailPage />
    </Suspense>
  );
}
