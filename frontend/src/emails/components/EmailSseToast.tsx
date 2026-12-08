"use client";

import { useEffect } from "react";
import { X } from "lucide-react";
import { useUiStore } from "@/shared/store";

export function EmailSseToast() {
  const { activeToast, dismissToast } = useUiStore();

  useEffect(() => {
    if (!activeToast) return;
    const timer = setTimeout(() => dismissToast(), 5500);
    return () => clearTimeout(timer);
  }, [activeToast, dismissToast]);

  if (!activeToast) return null;

  const dotColor =
    activeToast.status === "sent"
      ? "bg-[#16A34A]"
      : activeToast.status === "failed"
        ? "bg-[#D14949]"
        : "bg-amber-400";

  const label =
    activeToast.status === "sent"
      ? "Sent"
      : activeToast.status === "failed"
        ? "Failed"
        : activeToast.status === "sending"
          ? "Sending..."
          : "Queued";

  return (
    <div className="fixed bottom-20 right-4 z-50 md:bottom-6 md:right-6">
      <div className="flex items-center gap-3 rounded-full bg-[#1A1C1E] px-4 py-2.5 text-xs font-medium text-white shadow-2xl">
        <span className={`h-2 w-2 shrink-0 rounded-full ${dotColor}`} />
        <span className="max-w-[260px] truncate">
          {activeToast.subject} — {label}
        </span>
        <button
          type="button"
          onClick={dismissToast}
          aria-label="Dismiss notification"
          className="rounded-full p-0.5 text-zinc-400 transition hover:text-white"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
