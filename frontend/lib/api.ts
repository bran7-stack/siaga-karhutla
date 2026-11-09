import type {
  HotspotsResponse,
  NotificationsResponse,
  Severity,
  SensorsResponse,
  WeatherInfo,
} from "@/lib/types";

const API_URL = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"
).replace(/\/$/, "");

function extractError(payload: unknown): string | null {
  if (!payload || typeof payload !== "object") return null;
  const detail = (payload as { detail?: unknown }).detail;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    return detail
      .map((item) =>
        typeof item === "object" && item && "msg" in item
          ? String((item as { msg?: unknown }).msg ?? "")
          : "",
      )
      .filter(Boolean)
      .join(", ");
  }
  return null;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...init,
      cache: "no-store",
      headers: {
        "Content-Type": "application/json",
        ...(init?.headers ?? {}),
      },
    });
  } catch (error) {
    throw new Error(
      `Tidak dapat menghubungi backend (${API_URL}). Pastikan FastAPI berjalan.`,
      { cause: error },
    );
  }

  if (!response.ok) {
    let payload: unknown = null;
    try {
      payload = await response.json();
    } catch {
      // respons bukan JSON
    }
    const detail = extractError(payload);
    throw new Error(detail || `Request gagal (HTTP ${response.status}).`);
  }

  return (await response.json()) as T;
}

export interface NotificationQuery {
  limit?: number;
  severity?: Severity | null;
  unreadOnly?: boolean;
}

export const api = {
  sensors: () => request<SensorsResponse>("/api/sensors"),

  notifications: (query: NotificationQuery = {}) => {
    const params = new URLSearchParams();
    params.set("limit", String(query.limit ?? 100));
    if (query.severity) params.set("severity", query.severity);
    if (query.unreadOnly) params.set("unread_only", "true");
    return request<NotificationsResponse>(
      `/api/notifications?${params.toString()}`,
    );
  },

  markRead: (id: number) =>
    request<{ ok: boolean }>(`/api/notifications/${id}/read`, {
      method: "PATCH",
    }),

  markAllRead: () =>
    request<{ ok: boolean }>("/api/notifications/read-all", {
      method: "POST",
    }),

  hotspots: (days = 7) =>
    request<HotspotsResponse>(`/api/hotspots?days=${days}`),

  weather: (lat: number, lon: number) =>
    request<WeatherInfo>(
      `/api/weather?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(
        lon,
      )}`,
    ),
};
