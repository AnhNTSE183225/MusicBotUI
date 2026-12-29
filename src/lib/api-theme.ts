import { fetchApi, getApiBaseUrl } from "./api-client";

interface ThemeResponsePayload {
  theme?: string;
}

export async function fetchActiveTheme(): Promise<string | null> {
  const data = await fetchApi<ThemeResponsePayload>("/theme");
  return typeof data?.theme === "string" ? data.theme : null;
}

export async function updateGlobalTheme(theme: string): Promise<string> {
  const data = await fetchApi<ThemeResponsePayload>("/admin/theme", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ theme }),
  });
  return typeof data?.theme === "string" ? data.theme : theme;
}

export async function getThemeStreamUrl(): Promise<string> {
  const baseUrl = await getApiBaseUrl();
  return `${baseUrl}/theme/stream`;
}
