import * as signalR from "@microsoft/signalr";
import { SIGNALR_HUB_URL } from "@/config/env";
import { curatedApi } from "@/store/api/curatedApi";
import type { AppStore } from "@/store/index";
import { receiveChatMessage, setConnectionState } from "@/store/slices/chatSlice";
import type { ChatMessageDto } from "@/types/api";

class ChatHubService {
  private connection: signalR.HubConnection | null = null;
  private activeStore: AppStore | null = null;

  async connect(store: AppStore): Promise<void> {
    this.activeStore = store;
    const token = store.getState().auth.accessToken;
    if (!token) return;

    if (
      this.connection &&
      (this.connection.state === signalR.HubConnectionState.Connected ||
        this.connection.state === signalR.HubConnectionState.Connecting)
    ) {
      return;
    }

    store.dispatch(setConnectionState("connecting"));

    const connection = new signalR.HubConnectionBuilder()
      .withUrl(SIGNALR_HUB_URL, {
        // Exclude ServerSentEvents on React Native where EventSource is unavailable
        transport:
          signalR.HttpTransportType.WebSockets | signalR.HttpTransportType.LongPolling,
        accessTokenFactory: () => this.activeStore?.getState().auth.accessToken ?? "",
      })
      .withAutomaticReconnect([0, 2000, 5000, 10000])
      .configureLogging(signalR.LogLevel.Warning)
      .build();

    connection.on("ReceiveMessage", (dto: ChatMessageDto) => {
      this.activeStore?.dispatch(receiveChatMessage(dto));
      this.activeStore?.dispatch(curatedApi.util.invalidateTags(["Chat"]));
    });

    connection.onreconnecting(() => {
      this.activeStore?.dispatch(setConnectionState("reconnecting"));
    });

    connection.onreconnected(() => {
      this.activeStore?.dispatch(setConnectionState("connected"));
    });

    connection.onclose(() => {
      this.activeStore?.dispatch(setConnectionState("disconnected"));
    });

    this.connection = connection;

    try {
      await connection.start();
      store.dispatch(setConnectionState("connected"));
    } catch {
      store.dispatch(setConnectionState("disconnected"));
    }
  }

  async sendMessage(content: string, targetUserId?: string | null): Promise<void> {
    if (!this.connection || this.connection.state !== signalR.HubConnectionState.Connected) {
      throw new Error("Concierge chat is connecting. Please try again in a moment.");
    }
    await this.connection.invoke("SendMessage", content, targetUserId ?? null);
  }

  async markAsRead(conversationUserId: string): Promise<void> {
    if (!this.connection || this.connection.state !== signalR.HubConnectionState.Connected) {
      return;
    }
    await this.connection.invoke("MarkAsRead", conversationUserId);
  }

  async disconnect(): Promise<void> {
    if (this.connection) {
      try {
        await this.connection.stop();
      } catch {
        // ignore
      }
      this.connection = null;
    }
    this.activeStore?.dispatch(setConnectionState("disconnected"));
  }
}

export const chatHubService = new ChatHubService();
