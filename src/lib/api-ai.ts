import { fetchApi } from "./api-client";
import type { ControlActionResponse } from "./api-playback";

/** A single AI-suggested song returned from the suggest endpoint. */
export interface AISong {
  title: string;
  artist: string;
  duration: number;
  url: string;
  thumbnail: string;
}

/** Configuration stored server-side for a guild's AI Auto-Queue daemon. */
export interface AIAutoQueueConfig {
  enabled: boolean;
  prompt: string;
  count: number;
  threshold: number;
  set_by_name?: string | null;
  set_by_avatar?: string | null;
}

export async function aiSuggest(
  guildId: string,
  prompt: string,
  count = 5,
): Promise<{ songs: AISong[]; prompt: string }> {
  return await fetchApi<{ songs: AISong[]; prompt: string }>(`/ai/${guildId}/suggest`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prompt, count }),
  });
}

export async function aiConfirmSong(
  guildId: string,
  songOrUrl: AISong | string,
): Promise<ControlActionResponse> {
  const payload =
    typeof songOrUrl === "string"
      ? { url: songOrUrl }
      : {
          url: songOrUrl.url,
          title: songOrUrl.title,
          artist: songOrUrl.artist,
          thumbnail: songOrUrl.thumbnail,
          duration: songOrUrl.duration,
        };
  return await fetchApi<ControlActionResponse>(`/ai/${guildId}/confirm`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export async function aiConfirmBatch(
  guildId: string,
  songs: AISong[],
): Promise<ControlActionResponse> {
  const payload = {
    songs: songs.map((s) => ({
      url: s.url,
      title: s.title,
      artist: s.artist,
      thumbnail: s.thumbnail,
      duration: s.duration,
    })),
  };
  return await fetchApi<ControlActionResponse>(`/ai/${guildId}/confirm_batch`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export async function getAIAutoQueue(guildId: string): Promise<AIAutoQueueConfig> {
  return await fetchApi<AIAutoQueueConfig>(`/ai/${guildId}/autoqueue`);
}

export async function setAIAutoQueue(
  guildId: string,
  cfg: AIAutoQueueConfig,
): Promise<{ status: string; config?: AIAutoQueueConfig }> {
  return await fetchApi<{ status: string; config?: AIAutoQueueConfig }>(
    `/ai/${guildId}/autoqueue`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(cfg),
    },
  );
}

interface GeminiKeyMetadata {
  id: number;
  masked_key: string;
  added_by_user_id: string;
  added_by_username: string;
  added_by_avatar: string | null;
  added_at: number;
}

interface GeminiKeyHealth {
  is_active: boolean;
  status: "healthy" | "quota_exceeded" | "invalid";
  status_message: string;
  cooldown_remaining_seconds: number;
  total_uses: number;
  last_used_at: number;
}

export type GeminiKeyInfo = GeminiKeyMetadata & GeminiKeyHealth;

export interface GeminiKeysResponse {
  keys: GeminiKeyInfo[];
  total_active: number;
  total_keys: number;
  is_admin: boolean;
}

export async function getGeminiKeys(): Promise<GeminiKeysResponse> {
  return await fetchApi<GeminiKeysResponse>("/ai/keys");
}

export async function contributeGeminiKey(
  apiKey: string,
): Promise<{ status: string; message: string }> {
  return await fetchApi<{ status: string; message: string }>("/ai/keys/contribute", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ api_key: apiKey }),
  });
}

export async function deleteGeminiKey(keyId: number): Promise<{ status: string }> {
  return await fetchApi<{ status: string }>(`/ai/keys/${keyId}`, {
    method: "DELETE",
  });
}
