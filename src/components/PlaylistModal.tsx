import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ListMusic, Loader2, AlertCircle } from "lucide-react";
import { PlaylistPreviewHeader } from "@/components/playlist/PlaylistPreviewHeader";
import { PlaylistRangeControls } from "@/components/playlist/PlaylistRangeControls";
import { PlaylistTrackList } from "@/components/playlist/PlaylistTrackList";
import { PlaylistUrlBar, PlaylistModalFooter } from "@/components/playlist/PlaylistUrlBar";
import { usePlaylistModal } from "@/components/playlist/usePlaylistModal";
import { ThemeCardAccent } from "@/components/themes/ThemeDecorations";
import type { ThemeId } from "@/lib/theme";

export interface PlaylistModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentGuildId: string | null;
  isVoiceConnected: boolean;
  theme?: ThemeId;
  initialUrl?: string;
  onSuccess?: (addedCount: number, playlistTitle: string) => void;
  onError?: (errorMessage: string) => void;
}

function PlaylistModalPreviewSection({ m }: { m: ReturnType<typeof usePlaylistModal> }) {
  if (m.loading) {
    return (
      <div className="flex flex-col items-center justify-center py-12 gap-3 text-muted-foreground">
        <Loader2 size={28} className="animate-spin text-primary" />
        <span className="text-xs font-medium">
          Fetching playlist metadata and first 20 tracks...
        </span>
      </div>
    );
  }
  if (!m.preview) return null;
  return (
    <div className="flex flex-col gap-4 min-h-0 flex-1 overflow-hidden">
      <PlaylistPreviewHeader preview={m.preview} totalTracks={m.totalTracks} />
      <PlaylistRangeControls
        totalTracks={m.totalTracks}
        startSong={m.startSong}
        endSong={m.endSong}
        clampedStart={m.clampedStart}
        clampedEnd={m.clampedEnd}
        selectedCount={m.selectedCount}
        disabled={m.adding}
        onStartChange={m.setStartSong}
        onEndChange={m.setEndSong}
        onApplyPreset={m.handleApplyPreset}
      />
      <PlaylistTrackList
        tracks={m.preview.tracks}
        clampedStart={m.clampedStart}
        clampedEnd={m.clampedEnd}
        hasMore={Boolean(m.preview.has_more)}
        loadingMore={m.loadingMore}
        adding={m.adding}
        onLoadMore={() => {
          void m.handleLoadMore();
        }}
      />
    </div>
  );
}

function PlaylistModalContent({
  onOpenChange,
  currentGuildId,
  isVoiceConnected,
  theme = "emerald",
  initialUrl = "",
  onSuccess,
  onError,
}: Omit<PlaylistModalProps, "open">) {
  const m = usePlaylistModal({
    currentGuildId,
    isVoiceConnected,
    initialUrl,
    onOpenChange,
    onSuccess,
    onError,
  });

  return (
    <DialogContent
      onInteractOutside={(e) => {
        if (m.isBusy) e.preventDefault();
      }}
      onEscapeKeyDown={(e) => {
        if (m.isBusy) e.preventDefault();
      }}
      className="playlist-modal glass-surface max-w-xl max-h-[90vh] flex flex-col p-6 gap-4"
    >
      <ThemeCardAccent theme={theme} variant="modal" />
      <DialogHeader className="pb-1">
        <DialogTitle className="flex items-center gap-2.5 text-lg font-semibold text-foreground">
          <ListMusic className="text-primary" size={20} />
          <span>Add YouTube Playlist</span>
        </DialogTitle>
        <DialogDescription className="text-xs text-muted-foreground">
          Preview playlist tracks, select the range from what song to what song to add, and queue
          them smoothly.
        </DialogDescription>
      </DialogHeader>

      <PlaylistUrlBar
        url={m.url}
        loading={m.loading}
        isBusy={m.isBusy}
        onChange={m.setUrl}
        onClear={m.clearInput}
        onFetch={(targetUrl) => {
          void m.fetchPreviewData(targetUrl);
        }}
      />

      {m.error && (
        <div className="flex items-center gap-2 p-3 text-xs rounded-lg bg-destructive/15 text-destructive border border-destructive/30">
          <AlertCircle size={15} className="shrink-0" />
          <span className="flex-1">{m.error}</span>
        </div>
      )}

      <PlaylistModalPreviewSection m={m} />

      <PlaylistModalFooter
        isVoiceConnected={isVoiceConnected}
        hasPreview={Boolean(m.preview)}
        selectedCount={m.selectedCount}
        adding={m.adding}
        loadingMore={m.loadingMore}
        isBusy={m.isBusy}
        onCancel={() => onOpenChange(false)}
        onAdd={() => {
          void m.handleAdd();
        }}
      />
    </DialogContent>
  );
}

export function PlaylistModal({ open, onOpenChange, ...rest }: PlaylistModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open ? (
        <PlaylistModalContent
          key={rest.initialUrl || "__empty__"}
          onOpenChange={onOpenChange}
          {...rest}
        />
      ) : null}
    </Dialog>
  );
}
