import { apiFetch } from "@/shared/apiClient";

export const emailsApi = {
  send: (payload: { to: string; subject: string; htmlBody: string }) =>
    apiFetch<{ trackingId: string; status: string; to: string; subject: string }>(
      "/api/v1/emails/send",
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    ),
  subscribe: (email: string) =>
    apiFetch<{ trackingId: string; status: string; email: string }>(
      "/api/v1/emails/subscribe",
      {
        method: "POST",
        body: JSON.stringify({ email }),
      }
    ),
};
