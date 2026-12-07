export const API_BASE_URL = (
  process.env.EXPO_PUBLIC_API_URL ?? "https://curated-egypt-api.azurewebsites.net"
).replace(/\/+$/, "");

export const SIGNALR_HUB_URL = `${API_BASE_URL}/hubs/chat`;

export function resolveImageUrl(path?: string | null): string {
  if (!path) {
    return `${API_BASE_URL}/images/products/merino-turtleneck.jpg`;
  }
  if (/^https?:\/\//i.test(path)) {
    return path;
  }
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${API_BASE_URL}${normalized}`;
}

export function formatUsd(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatShortDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return iso;
  }
}

export function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}
