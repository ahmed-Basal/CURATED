import { apiFetch } from "@/shared/apiClient";

export interface ChatMessageDto {
  id: number;
  conversationUserId: string;
  senderId: string;
  senderName: string;
  senderRole: string;
  content: string;
  sentAt: string;
  isRead: boolean;
}

export interface ChatConversationDto {
  userId: string;
  displayName: string;
  email: string;
  lastMessage: string;
  lastSentAt: string;
  unreadCount: number;
}

export const SIGNALR_HUB_URL = `${
  process.env.NEXT_PUBLIC_API_PUBLIC_URL ?? "http://localhost:8081"
}/hubs/chat`;

export const chatApi = {
  messages: (userId?: string) =>
    apiFetch<ChatMessageDto[]>(
      userId
        ? `/api/v1/chat/messages?userId=${encodeURIComponent(userId)}`
        : "/api/v1/chat/messages"
    ),
  conversations: () => apiFetch<ChatConversationDto[]>("/api/v1/chat/conversations"),
};
