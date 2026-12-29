import type {
  AIAutoQueueConfig,
  DiscordUser,
  PlaybackStatus,
  QueueSong,
  QueueStateResponse,
  VoiceListener,
} from "@/lib/api";
import {
  mapSongToTrack,
  resolveDiscordAvatarUrl,
  type Track,
  type VoteCounts,
} from "@/types/music";

interface LegacySseExtension {
  stopped?: boolean;
  playing?: boolean;
  paused?: boolean;
}

type SsePayload = Partial<QueueStateResponse> & LegacySseExtension;

interface ParsedSsePlayback {
  status: PlaybackStatus;
  current: Track | null;
  playing: boolean;
  stopped: boolean;
  position: number;
  volume?: number | undefined;
  loop?: boolean | undefined;
}

interface ParsedSseListeners {
  botConnected?: boolean | undefined;
  botChannelName?: string | null | undefined;
  listenerCount?: number | undefined;
  listeners?: VoiceListener[] | undefined;
}

interface ParsedSseQueueAndAi {
  aiAutoEnabled?: boolean | undefined;
  aiPrompt?: string | null | undefined;
  aiSetByName?: string | null | undefined;
  aiSetByAvatar?: string | null | undefined;
  votes: Partial<VoteCounts>;
  queueIndex?: number | undefined;
  playbackError: string | null;
  theme?: string | null | undefined;
  queue: Track[];
}

export type ParsedSseState = ParsedSsePlayback & ParsedSseListeners & ParsedSseQueueAndAi;

const VOTE_KEYS: readonly (keyof VoteCounts)[] = [
  "skip",
  "skipRequired",
  "pause",
  "pauseRequired",
  "resume",
  "resumeRequired",
  "stop",
  "stopRequired",
];

function resolveStatusFromSse(state: SsePayload): PlaybackStatus {
  if (state.status) return state.status;
  if (state.bot_connected === false) return "disconnected";
  if (state.current && !state.stopped) {
    return state.is_paused || state.paused ? "paused" : "playing";
  }
  return "idle";
}

function normalizeSseVolume(raw: number): number {
  if ((raw <= 1.0 && raw > 0) || raw === 0 || raw === 1) {
    return Math.round(raw * 100);
  }
  return raw;
}

function extractVotes(state: SsePayload): Partial<VoteCounts> {
  return {
    ...(state.skip_votes !== undefined ? { skip: state.skip_votes } : {}),
    ...(state.skip_votes_required !== undefined ? { skipRequired: state.skip_votes_required } : {}),
    ...(state.pause_votes !== undefined ? { pause: state.pause_votes } : {}),
    ...(state.pause_votes_required !== undefined
      ? { pauseRequired: state.pause_votes_required }
      : {}),
    ...(state.resume_votes !== undefined ? { resume: state.resume_votes } : {}),
    ...(state.resume_votes_required !== undefined
      ? { resumeRequired: state.resume_votes_required }
      : {}),
    ...(state.stop_votes !== undefined ? { stop: state.stop_votes } : {}),
    ...(state.stop_votes_required !== undefined ? { stopRequired: state.stop_votes_required } : {}),
  };
}

function extractListenerSnapshot(state: SsePayload): ParsedSseListeners {
  return {
    botConnected: state.bot_connected,
    botChannelName: state.bot_channel_name,
    listenerCount: typeof state.listener_count === "number" ? state.listener_count : undefined,
    listeners: Array.isArray(state.listeners) ? state.listeners : undefined,
  };
}

function extractCurrentTrackSnapshot(
  state: SsePayload,
  isTrackActive: boolean,
): { current: Track | null; position: number } {
  if (!state.current || !isTrackActive) return { current: null, position: 0 };
  const current = mapSongToTrack(state.current, state.current.queue_id || "current");
  const rawPos = typeof state.position === "number" ? state.position : 0;
  const dur = state.current.duration || 0;
  return { current, position: dur > 0 ? Math.min(rawPos, dur) : rawPos };
}

function extractPlaybackError(state: SsePayload): string | null {
  return typeof state.playback_error === "string" && state.playback_error.trim()
    ? state.playback_error.trim()
    : null;
}

export function parseSseSnapshot(rawJson: string): ParsedSseState | null {
  const parsed: unknown = JSON.parse(rawJson);
  if (typeof parsed !== "object" || parsed === null) return null;
  const state = parsed as SsePayload;
  const status = resolveStatusFromSse(state);
  const isPlaying = status === "playing";
  const isTrackActive = isPlaying || status === "paused" || status === "loading";
  const { current, position } = extractCurrentTrackSnapshot(state, isTrackActive);
  const queue: Track[] = Array.isArray(state.queue)
    ? state.queue.map((q: QueueSong, i: number) => mapSongToTrack(q, q.queue_id || `q-${i}`, i))
    : [];

  return {
    status,
    current,
    playing: isPlaying,
    stopped: !current,
    position,
    volume: state.volume !== undefined ? normalizeSseVolume(state.volume) : undefined,
    loop: state.loop,
    ...extractListenerSnapshot(state),
    aiAutoEnabled: state.ai_auto_enabled,
    aiPrompt: state.ai_prompt,
    aiSetByName: state.ai_set_by_name,
    aiSetByAvatar: state.ai_set_by_avatar,
    votes: extractVotes(state),
    queueIndex: state.queue_index,
    playbackError: extractPlaybackError(state),
    theme: typeof state.theme === "string" ? state.theme : undefined,
    queue,
  };
}

function resolveAiAuthorName(
  setByName: string | null | undefined,
  baseName: string | null | undefined,
  user: DiscordUser | null,
): string | null | undefined {
  if (setByName && setByName !== "User") return setByName;
  if (baseName && baseName !== "User") return baseName;
  return user?.global_name || user?.username || baseName;
}

export function mergeAiConfigFromSse(
  prev: AIAutoQueueConfig | null,
  enabled: boolean,
  prompt: string | null | undefined,
  setByName: string | null | undefined,
  setByAvatar: string | null | undefined,
  user: DiscordUser | null,
): AIAutoQueueConfig {
  const base = prev || { enabled: false, prompt: "", count: 5, threshold: 2 };
  const resolvedAvatar =
    setByAvatar !== undefined && setByAvatar !== null
      ? setByAvatar
      : base.set_by_avatar || resolveDiscordAvatarUrl(user);

  return {
    ...base,
    enabled,
    prompt: prompt !== undefined && prompt !== null ? prompt : base.prompt,
    set_by_name: resolveAiAuthorName(setByName, base.set_by_name, user) ?? null,
    set_by_avatar: resolvedAvatar,
  };
}

export function sameTrack(a: Track, b: Track): boolean {
  return (
    a.id === b.id &&
    a.queueId === b.queueId &&
    a.status === b.status &&
    a.title === b.title &&
    a.artist === b.artist &&
    a.image === b.image &&
    a.duration === b.duration &&
    a.requestedBy === b.requestedBy &&
    a.requestedAvatar === b.requestedAvatar &&
    a.originalIndex === b.originalIndex &&
    a.error === b.error
  );
}

export function sameQueue(a: Track[], b: Track[]): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    const ai = a[i];
    const bi = b[i];
    if (!ai || !bi || !sameTrack(ai, bi)) return false;
  }
  return true;
}

export function sameVotes(a: VoteCounts, next: Partial<VoteCounts>): boolean {
  for (const key of VOTE_KEYS) {
    if (next[key] !== undefined && a[key] !== next[key]) return false;
  }
  return true;
}

export function sameListeners(a: VoiceListener[], b: VoiceListener[]): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i]?.id !== b[i]?.id || a[i]?.name !== b[i]?.name || a[i]?.avatar !== b[i]?.avatar) {
      return false;
    }
  }
  return true;
}
