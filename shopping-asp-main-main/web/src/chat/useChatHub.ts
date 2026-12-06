"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import * as signalR from "@microsoft/signalr";
import { ChatMessageDto, SIGNALR_HUB_URL } from "@/chat/api";

export function useChatHub({
  enabled,
  onMessage,
}: {
  enabled: boolean;
  onMessage: (message: ChatMessageDto) => void;
}) {
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const connectionRef = useRef<signalR.HubConnection | null>(null);
  const onMessageRef = useRef(onMessage);
  onMessageRef.current = onMessage;

  useEffect(() => {
    if (!enabled) {
      setConnected(false);
      return;
    }

    let cancelled = false;
    const connection = new signalR.HubConnectionBuilder()
      .withUrl(SIGNALR_HUB_URL, {
        withCredentials: true,
        accessTokenFactory: async () => {
          try {
            const res = await fetch("/api/hub-token", { credentials: "include", cache: "no-store" });
            if (!res.ok) return "";
            const data = (await res.json()) as { token?: string | null };
            return data?.token ?? "";
          } catch {
            return "";
          }
        },
      })
      .withAutomaticReconnect()
      .configureLogging(signalR.LogLevel.Warning)
      .build();

    connection.on("ReceiveMessage", (dto: ChatMessageDto) => {
      onMessageRef.current(dto);
    });

    connection.onreconnected(() => {
      if (!cancelled) {
        setConnected(true);
        setError(null);
      }
    });

    connection.onreconnecting(() => {
      if (!cancelled) setConnected(false);
    });

    connection.onclose(() => {
      if (!cancelled) setConnected(false);
    });

    connection
      .start()
      .then(() => {
        if (!cancelled) {
          setConnected(true);
          setError(null);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setConnected(false);
          setError("Live chat connection unavailable.");
        }
      });

    connectionRef.current = connection;

    return () => {
      cancelled = true;
      connectionRef.current = null;
      connection.stop().catch(() => undefined);
    };
  }, [enabled]);

  const sendMessage = useCallback(async (content: string, targetUserId?: string) => {
    const conn = connectionRef.current;
    if (!conn || conn.state !== signalR.HubConnectionState.Connected) {
      throw new Error("Chat connection is not active yet.");
    }
    await conn.invoke("SendMessage", content, targetUserId ?? null);
  }, []);

  const markAsRead = useCallback(async (conversationUserId: string) => {
    const conn = connectionRef.current;
    if (!conn || conn.state !== signalR.HubConnectionState.Connected) return;
    await conn.invoke("MarkAsRead", conversationUserId);
  }, []);

  return { connected, error, sendMessage, markAsRead };
}
