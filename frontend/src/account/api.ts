import { apiFetch } from "@/shared/apiClient";

export interface AddressDto {
  firstName: string;
  lastName: string;
  street: string;
  city: string;
  state: string;
  zipCode: string;
}

export interface CurrentUser {
  id: string;
  email: string;
  userName: string;
  displayName: string;
  roles: string[];
  address?: AddressDto | null;
}

export interface AuthResponse {
  isAuthenticated: boolean;
  message: string;
  token?: string | null;
  refreshToken?: string | null;
  refreshTokenExpiration?: string | null;
}

export interface AdminUserDto {
  id: string;
  userName: string;
  displayName: string;
  email: string;
  emailConfirmed: boolean;
  roles: string[];
  ordersCount: number;
  favoritesCount: number;
}

export const accountApi = {
  me: () => apiFetch<CurrentUser>("/api/v1/account/me", { skipAuthRefresh: false }),
  login: (payload: { email: string; password: string }) =>
    apiFetch<AuthResponse>("/api/v1/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
      skipAuthRefresh: true,
    }),
  register: (payload: {
    email: string;
    userName: string;
    displayName: string;
    password: string;
  }) =>
    apiFetch<{ message: string; emailTrackingId: string }>("/api/v1/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
      skipAuthRefresh: true,
    }),
  activateEmail: (email: string, code: string) =>
    apiFetch<{ statusCode: number; message: string; token?: string | null; refreshToken?: string | null }>(
      "/api/v1/auth/activate-email",
      {
        method: "POST",
        body: JSON.stringify({ email, code }),
        skipAuthRefresh: true,
      }
    ),
  resendVerification: (email: string) =>
    apiFetch<{ message: string; emailTrackingId: string }>("/api/v1/auth/resend-verification", {
      method: "POST",
      body: JSON.stringify({ email }),
      skipAuthRefresh: true,
    }),
  forgotPassword: (email: string) =>
    apiFetch<{ message: string; emailTrackingId?: string | null }>(
      "/api/v1/auth/forgot-password",
      {
        method: "POST",
        body: JSON.stringify({ email }),
        skipAuthRefresh: true,
      }
    ),
  resetPassword: (payload: { email: string; code: string; newPassword: string }) =>
    apiFetch<{ statusCode: number; message: string }>("/api/v1/auth/reset-password", {
      method: "POST",
      body: JSON.stringify(payload),
      skipAuthRefresh: true,
    }),
  changePassword: (payload: { email: string; oldPassword: string; newPassword: string }) =>
    apiFetch<{ statusCode: number; message: string }>("/api/v1/auth/change-password", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateAddress: (payload: AddressDto) =>
    apiFetch<{ statusCode: number; message: string }>("/api/v1/account/address", {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  logout: () =>
    apiFetch<{ statusCode: number; message: string }>("/api/v1/auth/revoke-token", {
      method: "POST",
      body: JSON.stringify({}),
      skipAuthRefresh: true,
    }),
};

export const adminUsersApi = {
  list: () => apiFetch<AdminUserDto[]>("/api/v1/admin/users"),
  updateRole: (userId: string, role: "Admin" | "Customer") =>
    apiFetch<{ statusCode: number; message: string }>(`/api/v1/admin/users/${userId}/role`, {
      method: "PUT",
      body: JSON.stringify({ role }),
    }),
};
