import ocean from "@/assets/ocean-drive.jpg";
import dunes from "@/assets/sundown.jpg";
import coast from "@/assets/coastline.jpg";
import logoIcon from "@/assets/logo_icon.svg";
import type {
  DiscordUser,
  LyricLinePayload,
  LyricWordPayload,
  LyricsPayload,
  QueueSong,
  QueueSongStatus,
} from "@/lib/api";
import { optimizeThumbnailUrl } from "@/lib/youtube";

export type Track = {
  id: string;
  queueId?: string | undefined;
  status?: QueueSongStatus | undefined;
  title: string;
  artist: string;
  album: string;
  image: string;
  duration: number;
  requestedBy: string;
  requestedAvatar?: string | null;
  originalIndex?: number | undefined;
  error?: string | null;
};

export type LyricWord = LyricWordPayload;
export type LyricLine = LyricLinePayload;
export type LyricsData = LyricsPayload;

export interface VoteCounts {
  skip: number;
  skipRequired: number;
  pause: number;
  pauseRequired: number;
  resume: number;
  resumeRequired: number;
  stop: number;
  stopRequired: number;
}

export const EMPTY_VOTES: VoteCounts = {
  skip: 0,
  skipRequired: 0,
  pause: 0,
  pauseRequired: 0,
  resume: 0,
  resumeRequired: 0,
  stop: 0,
  stopRequired: 0,
};

const FALLBACK_IMAGES: readonly [string, ...string[]] = [ocean, dunes, coast];

export function formatTime(seconds: number): string {
  if (!seconds) return "0:00";
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
}

function getImageForTrack(title: string): string {
  if (!title) return FALLBACK_IMAGES[0];
  let hash = 0;
  for (let i = 0; i < title.length; i++) {
    hash = title.charCodeAt(i) + ((hash << 5) - hash);
  }
  return FALLBACK_IMAGES[Math.abs(hash) % FALLBACK_IMAGES.length] ?? ocean;
}

export const idleTrack: Track = {
  id: "idle",
  title: "Nothing playing",
  artist: "Waiting for a song",
  album: "",
  image: ocean,
  duration: 0,
  requestedBy: "",
};

export function resolveDiscordAvatarUrl(user: DiscordUser | null): string | null {
  if (!user?.avatar || !user.id) return null;
  return `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png?size=64`;
}

function resolveTrackRequester(song: QueueSong): {
  requestedBy: string;
  requestedAvatar: string | null;
} {
  const requestedBy = song.requester_handle || song.requester_name || "Unknown";
  const isAi =
    song.requester_handle === "AI Auto-Queue" || song.requester_avatar === "/logo_icon.svg";
  return {
    requestedBy,
    requestedAvatar: isAi ? logoIcon : song.requester_avatar || null,
  };
}

export function mapSongToTrack(song: QueueSong, id: string, originalIndex?: number): Track {
  const { requestedBy, requestedAvatar } = resolveTrackRequester(song);
  const status: QueueSongStatus = song.status ?? (song.error ? "error" : "ready");
  return {
    id,
    ...(song.queue_id ? { queueId: song.queue_id } : {}),
    status,
    title: song.title,
    artist: song.artist || "Unknown Artist",
    album: "Discord",
    image: optimizeThumbnailUrl(song.thumbnail) || getImageForTrack(song.title),
    duration: song.duration || 0,
    requestedBy,
    requestedAvatar,
    originalIndex,
    error: song.error || null,
  };
}

export function getErrorMessage(err: unknown, fallback: string): string {
  return err instanceof Error && err.message ? err.message : fallback;
}
