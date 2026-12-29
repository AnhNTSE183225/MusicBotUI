import { useCallback, useEffect, useRef, useState } from "react";
import { getStreamUrl, type DiscordUser, type PlaybackStatus, type VoiceListener } from "@/lib/api";
import { EMPTY_VOTES, type Track, type VoteCounts } from "@/types/music";
import {
  mergeAiConfigFromSse,
  parseSseSnapshot,
  sameListeners,
  sameQueue,
  sameTrack,
  sameVotes,
  type ParsedSseState,
} from "@/hooks/useQueueStreamHelpers";

export { mergeAiConfigFromSse };

interface UseQueueStreamOptions {
  currentGuildId: string | null;
  user: DiscordUser | null;
  onBotConnectedChange: (connected: boolean) => void;
  onAiAutoStateChange: (
    enabled: boolean,
    prompt?: string | null,
    setByName?: string | null,
    setByAvatar?: string | null,
  ) => void;
  onPlayingStarted: () => void;
}

type PositionListener = (pos: number) => void;

function usePositionClock(playing: boolean, stopped: boolean, duration: number) {
  const [position, setPosition] = useState(0);
  const syncRef = useRef<{ basePos: number; syncTime: number; duration: number; active: boolean }>({
    basePos: 0,
    syncTime: 0,
    duration: 0,
    active: false,
  });
  const positionListenersRef = useRef<Set<PositionListener>>(new Set());

  const getExactPosition = useCallback(() => {
    const s = syncRef.current;
    if (!s.active) return s.basePos;
    const elapsed = (performance.now() - s.syncTime) / 1000;
    const nextPos = s.basePos + Math.max(0, elapsed);
    return s.duration > 0 ? Math.min(nextPos, s.duration) : nextPos;
  }, []);

  const subscribePosition = useCallback((listener: PositionListener) => {
    positionListenersRef.current.add(listener);
    return () => {
      positionListenersRef.current.delete(listener);
    };
  }, []);

  const emitPosition = useCallback((pos: number) => {
    for (const listener of positionListenersRef.current) {
      listener(pos);
    }
  }, []);

  useEffect(() => {
    syncRef.current.active = playing && !stopped;
    syncRef.current.duration = duration;
    if (!playing || stopped) return undefined;
    const timer = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      const nextPos = getExactPosition();
      const nextSec = Math.floor(nextPos);
      setPosition((prev) => (Math.floor(prev) === nextSec ? prev : nextSec));
      emitPosition(nextPos);
    }, 250);
    return () => clearInterval(timer);
  }, [playing, stopped, duration, getExactPosition, emitPosition]);

  const syncFromSnapshot = useCallback(
    (snapPos: number, snapDuration: number, isActive: boolean) => {
      syncRef.current = {
        basePos: snapPos,
        syncTime: performance.now(),
        duration: snapDuration,
        active: isActive,
      };
      setPosition((prev) =>
        Math.floor(prev) === Math.floor(snapPos) && isActive ? prev : snapPos,
      );
      emitPosition(snapPos);
    },
    [emitPosition],
  );

  const anchorSyncPosition = useCallback(
    (pos: number) => {
      syncRef.current = { ...syncRef.current, basePos: pos, syncTime: performance.now() };
      emitPosition(pos);
    },
    [emitPosition],
  );

  return {
    position,
    getExactPosition,
    subscribePosition,
    syncFromSnapshot,
    anchorSyncPosition,
  };
}

function useQueueSseConnection(
  currentGuildId: string | null,
  user: DiscordUser | null,
  onSnapshot: (snap: ParsedSseState) => void,
) {
  const onSnapshotRef = useRef(onSnapshot);
  useEffect(() => {
    onSnapshotRef.current = onSnapshot;
  }, [onSnapshot]);

  useEffect(() => {
    if (!currentGuildId || !user) return undefined;
    let eventSource: EventSource | null = null;
    let reconnectTimeout: ReturnType<typeof setTimeout> | null = null;
    let retryDelayMs = 3000;
    let isMounted = true;

    const teardown = () => {
      if (reconnectTimeout) {
        clearTimeout(reconnectTimeout);
        reconnectTimeout = null;
      }
      if (eventSource) {
        eventSource.close();
        eventSource = null;
      }
    };

    const scheduleReconnect = () => {
      if (!isMounted || (typeof document !== "undefined" && document.hidden)) return;
      const jitter = Math.floor(Math.random() * 500);
      reconnectTimeout = setTimeout(() => {
        void connect();
      }, retryDelayMs + jitter);
      retryDelayMs = Math.min(retryDelayMs * 2, 60000);
    };

    const connect = async () => {
      if (!isMounted || (typeof document !== "undefined" && document.hidden)) return;
      teardown();
      try {
        const streamUrl = await getStreamUrl(currentGuildId);
        if (!isMounted || (typeof document !== "undefined" && document.hidden)) return;
        eventSource = new EventSource(streamUrl);
        eventSource.addEventListener("message", (event) => {
          retryDelayMs = 3000;
          try {
            const snap = parseSseSnapshot(String(event.data));
            if (snap) onSnapshotRef.current(snap);
          } catch (err) {
            console.warn("SSE parse error:", err);
          }
        });
        eventSource.addEventListener("error", () => {
          teardown();
          scheduleReconnect();
        });
      } catch {
        scheduleReconnect();
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden) teardown();
      else {
        retryDelayMs = 3000;
        void connect();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("pagehide", teardown);
    void connect();

    return () => {
      isMounted = false;
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("pagehide", teardown);
      teardown();
    };
  }, [currentGuildId, user]);
}

export function useQueueStream({
  currentGuildId,
  user,
  onBotConnectedChange,
  onAiAutoStateChange,
  onPlayingStarted,
}: UseQueueStreamOptions) {
  const [current, setCurrent] = useState<Track | null>(null);
  const [queue, setQueue] = useState<Track[]>([]);
  const [playbackStatus, setPlaybackStatus] = useState<PlaybackStatus>("disconnected");
  const [playing, setPlaying] = useState(false);
  const [stopped, setStopped] = useState(true);
  const [loop, setLoop] = useState(false);
  const [volume, setVolume] = useState(75);
  const [votes, setVotes] = useState<VoteCounts>(EMPTY_VOTES);
  const [queueIndex, setQueueIndex] = useState(-1);
  const [botChannelName, setBotChannelName] = useState<string | null>(null);
  const [listenerCount, setListenerCount] = useState(0);
  const [listeners, setListeners] = useState<VoiceListener[]>([]);
  const [serverPlaybackError, setServerPlaybackError] = useState<string | null>(null);
  const [dismissedServerError, setDismissedServerError] = useState<string | null>(null);

  const clock = usePositionClock(playing, stopped, current?.duration || 0);
  const { syncFromSnapshot } = clock;

  const callbacksRef = useRef({ onBotConnectedChange, onAiAutoStateChange, onPlayingStarted });
  useEffect(() => {
    callbacksRef.current = { onBotConnectedChange, onAiAutoStateChange, onPlayingStarted };
  }, [onBotConnectedChange, onAiAutoStateChange, onPlayingStarted]);

  const applyMetaSnapshot = useCallback((snap: ParsedSseState) => {
    if (snap.botConnected !== undefined)
      callbacksRef.current.onBotConnectedChange(snap.botConnected);
    if (snap.botChannelName !== undefined) setBotChannelName(snap.botChannelName);
    if (snap.listenerCount !== undefined) setListenerCount(snap.listenerCount);
    if (snap.listeners !== undefined) {
      const nextListeners = snap.listeners;
      setListeners((prev) => (sameListeners(prev, nextListeners) ? prev : nextListeners));
    }
    if (snap.aiAutoEnabled !== undefined) {
      callbacksRef.current.onAiAutoStateChange(
        snap.aiAutoEnabled,
        snap.aiPrompt,
        snap.aiSetByName,
        snap.aiSetByAvatar,
      );
    }
    if (Object.keys(snap.votes).length > 0) {
      setVotes((prev) => (sameVotes(prev, snap.votes) ? prev : { ...prev, ...snap.votes }));
    }
  }, []);

  const applySnapshot = useCallback(
    (snap: ParsedSseState) => {
      setPlaybackStatus(snap.status);
      setCurrent((prev) => {
        if (!prev && !snap.current) return prev;
        if (prev && snap.current && sameTrack(prev, snap.current)) return prev;
        return snap.current;
      });
      setStopped(snap.stopped);
      setPlaying(snap.playing);
      syncFromSnapshot(snap.position, snap.current?.duration || 0, snap.playing && !snap.stopped);
      if (snap.volume !== undefined) setVolume(snap.volume);
      if (snap.loop !== undefined) setLoop(snap.loop);
      if (snap.queueIndex !== undefined) setQueueIndex(snap.queueIndex);
      if (snap.playing) callbacksRef.current.onPlayingStarted();
      setServerPlaybackError(snap.playbackError);
      if (!snap.playbackError) setDismissedServerError(null);
      setQueue((prev) => (sameQueue(prev, snap.queue) ? prev : snap.queue));
      applyMetaSnapshot(snap);
    },
    [syncFromSnapshot, applyMetaSnapshot],
  );

  useQueueSseConnection(currentGuildId, user, applySnapshot);

  return {
    current,
    queue,
    playbackStatus,
    playing,
    stopped,
    loop,
    volume,
    setVolume,
    position: clock.position,
    getExactPosition: clock.getExactPosition,
    subscribePosition: clock.subscribePosition,
    votes,
    queueIndex,
    botChannelName,
    listenerCount,
    listeners,
    serverPlaybackError,
    dismissedServerError,
    setDismissedServerError,
    anchorSyncPosition: clock.anchorSyncPosition,
  };
}
