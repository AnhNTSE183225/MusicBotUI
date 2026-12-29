import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import {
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
} from "@/lib/api";
import { stripPlaylistFromUrl } from "@/lib/youtube";
import { getErrorMessage } from "@/types/music";

function useSongSubmissionQueue({
  currentGuildId,
  isVoiceConnected,
  setNotice,
  setTrackError,
}: {
  currentGuildId: string | null;
  isVoiceConnected: boolean;
  setNotice: (m: string) => void;
  setTrackError: (e: string | null) => void;
}) {
  const [query, setQuery] = useState("");
  const [inFlightCount, setInFlightCount] = useState(0);
  const submitQueueRef = useRef<Array<{ guildId: string; url: string }>>([]);
  const dispatchingRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const drainSubmitQueue = useCallback(async () => {
    if (dispatchingRef.current) return;
    dispatchingRef.current = true;
    try {
      while (submitQueueRef.current.length > 0) {
        const nextItem = submitQueueRef.current.shift();
        if (!nextItem) break;
        try {
          const res = await addSong(nextItem.guildId, nextItem.url);
          if (mountedRef.current) {
            setNotice(
              res?.position
                ? `Queued (#${res.position}) · Processing in background`
                : "Added to queue",
            );
          }
        } catch (e: unknown) {
          if (mountedRef.current) {
            const msg = getErrorMessage(e, "Video is unavailable or failed to add song");
            setTrackError(msg);
            setNotice(msg);
          }
        } finally {
          if (mountedRef.current) {
            setInFlightCount((prev) => Math.max(0, prev - 1));
          }
        }
      }
    } finally {
      dispatchingRef.current = false;
    }
  }, [setNotice, setTrackError]);

  const queueSongUrl = useCallback(
    (rawUrl: string): boolean => {
      const trimmed = rawUrl.trim();
      if (!trimmed) return false;
      if (!currentGuildId) {
        setNotice("Please select a server first");
        return false;
      }
      if (!isVoiceConnected) {
        setNotice("Join a voice channel to play music");
        return false;
      }
      submitQueueRef.current.push({ guildId: currentGuildId, url: stripPlaylistFromUrl(trimmed) });
      setInFlightCount((prev) => prev + 1);
      setTrackError(null);
      void drainSubmitQueue();
      return true;
    },
    [currentGuildId, isVoiceConnected, setNotice, setTrackError, drainSubmitQueue],
  );

  const handleAddSong = useCallback(
    (e: FormEvent) => {
      e.preventDefault();
      if (!query.trim()) return;
      if (queueSongUrl(query)) setQuery("");
    },
    [query, queueSongUrl],
  );

  return { query, setQuery, inFlightCount, queueSongUrl, handleAddSong };
}

export function usePlaybackControls({
  currentGuildId,
  isVoiceConnected,
  isGuildAdmin,
  playing,
  position,
  volume,
  setVolume,
  setSummoned,
  setNotice,
  setTrackError,
  anchorSyncPosition,
}: {
  currentGuildId: string | null;
  isVoiceConnected: boolean;
  isGuildAdmin: boolean;
  playing: boolean;
  position: number;
  volume: number;
  setVolume: (v: number) => void;
  setSummoned: (v: boolean) => void;
  setNotice: (m: string) => void;
  setTrackError: (e: string | null) => void;
  anchorSyncPosition: (pos: number) => void;
}) {
  const submission = useSongSubmissionQueue({
    currentGuildId,
    isVoiceConnected,
    setNotice,
    setTrackError,
  });

  const runVoiceAction = useCallback(
    async (action: (guildId: string) => Promise<unknown>, fallbackError = "Action failed") => {
      if (!currentGuildId || !isVoiceConnected) return;
      try {
        await action(currentGuildId);
      } catch (e: unknown) {
        setNotice(getErrorMessage(e, fallbackError));
      }
    },
    [currentGuildId, isVoiceConnected, setNotice],
  );

  const handleSummon = useCallback(async () => {
    if (!currentGuildId || !isVoiceConnected) return;
    try {
      await controlJoin(currentGuildId);
      setSummoned(true);
    } catch {
      setNotice("Failed to join channel");
    }
  }, [currentGuildId, isVoiceConnected, setSummoned, setNotice]);

  const handleSkip = useCallback(() => runVoiceAction(controlSkip), [runVoiceAction]);
  const handleStop = useCallback(() => runVoiceAction(controlStop), [runVoiceAction]);
  const handleLoop = useCallback(() => runVoiceAction(controlLoop), [runVoiceAction]);

  const handleTogglePlay = useCallback(async () => {
    if (!currentGuildId || !isVoiceConnected) return;
    try {
      if (playing) await controlPause(currentGuildId);
      else {
        anchorSyncPosition(position);
        await controlResume(currentGuildId);
      }
    } catch (e: unknown) {
      setNotice(getErrorMessage(e, "Action failed"));
    }
  }, [currentGuildId, isVoiceConnected, playing, position, anchorSyncPosition, setNotice]);

  const handleVolume = useCallback(
    async (val: number) => {
      if (!currentGuildId || !isVoiceConnected) return;
      if (!isGuildAdmin) {
        setNotice("Only server administrators can change the master volume");
        return;
      }
      const prev = volume;
      setVolume(val);
      try {
        await controlVolume(currentGuildId, val);
      } catch (e: unknown) {
        setVolume(prev);
        setNotice(getErrorMessage(e, "Only server administrators can change the master volume"));
      }
    },
    [currentGuildId, isVoiceConnected, isGuildAdmin, volume, setVolume, setNotice],
  );

  const handleSkipTo = useCallback(
    async (index: number, queueId?: string) => {
      if (!currentGuildId || !isVoiceConnected) return;
      setTrackError(null);
      try {
        await controlSkipTo(currentGuildId, index + 1, queueId);
      } catch (e: unknown) {
        const msg = getErrorMessage(e, "Track is unavailable or failed to play");
        setTrackError(msg);
        setNotice(msg);
      }
    },
    [currentGuildId, isVoiceConnected, setTrackError, setNotice],
  );

  const handleRemove = useCallback(
    (index: number, queueId?: string) =>
      runVoiceAction((gid) => controlRemove(gid, index + 1, queueId)),
    [runVoiceAction],
  );

  const handleClearQueue = useCallback(async () => {
    if (!currentGuildId) return;
    try {
      await controlClear(currentGuildId);
      setNotice("Queue cleared");
    } catch (e: unknown) {
      setNotice(getErrorMessage(e, "Failed to clear queue"));
    }
  }, [currentGuildId, setNotice]);

  return {
    ...submission,
    handleSummon,
    handleSkip,
    handleStop,
    handleTogglePlay,
    handleLoop,
    handleVolume,
    handleSkipTo,
    handleRemove,
    handleClearQueue,
  };
}
