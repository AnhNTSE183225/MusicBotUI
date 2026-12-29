import { useState, useEffect, useCallback } from "react";
import { previewPlaylist, addPlaylist, type PlaylistPreviewResponse } from "@/lib/api";
import { isYouTubePlaylistUrl } from "@/lib/youtube";

interface UsePlaylistModalOptions {
  currentGuildId: string | null;
  isVoiceConnected: boolean;
  initialUrl: string;
  onOpenChange: (open: boolean) => void;
  onSuccess?: ((addedCount: number, playlistTitle: string) => void) | undefined;
  onError?: ((errorMessage: string) => void) | undefined;
}

function getErrorMessage(err: unknown, fallback: string): string {
  return err instanceof Error && err.message ? err.message : fallback;
}

function mergePlaylistPage(
  preview: PlaylistPreviewResponse,
  nextPage: PlaylistPreviewResponse,
): { merged: PlaylistPreviewResponse; appendedCount: number } {
  const existingIndices = new Set(preview.tracks.map((t) => t.index));
  const appended = (nextPage.tracks || []).filter((t) => !existingIndices.has(t.index));
  const mergedTracks = [...preview.tracks, ...appended];
  return {
    appendedCount: appended.length,
    merged: {
      ...preview,
      tracks: mergedTracks,
      has_more: Boolean(nextPage.has_more) && appended.length > 0,
      total_tracks: Math.max(nextPage.total_tracks || 0, mergedTracks.length),
    },
  };
}

function usePlaylistPreviewLoader(currentGuildId: string | null, initialUrl: string) {
  const [url, setUrl] = useState(initialUrl);
  const [loadedUrl, setLoadedUrl] = useState("");
  const [loading, setLoading] = useState(() =>
    Boolean(initialUrl.trim() && currentGuildId && isYouTubePlaylistUrl(initialUrl.trim())),
  );
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<PlaylistPreviewResponse | null>(null);
  const [startSong, setStartSong] = useState(1);
  const [endSong, setEndSong] = useState(1);

  const applyPreviewData = useCallback((data: PlaylistPreviewResponse | null) => {
    if (!data?.tracks?.length) {
      setError("No tracks found in this playlist. Please check that it is public or unlisted.");
      return;
    }
    setPreview(data);
    setStartSong(1);
    setEndSong(data.tracks.length);
  }, []);

  const fetchPreviewData = useCallback(
    async (queryUrl: string) => {
      if (!queryUrl || !currentGuildId) return;
      if (!isYouTubePlaylistUrl(queryUrl)) {
        setError('Please enter a valid YouTube playlist URL (with a "list=" parameter).');
        return;
      }
      setLoading(true);
      setError("");
      setPreview(null);
      setLoadedUrl(queryUrl);
      try {
        applyPreviewData(await previewPlaylist(currentGuildId, queryUrl));
      } catch (err: unknown) {
        setError(getErrorMessage(err, "Failed to fetch playlist preview."));
      } finally {
        setLoading(false);
      }
    },
    [currentGuildId, applyPreviewData],
  );

  useEffect(() => {
    const trimmed = initialUrl.trim();
    if (!trimmed || !currentGuildId) return undefined;
    let cancelled = false;
    const loadInitial = async () => {
      if (!isYouTubePlaylistUrl(trimmed)) {
        if (!cancelled) {
          setError('Please enter a valid YouTube playlist URL (with a "list=" parameter).');
        }
        return;
      }
      try {
        const data = await previewPlaylist(currentGuildId, trimmed);
        if (cancelled) return;
        setLoadedUrl(trimmed);
        applyPreviewData(data);
      } catch (err: unknown) {
        if (!cancelled) setError(getErrorMessage(err, "Failed to fetch playlist preview."));
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void loadInitial();
    return () => {
      cancelled = true;
    };
  }, [initialUrl, currentGuildId, applyPreviewData]);

  const handleLoadMore = useCallback(async () => {
    const targetUrl = (loadedUrl || url).trim();
    if (!preview || !targetUrl || !currentGuildId || loadingMore || !preview.has_more) return;
    const prevCount = preview.tracks.length;
    setLoadingMore(true);
    setError("");
    try {
      const nextPage = await previewPlaylist(currentGuildId, targetUrl, {
        offset: prevCount,
        limit: 20,
      });
      const { merged, appendedCount } = mergePlaylistPage(preview, nextPage);
      setPreview(merged);
      if (endSong === prevCount && appendedCount > 0) setEndSong(merged.tracks.length);
    } catch (err: unknown) {
      setError(getErrorMessage(err, "Failed to load more tracks from playlist."));
    } finally {
      setLoadingMore(false);
    }
  }, [preview, loadedUrl, url, currentGuildId, loadingMore, endSong]);

  const clearInput = useCallback(() => {
    setUrl("");
    setLoadedUrl("");
    setPreview(null);
    setError("");
  }, []);

  return {
    url,
    setUrl,
    loading,
    loadingMore,
    error,
    setError,
    preview,
    startSong,
    setStartSong,
    endSong,
    setEndSong,
    fetchPreviewData,
    handleLoadMore,
    clearInput,
  };
}

export function usePlaylistModal({
  currentGuildId,
  isVoiceConnected,
  initialUrl,
  onOpenChange,
  onSuccess,
  onError,
}: UsePlaylistModalOptions) {
  const loader = usePlaylistPreviewLoader(currentGuildId, initialUrl);
  const [adding, setAdding] = useState(false);
  const { preview, startSong, endSong, setStartSong, setEndSong, setError } = loader;

  const totalTracks = preview?.tracks.length ?? 0;
  const clampedStart = totalTracks === 0 ? 1 : Math.max(1, Math.min(startSong, totalTracks));
  const clampedEnd = totalTracks === 0 ? 1 : Math.max(clampedStart, Math.min(endSong, totalTracks));
  const selectedCount = totalTracks === 0 ? 0 : Math.max(0, clampedEnd - clampedStart + 1);
  const isBusy = loader.loading || adding || loader.loadingMore;

  const handleApplyPreset = useCallback(
    (count: number | "all") => {
      if (!preview) return;
      setStartSong(1);
      setEndSong(count === "all" ? preview.tracks.length : Math.min(count, preview.tracks.length));
    },
    [preview, setStartSong, setEndSong],
  );

  const handleAdd = useCallback(async () => {
    if (!preview || !currentGuildId || !isVoiceConnected || selectedCount === 0) return;
    setAdding(true);
    setError("");
    try {
      const selectedTracks = preview.tracks.slice(clampedStart - 1, clampedEnd);
      const res = await addPlaylist(currentGuildId, {
        title: preview.title,
        start_index: clampedStart,
        end_index: clampedEnd,
        tracks: selectedTracks.map((t) => ({
          url: t.url,
          title: t.title,
          artist: t.artist,
          thumbnail: t.thumbnail,
          duration: t.duration,
        })),
      });
      onSuccess?.(res.added_count || selectedTracks.length, preview.title);
      onOpenChange(false);
    } catch (err: unknown) {
      const msg = getErrorMessage(err, "Failed to add playlist tracks to queue.");
      setError(msg);
      onError?.(msg);
    } finally {
      setAdding(false);
    }
  }, [
    preview,
    currentGuildId,
    isVoiceConnected,
    selectedCount,
    clampedStart,
    clampedEnd,
    onSuccess,
    onError,
    onOpenChange,
    setError,
  ]);

  return {
    url: loader.url,
    setUrl: loader.setUrl,
    loading: loader.loading,
    loadingMore: loader.loadingMore,
    adding,
    error: loader.error,
    preview,
    startSong,
    setStartSong,
    endSong,
    setEndSong,
    totalTracks,
    clampedStart,
    clampedEnd,
    selectedCount,
    isBusy,
    fetchPreviewData: loader.fetchPreviewData,
    handleLoadMore: loader.handleLoadMore,
    handleApplyPreset,
    handleAdd,
    clearInput: loader.clearInput,
  };
}
