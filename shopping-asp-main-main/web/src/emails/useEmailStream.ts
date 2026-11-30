"use client";

import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { accountApi } from "@/account/api";
import { EmailStatusEvent, useUiStore } from "@/shared/store";

export function useEmailStream() {
  const { setSseConnected, addEmailEvent } = useUiStore();

  const { data: user } = useQuery({
    queryKey: ["account", "me"],
    queryFn: accountApi.me,
    retry: false,
    staleTime: 60_000,
  });

  useEffect(() => {
    const emailQuery = user?.email ? `?email=${encodeURIComponent(user.email)}` : "";
    const source = new EventSource(`/api/v1/emails/stream${emailQuery}`);

    source.addEventListener("connected", (event) => {
      setSseConnected(true);
      try {
        const parsed = JSON.parse((event as MessageEvent).data) as EmailStatusEvent;
        addEmailEvent(parsed);
      } catch {
        // ignore parse errors
      }
    });

    source.addEventListener("email-status", (event) => {
      try {
        const parsed = JSON.parse((event as MessageEvent).data) as EmailStatusEvent;
        addEmailEvent(parsed);
      } catch {
        // ignore parse errors
      }
    });

    source.onerror = () => {
      setSseConnected(false);
    };

    return () => {
      source.close();
      setSseConnected(false);
    };
  }, [user?.email, setSseConnected, addEmailEvent]);
}
