import { fetchApi } from "@/lib/api";

export type YoutubeCookieHealthState = "missing" | "healthy" | "expiring_soon" | "expired";

export interface YoutubeCookieStatus {
  state: YoutubeCookieHealthState;
  cookie_count: number;
  updated_at: number | null;
  earliest_auth_expiry: number | null;
  last_error: string | null;
  last_error_at: number | null;
  last_verified_at: number | null;
}

export interface YoutubeCookiesStatusResponse {
  is_admin: boolean;
  status: YoutubeCookieStatus;
}

export interface YoutubeCookieActionResponse {
  verified?: boolean;
  message: string;
  status: YoutubeCookieStatus;
}

export async function getYoutubeCookiesStatus(): Promise<YoutubeCookiesStatusResponse> {
  return fetchApi<YoutubeCookiesStatusResponse>("/admin/youtube-cookies");
}

export async function uploadYoutubeCookies(
  content: string,
  verify = true,
): Promise<YoutubeCookieActionResponse> {
  return fetchApi<YoutubeCookieActionResponse>("/admin/youtube-cookies", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ content, verify }),
  });
}

export async function verifyYoutubeCookies(): Promise<YoutubeCookieActionResponse> {
  return fetchApi<YoutubeCookieActionResponse>("/admin/youtube-cookies/verify", {
    method: "POST",
  });
}

export async function deleteYoutubeCookies(): Promise<YoutubeCookieActionResponse> {
  return fetchApi<YoutubeCookieActionResponse>("/admin/youtube-cookies", {
    method: "DELETE",
  });
}
