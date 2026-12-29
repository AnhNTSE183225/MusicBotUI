export { fetchApi, getLoginUrl } from "./api-client";
export { checkAuth, getGuilds } from "./api-auth";
export type { DiscordUser, GuildSession, VoiceListener } from "./api-auth";
export {
  addPlaylist,
  addSong,
  controlClear,
  controlJoin,
  controlLoop,
  controlPause,
  controlRemove,
  controlResume,
  controlSkip,
  controlSkipTo,
  controlStop,
  controlVolume,
  getLyrics,
  getStreamUrl,
  previewPlaylist,
} from "./api-playback";
export type {
  AddPlaylistPayload,
  ControlActionResponse,
  LyricLinePayload,
  LyricWordPayload,
  LyricsApiResponse,
  LyricsPayload,
  PlaybackStatus,
  PlaylistPreviewResponse,
  PlaylistTrack,
  QueueSong,
  QueueSongStatus,
  QueueStateResponse,
} from "./api-playback";
export {
  aiConfirmBatch,
  aiConfirmSong,
  aiSuggest,
  contributeGeminiKey,
  deleteGeminiKey,
  getAIAutoQueue,
  getGeminiKeys,
  setAIAutoQueue,
} from "./api-ai";
export type { AIAutoQueueConfig, AISong, GeminiKeyInfo, GeminiKeysResponse } from "./api-ai";
