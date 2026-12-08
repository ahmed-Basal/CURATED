export class ApiError extends Error {
  status: number;
  details?: Record<string, string[]>;

  constructor(status: number, message: string, details?: Record<string, string[]>) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

let refreshPromise: Promise<boolean> | null = null;

async function tryRefreshToken(): Promise<boolean> {
  if (!refreshPromise) {
    refreshPromise = fetch("/api/v1/auth/refresh-token", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    })
      .then((res) => res.ok)
      .catch(() => false)
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit & { skipAuthRefresh?: boolean } = {}
): Promise<T> {
  const { skipAuthRefresh, headers, body, ...rest } = options;
  const isFormData = typeof FormData !== "undefined" && body instanceof FormData;

  const requestHeaders = new Headers(headers);
  if (!isFormData && !requestHeaders.has("Content-Type") && body) {
    requestHeaders.set("Content-Type", "application/json");
  }

  const response = await fetch(path, {
    ...rest,
    body,
    headers: requestHeaders,
    credentials: "include",
  });

  if (response.status === 401 && !skipAuthRefresh && !path.includes("/auth/refresh-token")) {
    const refreshed = await tryRefreshToken();
    if (refreshed) {
      return apiFetch<T>(path, { ...options, skipAuthRefresh: true });
    }
  }

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    let details: Record<string, string[]> | undefined;

    try {
      const payload = await response.json();
      if (payload?.errors && typeof payload.errors === "object") {
        details = payload.errors;
        const firstKey = Object.keys(payload.errors)[0];
        if (firstKey && Array.isArray(payload.errors[firstKey]) && payload.errors[firstKey][0]) {
          message = payload.errors[firstKey][0];
        }
      } else if (payload?.message) {
        message = payload.message;
      } else if (payload?.detail) {
        message = payload.detail;
      } else if (payload?.title) {
        message = payload.title;
      }
    } catch {
      // keep generic status message
    }

    throw new ApiError(response.status, message, details);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const text = await response.text();
  if (!text) {
    return undefined as T;
  }

  return JSON.parse(text) as T;
}

export async function serverApiFetch<T>(path: string, fallback: T): Promise<T> {
  const apiOrigin = process.env.API_ORIGIN ?? "http://localhost:5239";
  try {
    const res = await fetch(`${apiOrigin}${path}`, {
      cache: "no-store",
    });
    if (!res.ok) return fallback;
    return (await res.json()) as T;
  } catch {
    return fallback;
  }
}

export function formatUsd(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
}
