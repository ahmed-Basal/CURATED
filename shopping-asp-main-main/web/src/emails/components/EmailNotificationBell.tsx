"use client";

import { useState } from "react";
import { Bell, CheckCircle2, Clock, Loader2, XCircle } from "lucide-react";
import { useUiStore } from "@/shared/store";

export function EmailNotificationBell() {
  const [open, setOpen] = useState(false);
  const { sseConnected, emailEvents } = useUiStore();
  const visibleEvents = emailEvents.filter((e) => e.status !== "connected");

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Live Email Notifications"
        className="relative flex h-9 w-9 items-center justify-center rounded-full border border-[#EAEAE6] bg-white text-[#1A1C1E] transition hover:bg-[#F3F0EB]"
      >
        <Bell className="h-4 w-4" />
        <span
          title={sseConnected ? "SSE Connected" : "SSE Connecting"}
          className={`absolute right-1.5 top-1.5 h-2 w-2 rounded-full ring-2 ring-white ${
            sseConnected ? "bg-[#16A34A]" : "bg-amber-400"
          }`}
        />
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-80 rounded-2xl border border-[#EAEAE6] bg-white p-4 shadow-xl">
          <div className="mb-3 flex items-center justify-between border-b border-[#EAEAE6] pb-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#1A1C1E]">
              Live Email SSE
            </span>
            <span className="flex items-center gap-1.5 text-[11px] font-medium text-[#52525B]">
              <span
                className={`h-2 w-2 rounded-full ${
                  sseConnected ? "bg-[#16A34A]" : "bg-amber-400"
                }`}
              />
              {sseConnected ? "Connected" : "Reconnecting"}
            </span>
          </div>

          {visibleEvents.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#71717A]">
              No email events yet. Register, subscribe, or place an order to watch live Hangfire updates.
            </p>
          ) : (
            <ul className="max-h-72 space-y-2 overflow-y-auto">
              {visibleEvents.map((evt, idx) => (
                <li
                  key={`${evt.jobId}-${evt.status}-${idx}`}
                  className="rounded-xl border border-[#EAEAE6] bg-[#FAFAF8] p-2.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-medium text-[#1A1C1E]">{evt.subject}</span>
                    <StatusPill status={evt.status} />
                  </div>
                  <p className="mt-1 truncate text-[11px] text-[#52525B]">{evt.to}</p>
                  {evt.message && (
                    <p className="mt-0.5 line-clamp-2 text-[11px] text-[#71717A]">{evt.message}</p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function StatusPill({ status }: { status: string }) {
  if (status === "sent") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
        <CheckCircle2 className="h-3 w-3" /> Sent
      </span>
    );
  }
  if (status === "failed") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-semibold text-[#D14949]">
        <XCircle className="h-3 w-3" /> Failed
      </span>
    );
  }
  if (status === "sending") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
        <Loader2 className="h-3 w-3 animate-spin" /> Sending
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-semibold text-[#52525B]">
      <Clock className="h-3 w-3" /> Queued
    </span>
  );
}
