import type { VoiceListener } from "./api-auth";
import { fetchApi, getApiBaseUrl } from "./api-client";

export type PlaybackStatus = "disconnected" | "idle" | "loading" | "playing" | "paused";
export type QueueSongStatus = "pending" | "loading" | "ready" | "error";

interface QueueSongMetadata {
  url?: string;
  title: string;
  artist?: string | null;
  album?: string | null;
  thumbnail?: string | null;
  duration?: number;
  status?: QueueSongStatus;
  queue_id?: string | null;
  error?: string | null;
}

interface QueueSongRequester {
  requester_id?: string | null;
  requester_name?: string | null;
  requester_avatar?: string | null;
  requester_handle?: string | null;
  requester?: string | null;
  source?: string | null;
}

export type QueueSong = QueueSongMetadata & QueueSongRequester;

interface QueueTrackState {
  queue: QueueSong[];
  current: QueueSong | null;
  queue_index: number;
  playback_error?: string | null;
}

interface QueuePlaybackState {
  status: PlaybackStatus;
  volume: number;
  loop: boolean;
  is_playing: boolean;
  is_paused: boolean;
  bot_connected: boolean;
  bot_channel_name?: string | null;
  listener_count?: number;
  listeners?: VoiceListener[];
  position: number;
}

interface QueueVoteState {
  skip_votes?: number;
  skip_votes_required?: number;
  pause_votes?: number;
  pause_votes_required?: number;
  resume_votes?: number;
  resume_votes_required?: number;
  stop_votes?: number;
  stop_votes_required?: number;
}

interface QueueAiMetadata {
  ai_auto_enabled?: boolean;
  ai_prompt?: string;
  ai_set_by_name?: string | null;
  ai_set_by_avatar?: string | null;
  theme?: string | null;
}

export type QueueStateResponse = QueueTrackState &
  QueuePlaybackState &
  QueueVoteState &
  QueueAiMetadata;

export interface ControlActionResponse {
  status: string;
  executed?: boolean;
  votes?: number;
  required?: number;
  volume?: number;
  added_count?: number;
  queue_id?: string;
  position?: number;
}

export interface LyricWordPayload {
  begin: number;
  end: number;
  text: string;
  trailing_space?: boolean;
}

export interface LyricLinePayload {
  begin: number;
  end: number;
  text: string;
  words?: LyricWordPayload[] | null;
}

export interface LyricsPayload {
  type: "syllable" | "line";
  provider: string;
  intro_offset?: number;
  lines: LyricLinePayload[];
}

export interface LyricsApiResponse {
  lyrics: LyricsPayload | null;
  error?: string;
}

export async function getStreamUrl(guildId: string): Promise<string> {
  const apiUrl = await getApiBaseUrl();
  const token = localStorage.getItem("auth_token");
  return `${apiUrl}/stream/${guildId}?token=${token}`;
}

export async function addSong(guildId: string, url: string): Promise<ControlActionResponse> {
  return await fetchApi<ControlActionResponse>(`/queue/${guildId}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url }),
  });
}

export async function controlJoin(guildId: string): Promise<ControlActionResponse> {
  return await fetchApi<ControlActionResponse>(`/controls/${guildId}/join`, { method: "POST" });
}

export async function controlSkip(guildId: string): Promise<ControlActionResponse> {
  return await fetchApi<ControlActionResponse>(`/controls/${guildId}/skip`, { method: "POST" });
}

export async function controlStop(guildId: string): Promise<ControlActionResponse> {
  return await fetchApi<ControlActionResponse>(`/controls/${guildId}/stop`, { method: "POST" });
}

export async function controlPause(guildId: string): Promise<ControlActionResponse> {
  return await fetchApi<ControlActionResponse>(`/controls/${guildId}/pause`, { method: "POST" });
}

export async function controlResume(guildId: string): Promise<ControlActionResponse> {
  return await fetchApi<ControlActionResponse>(`/controls/${guildId}/resume`, { method: "POST" });
}

export async function controlLoop(guildId: string): Promise<ControlActionResponse> {
  return await fetchApi<ControlActionResponse>(`/controls/${guildId}/loop`, { method: "POST" });
}

export async function controlVolume(
  guildId: string,
  volume: number,
): Promise<ControlActionResponse> {
  return await fetchApi<ControlActionResponse>(`/controls/${guildId}/volume`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ volume }),
  });
}

export async function controlSkipTo(
  guildId: string,
  index: number,
  queueId?: string,
): Promise<ControlActionResponse> {
  return await fetchApi<ControlActionResponse>(`/controls/${guildId}/skipto`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(queueId ? { index, queue_id: queueId } : { index }),
  });
}

export async function controlRemove(
  guildId: string,
  index: number,
  queueId?: string,
): Promise<ControlActionResponse> {
  return await fetchApi<ControlActionResponse>(`/controls/${guildId}/remove`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(queueId ? { index, queue_id: queueId } : { index }),
  });
}

export async function controlClear(guildId: string): Promise<ControlActionResponse> {
  return await fetchApi<ControlActionResponse>(`/controls/${guildId}/clear`, { method: "POST" });
}

export async function getLyrics(guildId: string): Promise<LyricsApiResponse> {
  return await fetchApi<LyricsApiResponse>(`/lyrics/${guildId}`);
}

export interface PlaylistTrack {
  index: number;
  id: string;
  title: string;
  artist: string;
  duration: number;
  url: string;
  thumbnail: string;
}

export interface PlaylistPreviewResponse {
  title: string;
  uploader: string;
  thumbnail: string;
  total_tracks: number;
  offset?: number;
  has_more?: boolean;
  tracks: PlaylistTrack[];
}

export interface AddPlaylistPayload {
  url?: string;
  title?: string;
  start_index?: number;
  end_index?: number;
  tracks?: Array<{
    url: string;
    title?: string;
    artist?: string;
    thumbnail?: string;
    duration?: number;
  }>;
}

export async function previewPlaylist(
  guildId: string,
  url: string,
  options?: { offset?: number; limit?: number },
): Promise<PlaylistPreviewResponse> {
  return await fetchApi<PlaylistPreviewResponse>(`/playlist/${guildId}/preview`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      url,
      offset: options?.offset ?? 0,
      limit: options?.limit ?? 20,
    }),
  });
}

export async function addPlaylist(
  guildId: string,
  payload: AddPlaylistPayload,
): Promise<{ status: string; added_count: number; playlist_title: string }> {
  return await fetchApi<{ status: string; added_count: number; playlist_title: string }>(
    `/playlist/${guildId}/add`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
  );
}
