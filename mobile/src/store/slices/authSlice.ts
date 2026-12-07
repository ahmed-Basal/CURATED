import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { CurrentUser } from "@/types/api";

export interface AuthState {
  accessToken: string | null;
  refreshToken: string | null;
  refreshTokenExpiration: string | null;
  user: CurrentUser | null;
  hydrated: boolean;
}

const initialState: AuthState = {
  accessToken: null,
  refreshToken: null,
  refreshTokenExpiration: null,
  user: null,
  hydrated: false,
};

export interface SetCredentialsPayload {
  accessToken: string;
  refreshToken: string;
  refreshTokenExpiration?: string | null;
}

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    setCredentials(state, action: PayloadAction<SetCredentialsPayload>) {
      state.accessToken = action.payload.accessToken;
      state.refreshToken = action.payload.refreshToken;
      if (action.payload.refreshTokenExpiration !== undefined) {
        state.refreshTokenExpiration = action.payload.refreshTokenExpiration;
      }
    },
    setUser(state, action: PayloadAction<CurrentUser | null>) {
      state.user = action.payload;
    },
    markHydrated(state) {
      state.hydrated = true;
    },
    clearAuth(state) {
      state.accessToken = null;
      state.refreshToken = null;
      state.refreshTokenExpiration = null;
      state.user = null;
      state.hydrated = true;
    },
  },
});

export const { setCredentials, setUser, markHydrated, clearAuth } = authSlice.actions;

export const selectAccessToken = (state: { auth: AuthState }) => state.auth.accessToken;
export const selectRefreshToken = (state: { auth: AuthState }) => state.auth.refreshToken;
export const selectCurrentUser = (state: { auth: AuthState }) => state.auth.user;
export const selectAuthHydrated = (state: { auth: AuthState }) => state.auth.hydrated;
export const selectIsAuthenticated = (state: { auth: AuthState }) =>
  Boolean(state.auth.accessToken && state.auth.user);
export const selectIsHydratingSession = (state: { auth: AuthState }) =>
  !state.auth.hydrated || Boolean(state.auth.accessToken && !state.auth.user);
export const selectIsAdmin = (state: { auth: AuthState }) =>
  Boolean(state.auth.user?.roles?.some((r) => r.toLowerCase() === "admin"));

export default authSlice.reducer;
