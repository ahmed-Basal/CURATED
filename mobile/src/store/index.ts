import { configureStore } from "@reduxjs/toolkit";
import { curatedApi } from "./api/curatedApi";
import authReducer from "./slices/authSlice";
import basketReducer from "./slices/basketSlice";
import chatReducer from "./slices/chatSlice";
import uiReducer from "./slices/uiSlice";

export function createAppStore() {
  return configureStore({
    reducer: {
      auth: authReducer,
      basket: basketReducer,
      chat: chatReducer,
      ui: uiReducer,
      [curatedApi.reducerPath]: curatedApi.reducer,
    },
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware({
        serializableCheck: false,
      }).concat(curatedApi.middleware),
  });
}

export const store = createAppStore();

export type AppStore = ReturnType<typeof createAppStore>;
export type RootState = ReturnType<AppStore["getState"]>;
export type AppDispatch = AppStore["dispatch"];
