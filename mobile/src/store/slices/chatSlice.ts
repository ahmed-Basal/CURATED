import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { ChatMessageDto } from "@/types/api";
import { clearAuth } from "./authSlice";

export type HubConnectionState = "disconnected" | "connecting" | "connected" | "reconnecting";

export interface ChatState {
  connectionState: HubConnectionState;
  messagesByConversation: Record<string, ChatMessageDto[]>;
  activeConversationUserId: string | null;
}

const initialState: ChatState = {
  connectionState: "disconnected",
  messagesByConversation: {},
  activeConversationUserId: null,
};

const chatSlice = createSlice({
  name: "chat",
  initialState,
  reducers: {
    setConnectionState(state, action: PayloadAction<HubConnectionState>) {
      state.connectionState = action.payload;
    },
    setActiveConversationUserId(state, action: PayloadAction<string | null>) {
      state.activeConversationUserId = action.payload;
    },
    hydrateConversation(
      state,
      action: PayloadAction<{ conversationUserId: string; messages: ChatMessageDto[] }>
    ) {
      const { conversationUserId, messages } = action.payload;
      state.messagesByConversation[conversationUserId] = messages;
    },
    receiveChatMessage(state, action: PayloadAction<ChatMessageDto>) {
      const msg = action.payload;
      const list = state.messagesByConversation[msg.conversationUserId] ?? [];
      if (!list.some((existing) => existing.id === msg.id)) {
        state.messagesByConversation[msg.conversationUserId] = [...list, msg];
      }
    },
    markConversationReadLocally(
      state,
      action: PayloadAction<{ conversationUserId: string; readerUserId: string }>
    ) {
      const { conversationUserId, readerUserId } = action.payload;
      const list = state.messagesByConversation[conversationUserId];
      if (!list) return;
      state.messagesByConversation[conversationUserId] = list.map((m) =>
        m.senderId !== readerUserId ? { ...m, isRead: true } : m
      );
    },
  },
  extraReducers: (builder) => {
    builder.addCase(clearAuth, () => initialState);
  },
});

export const {
  setConnectionState,
  setActiveConversationUserId,
  hydrateConversation,
  receiveChatMessage,
  markConversationReadLocally,
} = chatSlice.actions;

export const selectHubConnectionState = (state: { chat: ChatState }) => state.chat.connectionState;
export const selectActiveConversationUserId = (state: { chat: ChatState }) =>
  state.chat.activeConversationUserId;
export const selectMessagesForConversation =
  (conversationUserId: string | null) => (state: { chat: ChatState }) =>
    conversationUserId ? (state.chat.messagesByConversation[conversationUserId] ?? []) : [];

export default chatSlice.reducer;
