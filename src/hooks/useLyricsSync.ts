import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getLyrics } from "@/lib/api";
import type { LyricLine, LyricsData, Track } from "@/types/music";

function readSavedOffset(title: string | undefined): number {
  if (!title || typeof window === "undefined") return 0;
  try {
    const saved = localStorage.getItem(`offset_${title}`);
    return saved ? parseFloat(saved) : 0;
  } catch {
    return 0;
  }
}

function useLyricsOffset(trackTitle: string | undefined, introOffset: number, position: number) {
  const [offsetOverride, setOffsetOverride] = useState<{ title: string; value: number } | null>(
    null,
  );
  const userScrollingRef = useRef(false);
  const userScrollTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const userOffset = useMemo(() => {
    if (!trackTitle) return 0;
    if (offsetOverride && offsetOverride.title === trackTitle) return offsetOverride.value;
    return readSavedOffset(trackTitle);
  }, [trackTitle, offsetOverride]);

  const persistOffset = useCallback(
    (next: number) => {
      if (!trackTitle) return;
      setOffsetOverride({ title: trackTitle, value: next });
      try {
        localStorage.setItem(`offset_${trackTitle}`, next.toString());
      } catch {
        // Ignore storage write failures (private browsing / quota)
      }
    },
    [trackTitle],
  );

  const adjustOffset = useCallback(
    (delta: number) => {
      persistOffset(Math.round((userOffset + delta) * 10) / 10);
    },
    [userOffset, persistOffset],
  );

  const resetOffset = useCallback(() => {
    if (!trackTitle) return;
    setOffsetOverride({ title: trackTitle, value: 0 });
    try {
      localStorage.removeItem(`offset_${trackTitle}`);
    } catch {
      // Ignore storage removal failures
    }
  }, [trackTitle]);

  const handleLyricsScroll = useCallback(() => {
    userScrollingRef.current = true;
    if (userScrollTimeoutRef.current) clearTimeout(userScrollTimeoutRef.current);
    userScrollTimeoutRef.current = setTimeout(() => {
      userScrollingRef.current = false;
    }, 4000);
  }, []);

  const handleSyncToLine = useCallback(
    (line: LyricLine) => {
      userScrollingRef.current = false;
      if (userScrollTimeoutRef.current) clearTimeout(userScrollTimeoutRef.current);
      persistOffset(Math.round((line.begin - position + introOffset) * 10) / 10);
    },
    [introOffset, position, persistOffset],
  );

  return {
    userOffset,
    userScrollingRef,
    adjustOffset,
    resetOffset,
    handleLyricsScroll,
    handleSyncToLine,
  };
}

export function useLyricsSync({
  currentGuildId,
  current,
  stopped,
  position,
  activeTab,
}: {
  currentGuildId: string | null;
  current: Track | null;
  stopped: boolean;
  position: number;
  activeTab: "queue" | "lyrics";
}) {
  const [lyrics, setLyrics] = useState<LyricsData | null>(null);
  const [lyricsLoading, setLyricsLoading] = useState(false);
  const activeLineRef = useRef<HTMLDivElement | null>(null);
  const lyricsContainerRef = useRef<HTMLDivElement | null>(null);
  const retryTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const trackTitle = current?.title;

  const clearRetry = useCallback(() => {
    if (retryTimeoutRef.current) {
      clearTimeout(retryTimeoutRef.current);
      retryTimeoutRef.current = null;
    }
  }, []);

  const fetchLyricsOnce = useCallback(
    async (guildId: string) => {
      try {
        const res = await getLyrics(guildId);
        if (res?.lyrics) {
          setLyrics(res.lyrics);
          setLyricsLoading(false);
          clearRetry();
          return true;
        }
      } catch {
        // Retry handled by caller when initial request fails
      }
      setLyrics(null);
      setLyricsLoading(false);
      return false;
    },
    [clearRetry],
  );

  const fetchLyrics = useCallback(
    async (isRetry = false) => {
      if (!currentGuildId || !trackTitle || stopped) {
        setLyrics(null);
        setLyricsLoading(false);
        return;
      }
      if (!isRetry) setLyricsLoading(true);
      const found = await fetchLyricsOnce(currentGuildId);
      if (!found && !isRetry) {
        retryTimeoutRef.current = setTimeout(() => {
          void fetchLyricsOnce(currentGuildId);
        }, 2000);
      }
    },
    [currentGuildId, trackTitle, stopped, fetchLyricsOnce],
  );

  useEffect(() => {
    clearRetry();
    if (!currentGuildId || !trackTitle || stopped) return undefined;
    let cancelled = false;
    const run = async () => {
      const found = await fetchLyricsOnce(currentGuildId);
      if (!cancelled && !found) {
        retryTimeoutRef.current = setTimeout(() => {
          void fetchLyricsOnce(currentGuildId);
        }, 2000);
      }
    };
    void run();
    return () => {
      cancelled = true;
      clearRetry();
    };
  }, [currentGuildId, trackTitle, stopped, fetchLyricsOnce, clearRetry]);

  const activeLyrics = !currentGuildId || !trackTitle || stopped ? null : lyrics;
  const offset = useLyricsOffset(trackTitle, activeLyrics?.intro_offset || 0, position);

  const effectiveTime = useMemo(
    () =>
      activeTab !== "lyrics"
        ? 0
        : Math.max(0, position + offset.userOffset - (activeLyrics?.intro_offset || 0)),
    [activeTab, position, offset.userOffset, activeLyrics?.intro_offset],
  );

  const activeLineIndex = useMemo(() => {
    if (
      activeTab !== "lyrics" ||
      !activeLyrics ||
      !Array.isArray(activeLyrics.lines) ||
      !activeLyrics.lines.length
    ) {
      return -1;
    }
    return activeLyrics.lines.findIndex((line, i) => {
      const nextLine = activeLyrics.lines[i + 1];
      const end = nextLine ? nextLine.begin : line.end;
      return effectiveTime >= line.begin && effectiveTime < end;
    });
  }, [activeTab, activeLyrics, effectiveTime]);

  useEffect(() => {
    if (
      activeLineIndex < 0 ||
      activeTab !== "lyrics" ||
      !activeLineRef.current ||
      !lyricsContainerRef.current ||
      offset.userScrollingRef.current
    ) {
      return;
    }
    const container = lyricsContainerRef.current;
    const line = activeLineRef.current;
    const targetScrollTop = line.offsetTop - container.clientHeight / 2 + line.clientHeight / 2;
    container.scrollTo({ top: Math.max(0, targetScrollTop), behavior: "smooth" });
  }, [activeLineIndex, activeTab, offset.userScrollingRef]);

  return {
    lyrics: activeLyrics,
    lyricsLoading: Boolean(currentGuildId && trackTitle && !stopped && lyricsLoading),
    userOffset: offset.userOffset,
    effectiveTime,
    activeLineIndex,
    activeLineRef,
    lyricsContainerRef,
    fetchLyrics,
    adjustOffset: offset.adjustOffset,
    resetOffset: offset.resetOffset,
    handleLyricsScroll: offset.handleLyricsScroll,
    handleSyncToLine: offset.handleSyncToLine,
  };
}
