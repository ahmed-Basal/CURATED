"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { MessageCircle, Send, X } from "lucide-react";
import { accountApi } from "@/account/api";
import { ChatMessageDto, chatApi } from "@/chat/api";
import { useChatHub } from "@/chat/useChatHub";

export function CustomerChatWidget() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<ChatMessageDto[]>([]);
  const [sendErr, setSendErr] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const { data: user } = useQuery({
    queryKey: ["account", "me"],
    queryFn: accountApi.me,
    retry: false,
    staleTime: 60_000,
  });

  const isAdminOnAdminPage = Boolean(user?.roles.includes("Admin") && pathname?.startsWith("/admin"));

  const { data: history } = useQuery({
    queryKey: ["chat", "messages", user?.id],
    queryFn: () => chatApi.messages(),
    enabled: Boolean(user && open && !isAdminOnAdminPage),
    staleTime: 10_000,
  });

  useEffect(() => {
    if (history) {
      setMessages(history);
    }
  }, [history]);

  const handleIncoming = useCallback((msg: ChatMessageDto) => {
    setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
  }, []);

  const { connected, sendMessage, markAsRead } = useChatHub({
    enabled: Boolean(user && open && !isAdminOnAdminPage),
    onMessage: handleIncoming,
  });

  useEffect(() => {
    if (open && user?.id && connected) {
      markAsRead(user.id).catch(() => undefined);
    }
  }, [open, user?.id, connected, markAsRead]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, open]);

  if (isAdminOnAdminPage) return null;

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed) return;
    setSendErr(null);
    try {
      await sendMessage(trimmed);
      setInput("");
    } catch (err) {
      setSendErr(err instanceof Error ? err.message : "Could not send message.");
    }
  };

  return (
    <div className="fixed bottom-20 right-4 z-50 md:bottom-6 md:right-6">
      {open ? (
        <div className="flex h-[430px] w-[330px] flex-col overflow-hidden rounded-3xl border border-[#EAEAE6] bg-white shadow-2xl sm:w-[360px]">
          <div className="flex items-center justify-between border-b border-[#EAEAE6] bg-[#1A1C1E] px-5 py-3.5 text-white">
            <div>
              <p className="font-editorial text-base tracking-[0.08em]">ATELIER CONCIERGE</p>
              <p className="text-[10px] text-zinc-300">
                {user
                  ? connected
                    ? "SignalR Live · Connected"
                    : "Connecting..."
                  : "Sign in to chat live"}
              </p>
            </div>
            <button
              type="button"
              aria-label="Close chat"
              onClick={() => setOpen(false)}
              className="rounded-full p-1 text-zinc-300 hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {!user ? (
            <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
              <MessageCircle className="h-8 w-8 text-[#B29F8B]" />
              <p className="mt-3 text-sm font-medium text-[#1A1C1E]">
                Direct styling & order assistance
              </p>
              <p className="mt-1 text-xs text-[#71717A]">
                Sign in or create an account to start a live SignalR chat with our atelier team.
              </p>
              <div className="mt-5 flex items-center gap-2">
                <Link
                  href={`/auth/login?next=${encodeURIComponent(pathname || "/")}`}
                  onClick={() => setOpen(false)}
                  className="rounded-full border border-[#EAEAE6] px-4 py-2 text-xs font-semibold text-[#1A1C1E] hover:bg-[#F3F0EB]"
                >
                  Sign in
                </Link>
                <Link
                  href="/auth/register"
                  onClick={() => setOpen(false)}
                  className="rounded-full bg-[#1A1C1E] px-4 py-2 text-xs font-semibold text-white"
                >
                  Sign up
                </Link>
              </div>
            </div>
          ) : (
            <>
              <div className="flex-1 space-y-2.5 overflow-y-auto bg-[#FAFAF8] p-4">
                {messages.length === 0 ? (
                  <p className="py-12 text-center text-xs text-[#71717A]">
                    Ask us about sizing, fabrics, coupons, or your order.
                  </p>
                ) : (
                  messages.map((m) => {
                    const isMine = m.senderId === user.id;
                    return (
                      <div
                        key={m.id}
                        className={`flex flex-col ${isMine ? "items-end" : "items-start"}`}
                      >
                        <div
                          className={`max-w-[82%] rounded-2xl px-3.5 py-2 text-xs ${
                            isMine
                              ? "bg-[#1A1C1E] text-white"
                              : "border border-[#EAEAE6] bg-white text-[#1A1C1E]"
                          }`}
                        >
                          <p className="leading-relaxed">{m.content}</p>
                        </div>
                        <span className="mt-0.5 text-[10px] text-[#71717A]">
                          {m.senderName} ·{" "}
                          {new Date(m.sentAt).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>
                    );
                  })
                )}
                <div ref={bottomRef} />
              </div>

              {sendErr && (
                <p className="border-t border-[#EAEAE6] bg-red-50 px-4 py-1.5 text-[11px] text-[#D14949]">
                  {sendErr}
                </p>
              )}

              <form
                onSubmit={handleSend}
                className="flex items-center gap-2 border-t border-[#EAEAE6] bg-white p-3"
              >
                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Write a message..."
                  className="h-9 flex-1 rounded-full border border-[#EAEAE6] bg-[#FAFAF8] px-3.5 text-xs focus:border-[#1A1C1E] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!connected || !input.trim()}
                  aria-label="Send message"
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-[#1A1C1E] text-white transition hover:bg-black disabled:opacity-40"
                >
                  <Send className="h-3.5 w-3.5" />
                </button>
              </form>
            </>
          )}
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex h-11 items-center gap-2 rounded-full bg-[#1A1C1E] px-4 text-xs font-semibold text-white shadow-lg transition hover:bg-black"
        >
          <MessageCircle className="h-4 w-4" />
          <span>Atelier Chat</span>
        </button>
      )}
    </div>
  );
}
