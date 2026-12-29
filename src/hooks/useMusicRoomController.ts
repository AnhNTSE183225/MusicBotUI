import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { DiscordUser } from "@/lib/api";
import { usePatchNotesReadState } from "@/data/patchNotes";
import { useRoomSession } from "@/hooks/useRoomSession";
import { useQueueStream } from "@/hooks/useQueueStream";
import { useLyricsSync } from "@/hooks/useLyricsSync";
import { useAiAssistant } from "@/hooks/useAiAssistant";
import { useDragDropYouTube } from "@/hooks/useDragDropYouTube";
import { useYoutubeCookiesStatus } from "@/hooks/useYoutubeCookiesStatus";
import { usePlaybackControls } from "@/hooks/usePlaybackControls";
import { idleTrack, resolveDiscordAvatarUrl, type Track } from "@/types/music";

const ITEMS_PER_PAGE = 10;

function useQueuePagination(queue: Track[], queueIndex: number, inFlightCount: number) {
  const [pageOverride, setPageOverride] = useState<{ queueIndex: number; page: number } | null>(
    null,
  );

  const processingCount = useMemo(
    () =>
      inFlightCount + queue.filter((t) => t.status === "pending" || t.status === "loading").length,
    [inFlightCount, queue],
  );
  const totalSeconds = useMemo(() => queue.reduce((sum, t) => sum + t.duration, 0), [queue]);
  const totalPages = Math.ceil(queue.length / ITEMS_PER_PAGE) || 1;
  let currentPage = 1;
  if (pageOverride && pageOverride.queueIndex === queueIndex) {
    currentPage = pageOverride.page;
  } else if (queueIndex >= 0) {
    currentPage = Math.floor(queueIndex / ITEMS_PER_PAGE) + 1;
  }
  const validCurrentPage = Math.min(Math.max(1, currentPage), totalPages);
  const paginatedQueue = useMemo(
    () => queue.slice((validCurrentPage - 1) * ITEMS_PER_PAGE, validCurrentPage * ITEMS_PER_PAGE),
    [queue, validCurrentPage],
  );

  return {
    processingCount,
    totalSeconds,
    totalPages,
    validCurrentPage,
    paginatedQueue,
    setPageOverride,
  };
}

function resolveAutoQueueMeta(
  aiConfig: { prompt?: string; set_by_name?: string | null; set_by_avatar?: string | null } | null,
  aiAutoPrompt: string,
  user: DiscordUser | null,
) {
  const autoQueueDisplayPrompt = (aiConfig?.prompt || aiAutoPrompt || "").trim();
  const autoQueueAuthorName =
    aiConfig?.set_by_name && aiConfig.set_by_name !== "User"
      ? aiConfig.set_by_name
      : user?.global_name || user?.username || "Admin";
  const autoQueueAuthorAvatar = aiConfig?.set_by_avatar || resolveDiscordAvatarUrl(user);
  return { autoQueueDisplayPrompt, autoQueueAuthorName, autoQueueAuthorAvatar };
}

function resolveActiveTrackError(
  trackError: string | null,
  serverPlaybackError: string | null,
  dismissedServerError: string | null,
): string | null {
  if (trackError) return trackError;
  if (serverPlaybackError && serverPlaybackError !== dismissedServerError) {
    return serverPlaybackError;
  }
  return null;
}

export function useMusicRoomController() {
  const session = useRoomSession();
  const [notice, setNotice] = useState("");
  const [dialog, setDialog] = useState<"connection" | "help" | "contribution" | null>(null);
  const [trackError, setTrackError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"queue" | "lyrics">("queue");
  const [patchNotesOpen, setPatchNotesOpen] = useState(false);
  const [playlistModalOpen, setPlaylistModalOpen] = useState(false);
  const [playlistModalInitialUrl, setPlaylistModalInitialUrl] = useState("");
  const queuePanelRef = useRef<HTMLDivElement | null>(null);
  const { unreadCount } = usePatchNotesReadState();

  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => setNotice(""), 3000);
    return () => clearTimeout(timer);
  }, [notice]);

  const ai = useAiAssistant({
    currentGuildId: session.currentGuildId,
    user: session.user,
    isVoiceConnected: session.isVoiceConnected,
    summoned: session.summoned,
    setNotice,
  });
  const youtubeCookies = useYoutubeCookiesStatus(session.user);
  const { refresh: refreshYoutubeCookies } = youtubeCookies;
  const { setSummoned } = session;
  const { disableAiOnDisconnect } = ai;

  const handleSetDialog = useCallback(
    (next: "connection" | "help" | "contribution" | null) => {
      setDialog(next);
      if (next === "connection") void refreshYoutubeCookies();
    },
    [refreshYoutubeCookies],
  );

  const handleBotConnectedChange = useCallback(
    (connected: boolean) => {
      setSummoned(connected);
      if (!connected) disableAiOnDisconnect();
    },
    [setSummoned, disableAiOnDisconnect],
  );

  const clearTrackError = useCallback(() => setTrackError(null), []);
  const stream = useQueueStream({
    currentGuildId: session.currentGuildId,
    user: session.user,
    onBotConnectedChange: handleBotConnectedChange,
    onAiAutoStateChange: ai.applySseAiState,
    onPlayingStarted: clearTrackError,
  });

  const lyricsState = useLyricsSync({
    currentGuildId: session.currentGuildId,
    current: stream.current,
    stopped: stream.stopped,
    position: stream.position,
    activeTab,
  });

  const controls = usePlaybackControls({
    currentGuildId: session.currentGuildId,
    isVoiceConnected: session.isVoiceConnected,
    isGuildAdmin: session.isGuildAdmin,
    playing: stream.playing,
    position: stream.position,
    volume: stream.volume,
    setVolume: stream.setVolume,
    setSummoned,
    setNotice,
    setTrackError,
    anchorSyncPosition: stream.anchorSyncPosition,
  });

  const { queueSongUrl, handleTogglePlay, handleSkipTo, handleRemove, handleClearQueue } = controls;
  const onDropYouTube = useCallback(
    (url: string) => {
      void queueSongUrl(url);
    },
    [queueSongUrl],
  );
  const onInvalidDrop = useCallback(
    () => setNotice("Please drop a valid YouTube or YouTube Music link"),
    [],
  );
  const isDraggingOver = useDragDropYouTube(session.isVoiceConnected, onDropYouTube, onInvalidDrop);
  const pagination = useQueuePagination(stream.queue, stream.queueIndex, controls.inFlightCount);

  const handleTabChange = (tab: "queue" | "lyrics") => {
    setActiveTab(tab);
    if (
      tab === "lyrics" &&
      !lyricsState.lyrics &&
      !lyricsState.lyricsLoading &&
      stream.current &&
      !stream.stopped
    ) {
      void lyricsState.fetchLyrics(false);
    }
  };

  const toggleLyrics = () => {
    const next = activeTab === "lyrics" ? "queue" : "lyrics";
    handleTabChange(next);
    if (next === "lyrics" && typeof window !== "undefined" && window.innerWidth <= 740) {
      queuePanelRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  };

  const dismissTrackError = () => {
    setTrackError(null);
    if (stream.serverPlaybackError) stream.setDismissedServerError(stream.serverPlaybackError);
  };

  const toggleAutoQueue = () => {
    if (!ai.aiConfig?.prompt && !ai.aiAutoEnabled) ai.openPanel("autoqueue");
    else void ai.handleAISaveConfig(!ai.aiAutoEnabled);
  };

  const onTogglePlaySync = useCallback(() => {
    void handleTogglePlay();
  }, [handleTogglePlay]);
  const onSkipToSync = useCallback(
    (idx: number, queueId?: string) => {
      void handleSkipTo(idx, queueId);
    },
    [handleSkipTo],
  );
  const onRemoveSync = useCallback(
    (idx: number, queueId?: string) => {
      void handleRemove(idx, queueId);
    },
    [handleRemove],
  );
  const onClearQueueSync = useCallback(() => {
    void handleClearQueue();
  }, [handleClearQueue]);

  return {
    session,
    ai,
    stream,
    lyricsState,
    controls,
    youtubeCookies,
    notice,
    setNotice,
    dialog,
    setDialog: handleSetDialog,
    activeTab,
    handleTabChange,
    toggleLyrics,
    patchNotesOpen,
    setPatchNotesOpen,
    playlistModalOpen,
    setPlaylistModalOpen,
    playlistModalInitialUrl,
    setPlaylistModalInitialUrl,
    queuePanelRef,
    unreadCount,
    isDraggingOver,
    ...pagination,
    displayCurrent: stream.current || idleTrack,
    activeTrackError: resolveActiveTrackError(
      trackError,
      stream.serverPlaybackError,
      stream.dismissedServerError,
    ),
    ...resolveAutoQueueMeta(ai.aiConfig, ai.aiAutoPrompt, session.user),
    dismissTrackError,
    toggleAutoQueue,
    onTogglePlaySync,
    onSkipToSync,
    onRemoveSync,
    onClearQueueSync,
  };
}

export type MusicRoomController = ReturnType<typeof useMusicRoomController>;
