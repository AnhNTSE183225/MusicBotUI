import { load } from "js-yaml";

let API_URL = "";
let LOGIN_URL = "";

interface AppYamlConfig {
  api_url: string;
}

function parseAppYamlConfig(raw: unknown): AppYamlConfig | null {
  if (typeof raw !== "object" || raw === null || !("api_url" in raw)) {
    return null;
  }
  const candidate = Reflect.get(raw, "api_url");
  if (typeof candidate !== "string" || candidate.trim() === "") {
    return null;
  }
  return { api_url: candidate };
}

function normalizeRequestHeaders(headersInit?: HeadersInit): Record<string, string> {
  const out: Record<string, string> = {};
  if (!headersInit) return out;
  if (headersInit instanceof Headers) {
    headersInit.forEach((value, key) => {
      out[key] = value;
    });
    return out;
  }
  if (Array.isArray(headersInit)) {
    for (const [key, value] of headersInit) {
      out[key] = value;
    }
    return out;
  }
  return { ...headersInit };
}

async function initConfig(): Promise<void> {
  if (API_URL) return;
  try {
    const activeProfile = (import.meta.env["PROFILE"] || import.meta.env["VITE_PROFILE"] || "DEV")
      .trim()
      .toUpperCase();
    const configFile = activeProfile === "PROD" ? "/config.prod.yaml" : "/config.dev.yaml";

    const configRes = await fetch(configFile);
    if (!configRes.ok) {
      throw new Error(`Failed to load ${configFile}: ${configRes.statusText}`);
    }

    const yamlText = await configRes.text();
    const config = parseAppYamlConfig(load(yamlText));

    if (!config) {
      throw new Error(`api_url not found in ${configFile}`);
    }

    const baseUrl = config.api_url;
    API_URL = baseUrl + "/api";
    LOGIN_URL = baseUrl + "/login";
  } catch (e) {
    console.error("Failed to load configuration", e);
    throw e;
  }
}

export function getLoginUrl(): string {
  return LOGIN_URL;
}

export async function getApiBaseUrl(): Promise<string> {
  await initConfig();
  return API_URL;
}

async function fetchWithRetry(
  url: string,
  options: RequestInit,
  maxAttempts: number,
): Promise<Response> {
  let lastErr: unknown = null;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fetch(url, options);
    } catch (err) {
      lastErr = err;
      if (attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, attempt * 250));
      }
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error("Network request failed");
}

async function extractApiErrorMessage(res: Response): Promise<string> {
  try {
    const data: unknown = await res.json();
    if (typeof data === "object" && data !== null && "detail" in data) {
      const detail = Reflect.get(data, "detail");
      if (detail !== undefined && detail !== null) {
        return typeof detail === "string" ? detail : JSON.stringify(detail);
      }
    }
  } catch {
    const body = await res.text().catch(() => "");
    if (body) return body;
  }
  return `API error: ${res.status}`;
}

export async function fetchApi<T = unknown>(
  endpoint: string,
  options: RequestInit = {},
): Promise<T> {
  await initConfig();
  const token = localStorage.getItem("auth_token");

  const headers = normalizeRequestHeaders(options.headers);
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const requestOptions: RequestInit = { ...options, headers };
  const isGet = !requestOptions.method || requestOptions.method.toUpperCase() === "GET";
  const res = await fetchWithRetry(`${API_URL}${endpoint}`, requestOptions, isGet ? 3 : 1);

  if (res.status === 401) {
    throw new Error("Unauthorized");
  }
  if (!res.ok) {
    throw new Error(await extractApiErrorMessage(res));
  }
  const parsed: T = await res.json();
  return parsed;
}
