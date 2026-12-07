import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { EmailStatusEvent } from "@/types/api";

export type SortOption = "" | "priceAsc" | "priceDesc" | "nameAsc";

export interface ToastMessage {
  id: number;
  message: string;
  tone: "neutral" | "success" | "error";
}

export interface UiState {
  search: string;
  categoryId: number | null;
  inStockOnly: boolean;
  sort: SortOption;
  pageNumber: number;
  isBagDrawerOpen: boolean;
  toast: ToastMessage | null;
  emailEvents: EmailStatusEvent[];
}

const initialState: UiState = {
  search: "",
  categoryId: null,
  inStockOnly: false,
  sort: "",
  pageNumber: 1,
  isBagDrawerOpen: false,
  toast: null,
  emailEvents: [],
};

const uiSlice = createSlice({
  name: "ui",
  initialState,
  reducers: {
    setSearch(state, action: PayloadAction<string>) {
      state.search = action.payload;
      state.pageNumber = 1;
    },
    setCategoryId(state, action: PayloadAction<number | null>) {
      state.categoryId = action.payload;
      state.pageNumber = 1;
    },
    toggleInStockOnly(state) {
      state.inStockOnly = !state.inStockOnly;
      state.pageNumber = 1;
    },
    setSort(state, action: PayloadAction<SortOption>) {
      state.sort = action.payload;
      state.pageNumber = 1;
    },
    setPageNumber(state, action: PayloadAction<number>) {
      state.pageNumber = Math.max(1, action.payload);
    },
    resetFilters(state) {
      state.search = "";
      state.categoryId = null;
      state.inStockOnly = false;
      state.sort = "";
      state.pageNumber = 1;
    },
    openBagDrawer(state) {
      state.isBagDrawerOpen = true;
    },
    closeBagDrawer(state) {
      state.isBagDrawerOpen = false;
    },
    showToast(
      state,
      action: PayloadAction<{ message: string; tone?: "neutral" | "success" | "error" }>
    ) {
      state.toast = {
        id: Date.now(),
        message: action.payload.message,
        tone: action.payload.tone ?? "neutral",
      };
    },
    dismissToast(state) {
      state.toast = null;
    },
    pushEmailEvent(state, action: PayloadAction<EmailStatusEvent>) {
      state.emailEvents = [action.payload, ...state.emailEvents].slice(0, 40);
    },
    clearEmailEvents(state) {
      state.emailEvents = [];
    },
  },
});

export const {
  setSearch,
  setCategoryId,
  toggleInStockOnly,
  setSort,
  setPageNumber,
  resetFilters,
  openBagDrawer,
  closeBagDrawer,
  showToast,
  dismissToast,
  pushEmailEvent,
  clearEmailEvents,
} = uiSlice.actions;

export const selectFilters = (state: { ui: UiState }) => ({
  search: state.ui.search,
  categoryId: state.ui.categoryId,
  inStockOnly: state.ui.inStockOnly,
  sort: state.ui.sort,
  pageNumber: state.ui.pageNumber,
});
export const selectIsBagDrawerOpen = (state: { ui: UiState }) => state.ui.isBagDrawerOpen;
export const selectToast = (state: { ui: UiState }) => state.ui.toast;
export const selectEmailEvents = (state: { ui: UiState }) => state.ui.emailEvents;

export default uiSlice.reducer;
