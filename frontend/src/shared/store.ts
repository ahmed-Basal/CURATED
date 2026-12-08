import { create } from "zustand";

export interface EmailStatusEvent {
  jobId: string;
  to: string;
  subject: string;
  status: "connected" | "queued" | "sending" | "sent" | "failed";
  message?: string | null;
  timestampUtc: string;
}

interface UiState {
  basketOpen: boolean;
  openBasket: () => void;
  closeBasket: () => void;

  sseConnected: boolean;
  setSseConnected: (connected: boolean) => void;

  emailEvents: EmailStatusEvent[];
  activeToast: EmailStatusEvent | null;
  addEmailEvent: (event: EmailStatusEvent) => void;
  showToast: (event: EmailStatusEvent) => void;
  dismissToast: () => void;
}

export const useUiStore = create<UiState>((set) => ({
  basketOpen: false,
  openBasket: () => set({ basketOpen: true }),
  closeBasket: () => set({ basketOpen: false }),

  sseConnected: false,
  setSseConnected: (connected) => set({ sseConnected: connected }),

  emailEvents: [],
  activeToast: null,
  addEmailEvent: (event) =>
    set((state) => ({
      emailEvents: [event, ...state.emailEvents].slice(0, 25),
      activeToast: event.status === "connected" ? state.activeToast : event,
    })),
  showToast: (event) => set({ activeToast: event }),
  dismissToast: () => set({ activeToast: null }),
}));
